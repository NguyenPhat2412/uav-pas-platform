import {afterEach, describe, expect, test, vi} from 'vitest';
import {projectsService} from '@/api/projects.api';
import {ApiError} from '@/lib/api/client';

vi.mock('react-native', () => ({Platform: {OS: 'ios'}}));
vi.mock('expo-secure-store', () => ({
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: vi.fn(async () => null),
    setItemAsync: vi.fn(async () => undefined),
    deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: vi.fn(async () => null),
        setItem: vi.fn(async () => undefined),
        removeItem: vi.fn(async () => undefined),
    },
}));


const json = (body: unknown, status = 200) =>
    new Response(body === undefined ? null : JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('projectsService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('handles project CRUD and trims search query parameter', async () => {
        const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
            init?.method === 'DELETE' ? new Response(null, {status: 204}) : json({id: 1}),
        );
        vi.stubGlobal('fetch', fetchMock);

        await projectsService.list(1, '  solar farm  ');
        await projectsService.list();
        await projectsService.detail(12);
        await projectsService.create({name: 'Solar'} as never);
        await projectsService.update(12, {name: 'Solar 2'});
        await projectsService.remove(12);

        expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/v1/projects?page=1&size=20&q=solar+farm');
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/projects\?page=0&size=20$/);
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/projects\/12$/);
        expect((fetchMock.mock.calls[3]?.[1] as RequestInit).method).toBe('POST');
        expect((fetchMock.mock.calls[4]?.[1] as RequestInit).method).toBe('PATCH');
        expect((fetchMock.mock.calls[5]?.[1] as RequestInit).method).toBe('DELETE');
    });

    test('normalizes subscription responses across page object, plain array, and empty 204', async () => {
        const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()
            .mockResolvedValueOnce(json({content: [{id: 1}]}))
            .mockResolvedValueOnce(json([{id: 2}]))
            .mockResolvedValueOnce(new Response(null, {status: 204}))
            .mockResolvedValueOnce(json({content: 'invalid'}))
            .mockResolvedValueOnce(json({id: 3}))
            .mockResolvedValueOnce(json({id: 3}))
            .mockResolvedValueOnce(new Response(null, {status: 204}));
        vi.stubGlobal('fetch', fetchMock);

        await expect(projectsService.listSubscriptions(5, 1)).resolves.toEqual([{id: 1}]);
        expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/v1/projects/5/subscriptions?page=1&size=20');
        await expect(projectsService.listSubscriptions(5)).resolves.toEqual([{id: 2}]);
        await expect(projectsService.listSubscriptions(5)).resolves.toEqual([]);
        await expect(projectsService.listSubscriptions(5)).resolves.toEqual([]);

        await projectsService.createSubscription(5, {cadence: 'WEEKLY'} as never);
        await projectsService.updateSubscription(5, 9, {active: false} as never);
        await projectsService.cancelSubscription(5, 9);

        expect(fetchMock.mock.calls[4]?.[0]).toMatch(/\/api\/v1\/projects\/5\/subscriptions$/);
        expect(fetchMock.mock.calls[5]?.[0]).toMatch(/\/api\/v1\/projects\/5\/subscriptions\/9$/);
        expect((fetchMock.mock.calls[5]?.[1] as RequestInit).method).toBe('PATCH');
        expect((fetchMock.mock.calls[6]?.[1] as RequestInit).method).toBe('DELETE');
    });

    test('propagates 403 ApiError when accessing another customer project', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Forbidden'}, 403)));
        await expect(projectsService.detail(999)).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 403,
        );
    });
});
