import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen} from '@testing-library/react';
import * as WebBrowser from 'expo-web-browser';
import {TrainingLessonScreen} from '@/components/training/TrainingLessonScreen';
import {TrainingCourseScreen} from '@/components/training/TrainingCourseScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, q} from '../_setup/query';
import {nav, router} from '../_setup/native-mocks';
import type {TrainingCourseDetail, TrainingLessonDetail} from '@/shared/types/training.types';

const h = vi.hoisted(() => ({
    lesson: {} as Record<string, unknown>,
    course: {} as Record<string, unknown>,
    progress: {} as Record<string, unknown>,
    checklist: {} as Record<string, unknown>,
}));

vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useTraining', () => ({
    useTrainingLesson: () => h.lesson,
    useTrainingLessonProgress: () => h.progress,
    useTrainingCourse: () => h.course,
    useTrainingCourseChecklist: () => h.checklist,
}));

const MARKDOWN = '# Quy trình\n\nĐọc **kỹ** hướng dẫn.\n\n## An toàn\n\n- Kiểm tra pin\n- Kiểm tra cánh quạt\n\n1. Bật RTK\n2. Cất cánh\n\n> Lưu ý gió mạnh\n\n[Tài liệu](https://example.com/doc)';

const lesson = (over: Partial<TrainingLessonDetail> = {}): TrainingLessonDetail => ({
    id: 5, courseCode: 'SAFE-01', courseSlug: 'an-toan-bay', title: 'Kiểm tra trước bay', type: 'ARTICLE',
    durationMinutes: 12, video: null, slides: [], bodyMarkdown: MARKDOWN, document: null,
    resources: [{title: 'Checklist.pdf', url: 'https://files.example/checklist.pdf', contentType: 'application/pdf', size: 20480},
        {title: 'Không có link', url: null, contentType: 'application/pdf', size: 10}],
    completed: false, positionSeconds: 30, prevLessonId: 4, nextLessonId: 6, ...over,
});

const course = (over: Partial<TrainingCourseDetail> = {}): TrainingCourseDetail => ({
    id: 1, code: 'SAFE-01', slug: 'an-toan-bay', title: 'An toàn bay cơ bản', summary: 'Khoá bắt buộc', category: 'SAFETY',
    level: 'FOUNDATION', targetPortal: 'OPERATIONS', isMandatory: true, estimatedMinutes: 90, coverUrl: null,
    lessonCount: 3, videoCount: 1, documentCount: 1, completedLessons: 1, progressPercent: 33, status: 'IN_PROGRESS',
    overviewMarkdown: MARKDOWN, checklistSteps: ['Đọc tài liệu', 'Xem video', 'Làm bài kiểm tra'], checkedSteps: [0],
    sections: [
        {title: 'Chương 1', lessons: [
            {id: 4, title: 'Giới thiệu', type: 'VIDEO', durationMinutes: 5, completed: true},
            {id: 5, title: 'Kiểm tra trước bay', type: 'ARTICLE', durationMinutes: 12, completed: false, resourceCount: 2},
        ]},
        {title: 'Chương 2', lessons: [{id: 6, title: 'Quy định', type: 'DOCUMENT', durationMinutes: 0, completed: false}]},
    ],
    ...over,
});

