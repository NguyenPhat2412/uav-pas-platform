import {afterEach, describe, expect, test, vi} from 'vitest';
import {mobileSupportService} from '@/api/support.api';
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

describe('mobileSupportService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('handles public visitor support thread creation, fetch, markRead, and message send', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json({visitorToken: 'tok-1'}));
        vi.stubGlobal('fetch', fetchMock);

        await mobileSupportService.siteInfo();
        await mobileSupportService.createPublicThread({name: 'An', topic: 'BILLING', message: 'Help'} as never);
        await mobileSupportService.getPublicThread('tok/1', true);
        await mobileSupportService.getPublicThread('tok/1');
        await mobileSupportService.markPublicRead('tok/1');
        await mobileSupportService.sendPublicMessage('tok/1', 'Need receipt');

        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/public\/site-info$/);
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/public\/support\/threads$/);
        expect(fetchMock.mock.calls[2]?.[0]).toContain('/api/v1/public/support/threads/tok%2F1?markRead=true');
        expect(fetchMock.mock.calls[3]?.[0]).toContain('/api/v1/public/support/threads/tok%2F1?markRead=false');
        expect(fetchMock.mock.calls[4]?.[0]).toMatch(/\/api\/v1\/public\/support\/threads\/tok%2F1\/read$/);
        expect(fetchMock.mock.calls[5]?.[0]).toMatch(/\/api\/v1\/public\/support\/threads\/tok%2F1\/messages$/);
        expect(JSON.parse(String((fetchMock.mock.calls[5]?.[1] as RequestInit).body))).toEqual({content: 'Need receipt'});
    });

    test('handles admin support inbox, filtering, replies, status updates, deletion, and quick replies', async () => {
        const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
            init?.method === 'DELETE' ? new Response(null, {status: 204}) : json({ok: true}),
        );
        vi.stubGlobal('fetch', fetchMock);

        await mobileSupportService.adminSummary();
        await mobileSupportService.adminAcknowledgeDelivered();
        await mobileSupportService.adminThreads({status: 'OPEN', topic: 'BILLING', unreadOnly: true, q: '  inv  ', page: 1, size: 10});
        await mobileSupportService.adminThreads();
        await mobileSupportService.adminThreadDetail(15);
        await mobileSupportService.adminMarkRead(15);
        await mobileSupportService.adminReply(15, {content: 'Handled'} as never);
        await mobileSupportService.adminUpdateStatus(15, 'RESOLVED');
        await mobileSupportService.adminDeleteThread(15);
        await mobileSupportService.adminQuickReplies();
        await mobileSupportService.adminCreateQuickReply({title: 'Hi', content: 'Hello'} as never);
        await mobileSupportService.adminDeleteQuickReply(8);

        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/admin\/support\/summary$/);
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/admin\/support\/threads\/delivered$/);
        expect(fetchMock.mock.calls[2]?.[0]).toContain(
            '/api/v1/admin/support/threads?status=OPEN&topic=BILLING&unreadOnly=true&q=inv&page=1&size=10',
        );
        expect(fetchMock.mock.calls[3]?.[0]).toContain('/api/v1/admin/support/threads?page=0&size=25');
        expect(fetchMock.mock.calls[7]?.[0]).toMatch(/\/api\/v1\/admin\/support\/threads\/15\/status$/);
        expect((fetchMock.mock.calls[7]?.[1] as RequestInit).method).toBe('PATCH');
        expect(JSON.parse(String((fetchMock.mock.calls[7]?.[1] as RequestInit).body))).toEqual({status: 'RESOLVED'});
        expect((fetchMock.mock.calls[8]?.[1] as RequestInit).method).toBe('DELETE');
        expect(fetchMock.mock.calls[11]?.[0]).toMatch(/\/api\/v1\/admin\/support\/quick-replies\/8$/);
    });

    test('propagates 401 ApiError on unauthenticated admin support call', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Unauthorized'}, 401)));
        await expect(mobileSupportService.adminSummary()).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 401,
        );
    });
});
