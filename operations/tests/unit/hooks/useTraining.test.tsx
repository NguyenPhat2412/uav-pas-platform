// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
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
import type {TrainingCourseSummary, TrainingLessonDetail, TrainingOverview} from '@/types/training.types';

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 30}}),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function createWrapper(client?: QueryClient) {
    const qc = client ?? new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    function Wrapper({children}: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }
    return {qc, Wrapper};
}

describe('hooks/useTraining', () => {
    afterEach(cleanup);

    it('optimistically updates SOP document progress and rolls back when server rejects', async () => {
        let shouldFail = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            if (init.method === 'PUT' || init.method === 'POST' || String(input).includes('/progress')) {
                if (shouldFail) return json({message: 'Error'}, 500);
                return json({id: 1, checkedSteps: [0, 1], progressStatus: 'COMPLETED'});
            }
            return json({
                documents: [{id: 1, title: 'SOP 1', checkedSteps: [], progressStatus: 'NOT_STARTED'}],
            });
        }));

        const {qc, Wrapper} = createWrapper();
        const overviewKey = trainingKeys.overview(30, 'OPERATIONS');
        qc.setQueryData<TrainingOverview>(overviewKey, {
            documents: [{id: 1, title: 'SOP 1', checkedSteps: [], progressStatus: 'NOT_STARTED'}],
        } as unknown as TrainingOverview);

        const {result} = renderHook(() => useTrainingDocumentProgress('OPERATIONS'), {wrapper: Wrapper});

        // Failure rolls back to NOT_STARTED
        shouldFail = true;
        await act(async () => {
            await expect(
                result.current.mutateAsync({documentId: 1, checkedSteps: [0], markCompleted: false}),
            ).rejects.toBeTruthy();
        });
        expect(qc.getQueryData<TrainingOverview>(overviewKey)?.documents[0].progressStatus).toBe('NOT_STARTED');

        // Success updates cache to COMPLETED
        shouldFail = false;
        await act(async () => {
            await result.current.mutateAsync({documentId: 1, checkedSteps: [0, 1], markCompleted: true});
        });
        expect(qc.getQueryData<TrainingOverview>(overviewKey)?.documents[0].progressStatus).toBe('COMPLETED');
    });

    it('patches lesson progress in place and only invalidates course/courses when completion flips', async () => {
        let completedResp = false;
        vi.stubGlobal('fetch', vi.fn(async () => json({completed: completedResp, positionSeconds: 45})));

        const {qc, Wrapper} = createWrapper();
        const lessonKey = trainingKeys.lesson(30, 10);
        qc.setQueryData<TrainingLessonDetail>(lessonKey, {
            id: 10,
            title: 'Lesson 1',
            completed: false,
            positionSeconds: 0,
            mediaUrl: 'https://signed.test/video.mp4',
        } as unknown as TrainingLessonDetail);

        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
        const {result} = renderHook(() => useTrainingLessonProgress('safety-101'), {wrapper: Wrapper});

        // Position update without completion flip -> no course invalidation, preserves signed mediaUrl
        await act(async () => {
            await result.current.mutateAsync({id: 10, payload: {positionSeconds: 45}, wasCompleted: false});
        });
        expect(qc.getQueryData<TrainingLessonDetail>(lessonKey)).toMatchObject({
            positionSeconds: 45,
            mediaUrl: 'https://signed.test/video.mp4',
        });
        expect(invalidateSpy).not.toHaveBeenCalled();

        // Completion flips false -> true -> invalidates course & courses
        completedResp = true;
        await act(async () => {
            await result.current.mutateAsync({id: 10, payload: {completed: true, positionSeconds: 45}, wasCompleted: false});
        });
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: trainingKeys.course(30, 'safety-101')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: trainingKeys.courses(30)});
    });

    it('loads overview, courses, course, lesson, admin lessons and executes document/checklist/admin mutations', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/courses/safety-101')) return json({id: 5, slug: 'safety-101', checkedSteps: []});
            if (url.includes('/courses') && !url.includes('/admin/')) return json([{id: 5, slug: 'safety-101', coverUrl: null}]);
            if (url.includes('/lessons/10')) return json({id: 10, title: 'L1'});
            if (url.includes('/admin/courses/5/lessons')) return json([{id: 10, title: 'L1'}]);
            if (url.includes('/cover')) return json({id: 5, slug: 'safety-101', coverUrl: 'https://cdn/cover.png'});
            if (url.includes('/progress')) return json({id: 5, checkedSteps: [0]});
            if (url.includes('/training?')) return json({documents: [{id: 1}]});
            return json({id: 1});
        }));

        const {qc, Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            overview: useTrainingOverview('OPERATIONS'),
            courses: useTrainingCourses('OPERATIONS'),
            course: useTrainingCourse('safety-101'),
            lesson: useTrainingLesson(10),
            adminLessons: useAdminTrainingLessons(5),
            createDoc: useSaveTrainingDocument(undefined),
            updateDoc: useSaveTrainingDocument(1),
            checklist: useTrainingCourseChecklist(5, 'safety-101'),
            reorder: useUpdateTrainingLessons(5),
            setCover: useSetTrainingCover(5, 'OPERATIONS'),
            createLesson: useSaveTrainingLesson(undefined),
            updateLesson: useSaveTrainingLesson(10),
            uploads: useTrainingUploads(),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.overview.data?.documents).toHaveLength(1);
            expect(result.current.courses.data).toHaveLength(1);
            expect(result.current.course.data?.slug).toBe('safety-101');
            expect(result.current.lesson.data?.id).toBe(10);
            expect(result.current.adminLessons.data).toHaveLength(1);
        });

        await act(async () => {
            await result.current.createDoc.mutateAsync({title: 'New'} as never);
            await result.current.updateDoc.mutateAsync({title: 'Upd'} as never);
            await result.current.checklist.mutateAsync({checkedSteps: [0], markCompleted: false});
            await result.current.reorder.mutateAsync([{id: 10, payload: {title: 'L1'} as never}]);
            await result.current.setCover.mutateAsync(88);
            await result.current.createLesson.mutateAsync({title: 'L2'} as never);
            await result.current.updateLesson.mutateAsync({title: 'L1-edit'} as never);
        });

        const coursesCache = qc.getQueryData<TrainingCourseSummary[]>(trainingKeys.courses(30, 'OPERATIONS'));
        expect(coursesCache?.[0]).toBeTruthy();
        expect(typeof result.current.uploads.uploadAsset).toBe('function');
        expect(typeof result.current.uploads.createLesson).toBe('function');
    });
});