describe('TrainingLessonScreen', () => {
    beforeEach(() => {
        nav.params = {id: '5', slug: 'an-toan-bay'};
        nav.pathname = '/operations/training/lesson/5';
        h.progress = m();
    });

    test('loading and error states', () => {
        h.lesson = loading();
        const {unmount} = renderWithProviders(<TrainingLessonScreen/>);
        unmount();
        h.lesson = failed();
        renderWithProviders(<TrainingLessonScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        expect((h.lesson as {refetch: ReturnType<typeof vi.fn>}).refetch).toHaveBeenCalled();
    });

    test('article lesson renders markdown, resources and prev/next navigation', () => {
        h.lesson = q(lesson());
        renderWithProviders(<TrainingLessonScreen/>);
        expect(screen.getByText('Kiểm tra trước bay')).toBeTruthy();
        expect(screen.getByText(/Kiểm tra pin/)).toBeTruthy();
        screen.getAllByRole('link').forEach(link => fireEvent.click(link));
        expect(WebBrowser.openBrowserAsync).toHaveBeenCalled();
        screen.getAllByRole('button').forEach(button => fireEvent.click(button));
        expect(router.replace).toHaveBeenCalled();
        expect((h.progress.mutate as ReturnType<typeof vi.fn>)).toHaveBeenCalled();
    });

    test('video, slides and document lessons each render their player', () => {
        const kinds: Partial<TrainingLessonDetail>[] = [
            {type: 'VIDEO', video: {kind: 'FILE', url: 'https://files.example/v.mp4', contentType: 'video/mp4'}, bodyMarkdown: null},
            {type: 'VIDEO', video: {kind: 'EXTERNAL', url: 'https://youtube.com/watch?v=1'}, bodyMarkdown: null, completed: true},
            {type: 'SLIDES', slides: [{url: 'https://files.example/1.png', caption: 'Trang 1'}, {url: null, caption: null}], bodyMarkdown: null},
            {type: 'DOCUMENT', document: {url: 'https://files.example/q.pdf', fileName: 'quy-dinh.pdf', size: 1024}, bodyMarkdown: null, nextLessonId: null},
            {type: 'DOCUMENT', document: {kind: 'EMBED', url: 'https://docs.google.com/x/preview', provider: 'GOOGLE'}, bodyMarkdown: null, prevLessonId: null},
            {type: 'ARTICLE', bodyMarkdown: null, resources: []},
        ];
        for (const over of kinds) {
            h.lesson = q(lesson(over));
            const {unmount} = renderWithProviders(<TrainingLessonScreen/>);
            screen.getAllByRole('button').forEach(button => fireEvent.click(button));
            unmount();
        }
    });
});

describe('TrainingCourseScreen', () => {
    beforeEach(() => {
        nav.params = {slug: 'an-toan-bay'};
        nav.pathname = '/operations/training/an-toan-bay';
        h.checklist = m();
    });

    test('loading and error states', () => {
        h.course = loading();
        const {unmount} = renderWithProviders(<TrainingCourseScreen/>);
        unmount();
        h.course = failed();
        renderWithProviders(<TrainingCourseScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
    });

    test('renders curriculum and toggles checklist steps', () => {
        h.course = q(course());
        renderWithProviders(<TrainingCourseScreen/>);
        expect(screen.getByText('An toàn bay cơ bản')).toBeTruthy();
        expect(screen.getByText('Quy định')).toBeTruthy();
        screen.getAllByRole('button').forEach(button => fireEvent.click(button));
        screen.queryAllByRole('checkbox').forEach(box => fireEvent.click(box));
        expect(router.push).toHaveBeenCalled();
    });

    test('completed course and an empty course', () => {
        h.course = q(course({status: 'COMPLETED', progressPercent: 100, completedLessons: 3, checkedSteps: [0, 1, 2], isMandatory: false}));
        const {unmount} = renderWithProviders(<TrainingCourseScreen/>);
        screen.getAllByRole('button').forEach(button => fireEvent.click(button));
        unmount();
        h.course = q(course({sections: [], lessonCount: 0, checklistSteps: [], overviewMarkdown: ''}));
        const blank = renderWithProviders(<TrainingCourseScreen/>);
        expect(screen.getByText(/Chưa có bài học/)).toBeTruthy();
        blank.unmount();
        // Text only: the text is the lesson, so nothing says the course is empty.
        h.course = q(course({sections: [], lessonCount: 0, status: 'COMPLETED'}));
        renderWithProviders(<TrainingCourseScreen/>);
        expect(screen.queryByText(/Chưa có bài học/)).toBeNull();
        expect(screen.getByText('Đã hoàn thành')).toBeTruthy();
    });
});
