// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useAdminTrainingLessons,
    useSaveTrainingDocument,
    useSaveTrainingLesson,
    useSetTrainingCover,
    useTrainingCourse,
    useTrainingCourseChecklist,
    useTrainingCourses,
    useTrainingDocumentProgress,
    useTrainingLesson,
    useTrainingLessonProgress,
    useTrainingOverview,
    useTrainingUploads,
    useUpdateTrainingLessons,
} from '@/hooks/useTraining';
import {trainingKeys} from '@/hooks/training-query-keys';

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 5, role: 'ROLE_ADMIN'}, can: () => true, permissionsReady: true}),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('useTraining hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-train';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('applies optimistic checklist progress and rolls back on API error', async () => {
        let failProgress = true;
        let serverStatus = 'NOT_STARTED';
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            if (url.includes('/progress') && (init.method === 'PUT' || init.method === 'POST' || init.method === 'PATCH')) {
                if (failProgress) return json({message: 'Server error'}, 500);
                serverStatus = 'COMPLETED';
                return json({id: 1, checkedSteps: [0, 1], progressStatus: 'COMPLETED'});
            }
            return json({documents: [{id: 1, title: 'SOP', checkedSteps: serverStatus === 'COMPLETED' ? [0, 1] : [], progressStatus: serverStatus}]});
        }));

        const overview = renderHook(() => useTrainingOverview('ADMIN'), {wrapper});
        await waitFor(() => expect(overview.result.current.isSuccess).toBe(true));

        const progress = renderHook(() => useTrainingDocumentProgress('ADMIN'), {wrapper});
        await expect(
            act(async () => {
                await progress.result.current.mutateAsync({documentId: 1, checkedSteps: [0], markCompleted: false});
            }),
        ).rejects.toThrow();

        // Rolled back to NOT_STARTED
        expect(qc.getQueryData<{documents: Array<{progressStatus: string}>}>(trainingKeys.overview(5, 'ADMIN'))?.documents[0]?.progressStatus).toBe('NOT_STARTED');

        failProgress = false;
        await act(async () => {
            await progress.result.current.mutateAsync({documentId: 1, checkedSteps: [0, 1], markCompleted: true});
        });
        expect(qc.getQueryData<{documents: Array<{progressStatus: string}>}>(trainingKeys.overview(5, 'ADMIN'))?.documents[0]?.progressStatus).toBe('COMPLETED');
    });

    it('runs course/lesson queries, updates lesson progress only invalidating on completion flip, and executes admin mutations', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            if (path.endsWith('/courses') && (init.method ?? 'GET') === 'GET') {
                return json([{id: 10, slug: 'uav-101', title: 'UAV 101'}]);
            }
            if (path.endsWith('/courses/uav-101')) {
                return json({id: 10, slug: 'uav-101', checkedSteps: []});
            }
            if (path.endsWith('/lessons/100') && (init.method ?? 'GET') === 'GET') {
                return json({id: 100, title: 'L1', completed: false, positionSeconds: 0, videoUrl: 'https://signed'});
            }
            if (path.endsWith('/lessons/100/progress')) {
                const body = JSON.parse(String(init.body ?? '{}')) as {completed?: boolean; positionSeconds?: number};
                return json({id: 100, completed: Boolean(body.completed), positionSeconds: body.positionSeconds ?? 0});
            }
            if (path.includes('/cover')) {
                return json({id: 10, slug: 'uav-101', coverAssetId: 77});
            }
            return json({id: 10, checkedSteps: [0]});
        }));

        const courses = renderHook(() => useTrainingCourses('ADMIN'), {wrapper});
        const course = renderHook(() => useTrainingCourse('uav-101'), {wrapper});
        const lesson = renderHook(() => useTrainingLesson(100, true), {wrapper});
        const adminLessons = renderHook(() => useAdminTrainingLessons(10), {wrapper});

        await waitFor(() => {
            expect(courses.result.current.isSuccess).toBe(true);
            expect(course.result.current.isSuccess).toBe(true);
            expect(lesson.result.current.isSuccess).toBe(true);
            expect(adminLessons.result.current.isSuccess).toBe(true);
        });

        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
        const lessonProg = renderHook(() => useTrainingLessonProgress('uav-101'), {wrapper});

        // Position-only update does NOT invalidate course/courses
        await act(async () => {
            await lessonProg.result.current.mutateAsync({id: 100, payload: {positionSeconds: 30, completed: false}, wasCompleted: false});
        });
        expect(invalidateSpy).not.toHaveBeenCalled();

        // Completion flip invalidates course + courses
        await act(async () => {
            await lessonProg.result.current.mutateAsync({id: 100, payload: {positionSeconds: 60, completed: true}, wasCompleted: false});
        });
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: trainingKeys.course(5, 'uav-101')});

        const checklist = renderHook(() => useTrainingCourseChecklist(10, 'uav-101'), {wrapper});
        const createDoc = renderHook(() => useSaveTrainingDocument(undefined), {wrapper});
        const updateDoc = renderHook(() => useSaveTrainingDocument(1), {wrapper});
        const updateLessons = renderHook(() => useUpdateTrainingLessons(10), {wrapper});
        const setCover = renderHook(() => useSetTrainingCover(10, 'ADMIN'), {wrapper});
        const createLesson = renderHook(() => useSaveTrainingLesson(undefined), {wrapper});
        const updateLesson = renderHook(() => useSaveTrainingLesson(100), {wrapper});
        const uploads = renderHook(() => useTrainingUploads(), {wrapper});

        expect(typeof uploads.result.current.uploadAsset).toBe('function');
        expect(typeof uploads.result.current.createLesson).toBe('function');

        await act(async () => {
            await checklist.result.current.mutateAsync({checkedSteps: [0], markCompleted: false});
            await createDoc.result.current.mutateAsync({title: 'New'} as never);
            await updateDoc.result.current.mutateAsync({title: 'Edit'} as never);
            await updateLessons.result.current.mutateAsync([{id: 100, payload: {title: 'Moved'} as never}]);
            await setCover.result.current.mutateAsync(77);
            await createLesson.result.current.mutateAsync({title: 'L2'} as never);
            await updateLesson.result.current.mutateAsync({title: 'L1 edit'} as never);
        });
        await waitFor(() => expect(updateLesson.result.current.isSuccess).toBe(true));
    });
});
