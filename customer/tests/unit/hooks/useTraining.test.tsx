// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {trainingKeys} from '@/hooks/training-query-keys';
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

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 7, username: 'alice'}, can: () => true, permissionsReady: true}),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('useTraining hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-trh';
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('loads training queries, runs optimistic checklist progress with rollback on failure, and executes admin mutations', async () => {
        let failProgress = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.endsWith('/training') || path.includes('/training?')) {
                return json({documents: [{id: 1, title: 'SOP', checkedSteps: [], progressStatus: 'NOT_STARTED'}]});
            }
            if (path.endsWith('/training/1/progress') && failProgress) return json({message: 'err'}, 500);
            if (path.endsWith('/courses')) return json([{id: 10, slug: 'c1', title: 'Course 1'}]);
            if (path.endsWith('/courses/c1')) return json({id: 10, slug: 'c1', checkedSteps: []});
            if (path.endsWith('/lessons/5')) return json({id: 5, completed: false, positionSeconds: 0});
            if (path.endsWith('/lessons/5/progress')) return json({completed: true, positionSeconds: 120});
            return json({id: 1, checkedSteps: [0], completed: true});
        }));

        const ov = renderHook(() => useTrainingOverview('CUSTOMER'), {wrapper});
        const courses = renderHook(() => useTrainingCourses('CUSTOMER'), {wrapper});
        const course = renderHook(() => useTrainingCourse('c1'), {wrapper});
        const lesson = renderHook(() => useTrainingLesson(5), {wrapper});
        const adminLessons = renderHook(() => useAdminTrainingLessons(10), {wrapper});
        const uploads = renderHook(() => useTrainingUploads());
        expect(typeof uploads.result.current.uploadAsset).toBe('function');

        await waitFor(() =>
            expect(
                ov.result.current.isSuccess &&
                courses.result.current.isSuccess &&
                course.result.current.isSuccess &&
                lesson.result.current.isSuccess &&
                adminLessons.result.current.isSuccess,
            ).toBe(true),
        );

        const docProg = renderHook(() => useTrainingDocumentProgress('CUSTOMER'), {wrapper});
        failProgress = true;
        await expect(docProg.result.current.mutateAsync({documentId: 1, checkedSteps: [0], markCompleted: true})).rejects.toThrow();
        expect(qc.getQueryData<{documents: Array<{checkedSteps: number[]}>}>(trainingKeys.overview(7, 'CUSTOMER'))?.documents[0].checkedSteps).toEqual([]);

        failProgress = false;
        const saveDoc = renderHook(() => useSaveTrainingDocument(undefined), {wrapper});
        const lessonProg = renderHook(() => useTrainingLessonProgress('c1'), {wrapper});
        const checklist = renderHook(() => useTrainingCourseChecklist(10, 'c1'), {wrapper});
        const reorder = renderHook(() => useUpdateTrainingLessons(10), {wrapper});
        const setCover = renderHook(() => useSetTrainingCover(10, 'CUSTOMER'), {wrapper});
        const saveLesson = renderHook(() => useSaveTrainingLesson(5), {wrapper});

        await act(async () => {
            await docProg.result.current.mutateAsync({documentId: 1, checkedSteps: [0], markCompleted: false});
            await saveDoc.result.current.mutateAsync({title: 'Doc'} as never);
            await lessonProg.result.current.mutateAsync({id: 5, payload: {positionSeconds: 120, completed: true}, wasCompleted: false});
            await checklist.result.current.mutateAsync({checkedSteps: [0, 1], markCompleted: true});
            await reorder.result.current.mutateAsync([{id: 5, payload: {title: 'L5'} as never}]);
            await setCover.result.current.mutateAsync(88);
            await saveLesson.result.current.mutateAsync({title: 'L5 updated'} as never);
        });
        await waitFor(() => expect(saveLesson.result.current.isSuccess).toBe(true));
    });
});
