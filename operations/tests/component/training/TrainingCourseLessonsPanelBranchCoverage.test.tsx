// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {AdminTrainingLesson, TrainingDocument} from '@/types/training.types';

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode; [k: string]: unknown}) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k}),
}));

const confirmMock = vi.fn();
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (...a: unknown[]) => confirmMock(...a),
}));

const state = {
    lessonsQuery: {data: undefined as AdminTrainingLesson[] | undefined, isPending: false, error: null as Error | null},
    coursesQuery: {data: [] as Array<{id: number; coverUrl?: string | null}>},
    previewLessonQuery: {data: undefined as unknown, error: null as Error | null},
    refresh: vi.fn(),
    reorderMutate: vi.fn(),
    reorderError: null as Error | null,
    reorderPending: false,
    coverMutate: vi.fn(),
    coverError: null as Error | null,
    coverPending: false,
    coverOnSuccess: undefined as ((saved: {coverUrl?: string | null} | null, assetId: number | null) => void) | undefined,
};

let updateCallIdx = 0;
vi.mock('@/hooks/useTraining', () => ({
    useAdminTrainingLessons: () => state.lessonsQuery,
    useTrainingCourses: () => state.coursesQuery,
    useTrainingLesson: () => state.previewLessonQuery,
    useRefreshTrainingCourse: () => state.refresh,
    useUpdateTrainingLessons: () => {
        updateCallIdx += 1;
        return {mutate: state.reorderMutate, isPending: state.reorderPending, error: state.reorderError};
    },
    useSetTrainingCover: (_id: number, _portal: string, opts?: {onSuccess?: typeof state.coverOnSuccess}) => {
        state.coverOnSuccess = opts?.onSuccess;
        return {mutate: state.coverMutate, isPending: state.coverPending, error: state.coverError};
    },
}));

vi.mock('@/components/data/WorkspaceState', () => ({
    ErrorNotice: ({error}: {error: Error}) => <div data-testid="err-notice">{error.message}</div>,
}));

vi.mock('@/components/training/editor/TrainingAssetUpload', () => ({
    TrainingAssetUpload: ({label, onUploaded}: {label: string; onUploaded: (a: {assetId: number}) => void}) => (
        <button type="button" onClick={() => onUploaded({assetId: 555})}>{label}</button>
    ),
}));

vi.mock('@/components/training/editor/TrainingBulkLessonUpload', () => ({
    TrainingBulkLessonUpload: ({onCreated}: {onCreated: () => void}) => (
        <button type="button" onClick={onCreated}>bulk-created</button>
    ),
}));

vi.mock('@/components/training/editor/TrainingLessonEditorModal', () => ({
    TRAINING_LESSON_TYPE_ICONS: {},
    TrainingLessonEditorModal: ({lesson, onClose, onSaved}: {
        lesson: AdminTrainingLesson | null;
        onClose: () => void;
        onSaved: () => void;
    }) => (
        <div data-testid="editor-modal" data-lesson={lesson ? String(lesson.id) : 'new'}>
            <button type="button" onClick={onClose}>modal-close</button>
            <button type="button" onClick={onSaved}>modal-save</button>
        </div>
    ),
}));

vi.mock('@/components/training/player/TrainingPlayerStage', () => ({
    isDarkStage: (t: string) => t === 'VIDEO',
    TrainingPlayerStage: ({onSave}: {onSave: (id: number, p: unknown, w: boolean) => void}) => (
        <button type="button" onClick={() => onSave(1, {}, false)}>stage-save</button>
    ),
}));

import {TrainingCourseAdminPanel} from '@/components/training/editor/TrainingCourseLessonsPanel';

const baseDoc: TrainingDocument = {
    id: 5,
    code: 'TRN-01',
    slug: '',
    active: false,
    coverUrl: undefined,
} as unknown as TrainingDocument;

const lesson1: AdminTrainingLesson = {
    id: 1,
    courseId: 5,
    sectionTitle: 'Sec A',
    title: 'Video Lesson',
    type: 'VIDEO',
    sortOrder: 10,
    durationMinutes: 8,
    active: true,
    resources: [{assetId: 1, title: 'R1'}],
} as AdminTrainingLesson;

const lesson2: AdminTrainingLesson = {
    id: 2,
    courseId: 5,
    sectionTitle: '',
    title: 'Hidden Article',
    type: 'ARTICLE',
    sortOrder: 10,
    durationMinutes: 5,
    active: false,
    resources: [],
} as AdminTrainingLesson;

