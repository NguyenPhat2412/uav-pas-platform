import {afterEach, describe, expect, test, vi} from 'vitest';
import {trainingService} from '@/api/training.api';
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


describe('trainingService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('lists courses by portal, gets course/lesson details, and updates lesson & course progress', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ok: true}), {status: 200, headers: {'content-type': 'application/json'}}));
        vi.stubGlobal('fetch', fetchMock);

        await trainingService.listCourses('OPERATIONS');
        await trainingService.getCourse('flight-safety-101');
        await trainingService.getLesson(99);
        await trainingService.updateLessonProgress(99, {completed: true, quizScore: 95} as never);
        await trainingService.updateProgress(12, {checklistCompleted: true} as never);

        expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/v1/training/courses?portal=OPERATIONS');
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/training\/courses\/flight-safety-101$/);
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/training\/lessons\/99$/);
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/training\/lessons\/99\/progress$/);
        expect((fetchMock.mock.calls[3]?.[1] as RequestInit).method).toBe('PUT');
        expect(fetchMock.mock.calls[4]?.[0]).toMatch(/\/api\/v1\/training\/12\/progress$/);
        expect((fetchMock.mock.calls[4]?.[1] as RequestInit).method).toBe('PUT');
    });

    test('propagates 404 ApiError when course slug does not exist', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({message: 'Not found'}), {status: 404, headers: {'content-type': 'application/json'}})));
        await expect(trainingService.getCourse('missing')).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 404,
        );
    });
});
