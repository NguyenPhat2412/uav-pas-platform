import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {trainingService} from '@/api/training.api';
import {
    useTrainingCourse,
    useTrainingCourseChecklist,
    useTrainingCourses,
    useTrainingLesson,
    useTrainingLessonProgress,
} from '@/hooks/useTraining';
import {useAuth} from '@/providers/AuthContext';
import {trainingKeys} from '@/shared/hooks/training-query-keys';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/training.api', () => ({
    trainingService: {
        listCourses: vi.fn(),
        getCourse: vi.fn(),
        getLesson: vi.fn(),
        updateLessonProgress: vi.fn(),
        updateProgress: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useTraining hooks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({user: {id: 21}} as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('fetches customer courses, course detail, and lesson detail with parameter guards', async () => {
        vi.mocked(trainingService.listCourses).mockResolvedValue([{id: 1, slug: 'preflight'}] as never);
        vi.mocked(trainingService.getCourse).mockResolvedValue({id: 1, slug: 'preflight', checkedSteps: []} as never);
        vi.mocked(trainingService.getLesson).mockResolvedValue({id: 10, completed: false, positionSeconds: 0} as never);

        const courses = await renderHook(() => useTrainingCourses());
        await waitFor(() => expect(courses.result.current.isSuccess).toBe(true));
        expect(trainingService.listCourses).toHaveBeenCalledWith('CUSTOMER', expect.any(AbortSignal));

        const emptyCourse = await renderHook(() => useTrainingCourse(''));
        expect(emptyCourse.result.current.fetchStatus).toBe('idle');

        const course = await renderHook(() => useTrainingCourse('preflight'));
        await waitFor(() => expect(course.result.current.data).toMatchObject({slug: 'preflight'}));

        const invalidLesson = await renderHook(() => useTrainingLesson(0));
        expect(invalidLesson.result.current.fetchStatus).toBe('idle');

        const lesson = await renderHook(() => useTrainingLesson(10));
        await waitFor(() => expect(lesson.result.current.data).toMatchObject({id: 10}));
    });

    test('useTrainingLessonProgress patches lesson cache and invalidates course/courses ONLY when completion flips', async () => {
        vi.mocked(trainingService.updateLessonProgress)
            .mockResolvedValueOnce({completed: false, positionSeconds: 45} as never)
            .mockResolvedValueOnce({completed: true, positionSeconds: 120} as never);

        const {result, queryClient} = await renderHook(() => useTrainingLessonProgress('preflight'));
        queryClient.setQueryData(trainingKeys.lesson(21, 10), {id: 10, completed: false, positionSeconds: 5});
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        await act(async () => {
            await result.current.mutateAsync({id: 10, payload: {positionSeconds: 45}, wasCompleted: false});
        });
        expect(queryClient.getQueryData(trainingKeys.lesson(21, 10))).toEqual({
            id: 10,
            completed: false,
            positionSeconds: 45,
        });
        expect(invalidateSpy).not.toHaveBeenCalled();

        await act(async () => {
            await result.current.mutateAsync({id: 10, payload: {completed: true, positionSeconds: 120}, wasCompleted: false});
        });
        expect(queryClient.getQueryData(trainingKeys.lesson(21, 10))).toEqual({
            id: 10,
            completed: true,
            positionSeconds: 120,
        });
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: trainingKeys.course(21, 'preflight')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: trainingKeys.courses(21)});
    });

    test('useTrainingCourseChecklist updates cached checkedSteps and invalidates course + catalogue', async () => {
        vi.mocked(trainingService.updateProgress).mockResolvedValue({checkedSteps: [0, 1, 2]} as never);

        const {result, queryClient} = await renderHook(() => useTrainingCourseChecklist(1, 'preflight'));
        queryClient.setQueryData(trainingKeys.course(21, 'preflight'), {id: 1, slug: 'preflight', checkedSteps: [0]});
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        await act(async () => {
            await result.current.mutateAsync({checkedSteps: [0, 1, 2], markCompleted: true});
        });

        expect(trainingService.updateProgress).toHaveBeenCalledWith(1, {checkedSteps: [0, 1, 2], markCompleted: true});
        expect(queryClient.getQueryData(trainingKeys.course(21, 'preflight'))).toMatchObject({checkedSteps: [0, 1, 2]});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: trainingKeys.course(21, 'preflight')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: trainingKeys.courses(21)});
    });
});