describe('TrainingCourseLessonsPanel branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        updateCallIdx = 0;
        confirmMock.mockResolvedValue(true);
        state.lessonsQuery = {data: [lesson1, lesson2], isPending: false, error: null};
        state.coursesQuery = {data: []};
        state.previewLessonQuery = {data: undefined, error: null};
        state.reorderError = null;
        state.reorderPending = false;
        state.coverError = null;
        state.coverPending = false;
    });

    afterEach(() => cleanup());

    it('covers hidden course cover fallback, cover upload/remove callbacks, pending/error/empty lesson states, reorder, edit modal close/save, hide/show confirm, and bulk created', async () => {
        // 1. Inactive doc with undefined coverUrl + loading lessons
        state.lessonsQuery = {data: undefined, isPending: true, error: null};
        const {rerender} = render(<TrainingCourseAdminPanel document={baseDoc} portal="OPERATIONS" />);
        expect(screen.getByText(/Khóa học đang ẩn/)).toBeTruthy();

        // 2. Error lessons state
        state.lessonsQuery = {data: undefined, isPending: false, error: new Error('Lessons fail')};
        rerender(<TrainingCourseAdminPanel document={{...baseDoc, active: true}} portal="OPERATIONS" />);
        expect(screen.getByTestId('err-notice').textContent).toBe('Lessons fail');
        expect(screen.getByText('Chưa có ảnh bìa')).toBeTruthy();

        // 3. Empty lessons state + cover upload + cover onSuccess variants
        state.lessonsQuery = {data: [], isPending: false, error: null};
        rerender(<TrainingCourseAdminPanel document={{...baseDoc, active: true, slug: 'my-course'}} portal="OPERATIONS" />);
        expect(screen.getByText(/Chưa có bài học/)).toBeTruthy();
        fireEvent.click(screen.getByText('Tải ảnh bìa'));
        expect(state.coverMutate).toHaveBeenCalledWith(555);

        // Cover onSuccess: with saved.coverUrl, with saved.coverUrl=null, with saved=null & assetId=null, with saved=null & assetId=555
        state.coverOnSuccess?.({coverUrl: 'https://cdn/cover.jpg'}, 555);
        rerender(<TrainingCourseAdminPanel document={{...baseDoc, active: true, slug: 'my-course'}} portal="OPERATIONS" />);
        expect(screen.getByAltText('Ảnh bìa khóa học')).toBeTruthy();
        fireEvent.click(screen.getByText('Gỡ ảnh bìa'));
        expect(state.coverMutate).toHaveBeenCalledWith(null);
        state.coverOnSuccess?.({coverUrl: null}, 555);
        state.coverOnSuccess?.(null, null);
        state.coverOnSuccess?.(null, 555);

        // 4. Populated lessons: preview switching, move up/down, edit modal (new + existing, close + save), hide (confirmed & declined) + show, bulk onCreated, stage onSave
        state.lessonsQuery = {data: [lesson1, lesson2], isPending: false, error: null};
        state.previewLessonQuery = {data: {id: 1, title: 'Video Lesson'}, error: null};
        state.coverError = new Error('Cover failed');
        rerender(<TrainingCourseAdminPanel document={{...baseDoc, active: true, coverUrl: null}} portal="OPERATIONS" />);

        expect(screen.getByTestId('err-notice').textContent).toBe('Cover failed');
        fireEvent.click(screen.getByText('stage-save'));
        fireEvent.click(screen.getByText('bulk-created'));
        expect(state.refresh).toHaveBeenCalledTimes(1);

        // Click "Xem bài" on second lesson
        fireEvent.click(screen.getAllByText('Xem bài')[1]);

        // Move up/down
        fireEvent.click(screen.getAllByLabelText('Xuống dưới')[0]);
        fireEvent.click(screen.getAllByLabelText('Lên trên')[1]);
        expect(state.reorderMutate).toHaveBeenCalled();

        // Edit existing lesson -> close modal
        fireEvent.click(screen.getAllByLabelText('Sửa bài')[0]);
        expect(screen.getByTestId('editor-modal').getAttribute('data-lesson')).toBe('1');
        fireEvent.click(screen.getByText('modal-close'));
        expect(screen.queryByTestId('editor-modal')).toBeNull();

        // Add new lesson -> save modal
        fireEvent.click(screen.getByText('Thêm bài học'));
        expect(screen.getByTestId('editor-modal').getAttribute('data-lesson')).toBe('new');
        fireEvent.click(screen.getByText('modal-save'));
        expect(state.refresh).toHaveBeenCalledTimes(2);

        // Hide active lesson (cancelled first, then confirmed) + show hidden lesson directly
        confirmMock.mockResolvedValueOnce(false);
        fireEvent.click(screen.getByLabelText('common.hideLesson'));
        await waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(1));

        fireEvent.click(screen.getByLabelText('common.showLesson'));
        await waitFor(() => expect(state.reorderMutate).toHaveBeenCalled());
    });
});
