// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const tm = vi.hoisted(() => ({
    lessonQuery: {isPending: false, error: null as Error | null, data: undefined as unknown},
    checklistMutation: {isPending: false, error: null as Error | null, mutate: vi.fn()},
    coursesQuery: {isPending: false, isFetching: false, error: null as Error | null, data: [] as unknown[], refetch: vi.fn()},
}));

vi.mock('next/link', () => ({
    default: ({href, children, className, ...rest}: {href: string; children: ReactNode; className?: string; [k: string]: unknown}) => (
        <a href={href} className={className} {...rest}>{children}</a>
    ),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
    }),
}));
vi.mock('@/hooks/useTraining', () => ({
    useTrainingLesson: () => tm.lessonQuery,
    useTrainingCourseChecklist: () => tm.checklistMutation,
    useTrainingCourses: () => tm.coursesQuery,
}));
vi.mock('@/components/training/player/TrainingLessonViewers', () => ({
    LessonResourceList: ({resources}: {resources: {id: number; title: string}[]}) => (
        <div data-testid="resource-list">{resources.map(r => r.title).join(',')}</div>
    ),
}));

import {TrainingPlayerCurriculumSidebar} from '@/components/training/player/TrainingPlayerCurriculumSidebar';
import {TrainingPlayerLessonTabs} from '@/components/training/player/TrainingPlayerLessonTabs';
import {TrainingCourseCatalog} from '@/components/training/catalog/TrainingCourseCatalog';
import {TrainingPdfThumbnailStrip, TrainingPdfToolbar} from '@/components/training/player/TrainingPdfToolbar';

describe('TrainingPlayerCurriculumSidebar branch coverage', () => {
    beforeEach(() => {
        tm.lessonQuery = {isPending: false, error: null, data: undefined};
    });
    afterEach(cleanup);

    it('covers empty sections, >3 sections auto-collapse/toggle, LessonResourcesMenu error/pending/empty/populated + outside mousedown + Escape', () => {
        const onClose = vi.fn();

        // Empty sections
        const rEmpty = render(
            <TrainingPlayerCurriculumSidebar sections={[]} currentId={null} hrefForLesson={id => `/l/${id}`} onClose={onClose} />,
        );
        expect(screen.getByText('Chưa có bài học.')).toBeTruthy();
        fireEvent.click(screen.getByLabelText('Ẩn nội dung khóa học'));
        expect(onClose).toHaveBeenCalled();
        rEmpty.unmount();

        // 4 sections (section 1 holds currentId=10 so open; section 2..4 closed until toggled)
        const sections = [
            {title: 'S1', lessons: [{id: 10, title: 'L1', type: 'VIDEO', durationMinutes: 5, completed: true, resourceCount: 2}]},
            {title: 'S2', lessons: [{id: 20, title: 'L2', type: 'UNKNOWN' as never, durationMinutes: 10, completed: false, resourceCount: 0}]},
            {title: 'S3', lessons: [{id: 30, title: 'L3', type: 'SLIDES', durationMinutes: 8, completed: false}]},
            {title: 'S4', lessons: [{id: 40, title: 'L4', type: 'ARTICLE', durationMinutes: 4, completed: false}]},
        ] as never;

        // 1. Resources menu: pending -> close via Escape
        tm.lessonQuery = {isPending: true, error: null, data: undefined};
        const r1 = render(
            <TrainingPlayerCurriculumSidebar sections={sections} currentId={10} hrefForLesson={id => `/l/${id}`} onClose={onClose} />,
        );
        // Toggle section 2 open & section 1 closed then open again
        fireEvent.click(screen.getByText(/Phần 2: S2/));
        expect(screen.getByText(/2\. L2/)).toBeTruthy();
        fireEvent.click(screen.getByText(/Tài liệu \(2\)/));
        expect(screen.getByLabelText('Đang tải tài liệu')).toBeTruthy();
        fireEvent.keyDown(document, {key: 'Enter'});
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(screen.queryByLabelText('Đang tải tài liệu')).toBeNull();
        r1.unmount();

        // 2. Resources menu: error -> close via outside mousedown
        tm.lessonQuery = {isPending: false, error: new Error('Load err'), data: undefined};
        const r2 = render(
            <TrainingPlayerCurriculumSidebar sections={sections} currentId={10} hrefForLesson={id => `/l/${id}`} onClose={onClose} />,
        );
        fireEvent.click(screen.getByText(/Tài liệu \(2\)/));
        expect(screen.getByRole('alert')).toBeTruthy();
        fireEvent.mouseDown(document.body);
        expect(screen.queryByRole('alert')).toBeNull();
        r2.unmount();

        // 3. Resources menu: empty resources
        tm.lessonQuery = {isPending: false, error: null, data: {resources: []}};
        const r3 = render(
            <TrainingPlayerCurriculumSidebar sections={sections} currentId={10} hrefForLesson={id => `/l/${id}`} onClose={onClose} />,
        );
        fireEvent.click(screen.getByText(/Tài liệu \(2\)/));
        expect(screen.getByText('Bài học này không có tài liệu.')).toBeTruthy();
        r3.unmount();

        // 4. Resources menu: populated resources
        tm.lessonQuery = {isPending: false, error: null, data: {resources: [{id: 1, title: 'SOP.pdf'}]}};
        render(
            <TrainingPlayerCurriculumSidebar sections={sections} currentId={10} hrefForLesson={id => `/l/${id}`} onClose={onClose} />,
        );
        fireEvent.click(screen.getByText(/Tài liệu \(2\)/));
        expect(screen.getByTestId('resource-list').textContent).toBe('SOP.pdf');
    });
});

describe('TrainingPlayerLessonTabs branch coverage', () => {
    beforeEach(() => {
        tm.checklistMutation = {isPending: false, error: null, mutate: vi.fn()};
    });
    afterEach(cleanup);

    it('covers overview variants, resources loading/empty/populated, checklist empty/toggle/uncheck/pending/error', () => {
        const courseBase = {
            id: 1,
            title: 'UAV 101',
            summary: 'Tóm tắt khóa học',
            targetPortal: 'CUSTOMER',
            category: 'SAFETY',
            level: 'BEGINNER',
            isMandatory: true,
            lessonCount: 2,
            estimatedMinutes: 30,
            documentCount: 3,
            checklistSteps: ['Kiểm tra pin', 'Kiểm tra cánh quạt'],
            checkedSteps: [0],
            sections: [{title: 'S1', lessons: [{id: 1, completed: true}]}],
        } as never;

        // 1. Loading resources + checklist toggle (check step 1 -> markCompleted=true, uncheck step 0 -> markCompleted=false) + mutation error
        tm.checklistMutation.error = new Error('Save failed');
        const r1 = render(
            <TrainingPlayerLessonTabs
                course={courseBase}
                slug="uav-101"
                currentItem={{id: 1, resourceCount: 1} as never}
                lesson={undefined}
                lessonLoading
            />,
        );
        expect(screen.getByText('Bắt buộc')).toBeTruthy();
        fireEvent.click(screen.getByRole('tab', {name: /Tài liệu/}));
        expect(screen.getByLabelText('Đang tải tài liệu')).toBeTruthy();

        fireEvent.click(screen.getByRole('tab', {name: /Checklist/}));
        const checkboxes = screen.getAllByRole('checkbox');
        fireEvent.click(checkboxes[1]);
        expect(tm.checklistMutation.mutate).toHaveBeenCalledWith({checkedSteps: [0, 1], markCompleted: true});
        fireEvent.click(checkboxes[0]);
        expect(tm.checklistMutation.mutate).toHaveBeenCalledWith({checkedSteps: [], markCompleted: false});
        expect(screen.getByRole('alert')).toBeTruthy();
        r1.unmount();

        // 2. Populated resources
        const r2 = render(
            <TrainingPlayerLessonTabs
                course={{...courseBase, isMandatory: false, lessonCount: 0, documentCount: 0, summary: '', checklistSteps: [], checkedSteps: undefined} as never}
                slug="uav-101"
                currentItem={{id: 1, resourceCount: 0} as never}
                lesson={{id: 1, title: 'Bài 1', resources: [{id: 1, title: 'File A'}]} as never}
                lessonLoading={false}
            />,
        );
        fireEvent.click(screen.getByRole('tab', {name: /Tài liệu/}));
        expect(screen.getByTestId('resource-list').textContent).toBe('File A');
        fireEvent.click(screen.getByRole('tab', {name: 'Checklist'}));
        expect(screen.getByText('Khóa học này không có checklist thực hành.')).toBeTruthy();
        r2.unmount();

        // 3. Empty resources (no currentItem) & pending checklist mutation guard
        tm.checklistMutation = {isPending: true, error: null, mutate: vi.fn()};
        render(
            <TrainingPlayerLessonTabs
                course={courseBase}
                slug="uav-101"
                currentItem={null}
                lesson={undefined}
                lessonLoading={false}
            />,
        );
        fireEvent.click(screen.getByRole('tab', {name: 'Tài liệu'}));
        expect(screen.getByText('Không có tài liệu đính kèm')).toBeTruthy();
    });
});

describe('TrainingCourseCatalog & TrainingPdfToolbar branch coverage', () => {
    beforeEach(() => {
        tm.coursesQuery = {isPending: false, isFetching: false, error: null, data: [], refetch: vi.fn()};
    });
    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    it('covers TrainingCourseCatalog error+retry, pending, empty vs filtered empty+reset, embedded, manage, and all CourseCard CTA states', () => {
        // Error + retry + embedded
        tm.coursesQuery.error = new Error('Fetch err');
        const r1 = render(<TrainingCourseCatalog portal="CUSTOMER" courseHref={s => `/t/${s}`} embedded />);
        fireEvent.click(screen.getByText('common.retry'));
        expect(tm.coursesQuery.refetch).toHaveBeenCalled();
        r1.unmount();

        // Pending + isFetching
        tm.coursesQuery.error = null;
        tm.coursesQuery.isPending = true;
        tm.coursesQuery.isFetching = true;
        const r2 = render(<TrainingCourseCatalog portal="CUSTOMER" courseHref={s => `/t/${s}`} />);
        expect(screen.getByLabelText('marketplaceShop.trainingLoading')).toBeTruthy();
        r2.unmount();

        // Empty unfiltered
        tm.coursesQuery.isPending = false;
        tm.coursesQuery.isFetching = false;
        tm.coursesQuery.data = [];
        const r3 = render(<TrainingCourseCatalog portal="CUSTOMER" courseHref={s => `/t/${s}`} />);
        expect(screen.getByText('marketplaceShop.trainingEmptyTitle')).toBeTruthy();
        r3.unmount();

        // Populated with all 4 card states (empty manage=true, start, continue, done) + search clear + no-match reset
        tm.coursesQuery.data = [
            {id: 1, slug: 'c1', code: 'C1', title: 'Empty Course', summary: '', category: 'SAFETY', status: 'NOT_STARTED', lessonCount: 0, completedLessons: 0, estimatedMinutes: 10, progressPercent: 0},
            {id: 2, slug: 'c2', code: 'C2', title: 'Start Course', summary: 'Desc', category: 'SAFETY', status: 'NOT_STARTED', lessonCount: 3, completedLessons: 0, estimatedMinutes: 20, documentCount: 2, isMandatory: true, coverUrl: 'https://cdn/1.jpg', progressPercent: 0},
            {id: 3, slug: 'c3', code: 'C3', title: 'Progress Course', summary: 'Desc', category: 'OPS', status: 'IN_PROGRESS', lessonCount: 4, completedLessons: 2, estimatedMinutes: 30, progressPercent: 50},
            {id: 4, slug: 'c4', code: 'C4', title: 'Done Course', summary: 'Desc', category: 'OPS', status: 'COMPLETED', lessonCount: 4, completedLessons: 4, estimatedMinutes: 40, progressPercent: 100},
        ];
        render(<TrainingCourseCatalog portal="CUSTOMER" courseHref={s => `/t/${s}`} manage />);
        expect(screen.getByText('Đã hoàn thành')).toBeTruthy();
        expect(screen.getByText('Tiếp tục học')).toBeTruthy();
        expect(screen.getByText('Bắt đầu')).toBeTruthy();
        expect(screen.getByText(/Thêm video, PDF/)).toBeTruthy();

        const searchInput = screen.getByLabelText('marketplaceShop.trainingSearch');
        fireEvent.change(searchInput, {target: {value: 'zzzz-no-match'}});
        expect(screen.getByText('marketplaceShop.trainingNoMatchTitle')).toBeTruthy();
        fireEvent.click(screen.getByText('publicSite.catalog.resetFilters'));
        fireEvent.change(searchInput, {target: {value: 'Done'}});
        fireEvent.click(screen.getByLabelText('marketplaceShop.trainingClearSearch'));
        fireEvent.click(screen.getByLabelText('marketplaceShop.trainingRefresh'));
        expect(tm.coursesQuery.refetch).toHaveBeenCalledTimes(2);
    });

    it('covers TrainingPdfToolbar controls & TrainingPdfThumbnailStrip (with and without IntersectionObserver)', async () => {
        const onPageDraftChange = vi.fn();
        const onGoTo = vi.fn();
        const onZoomChange = vi.fn((fn: (c: number) => number) => fn(1.5));
        const onToggleBookMode = vi.fn();
        const onToggleThumbnails = vi.fn();
        const onToggleFullscreen = vi.fn();

        const r1 = render(
            <TrainingPdfToolbar
                loading={false}
                page={3}
                pageCount={6}
                spread={[3, 4]}
                pageDraft="3"
                zoom={1.5}
                fullscreen={true}
                bookMode={true}
                canBookMode={true}
                showThumbnails={true}
                onPageDraftChange={onPageDraftChange}
                onGoTo={onGoTo}
                onZoomChange={onZoomChange}
                onToggleBookMode={onToggleBookMode}
                onToggleThumbnails={onToggleThumbnails}
                onToggleFullscreen={onToggleFullscreen}
            />,
        );
        fireEvent.click(screen.getByLabelText('Trang trước'));
        fireEvent.click(screen.getByLabelText('Trang sau'));
        fireEvent.click(screen.getByLabelText('Thu nhỏ'));
        fireEvent.click(screen.getByLabelText('Phóng to'));
        fireEvent.click(screen.getByLabelText('Vừa trang'));
        fireEvent.click(screen.getByLabelText('Thoát toàn màn hình'));

        const pageInput = screen.getByLabelText('Số trang');
        fireEvent.focus(pageInput);
        fireEvent.change(pageInput, {target: {value: '4a'}});
        fireEvent.keyDown(pageInput, {key: 'Enter'});
        fireEvent.keyDown(pageInput, {key: 'Escape'});
        fireEvent.blur(pageInput);
        expect(onGoTo).toHaveBeenCalled();
        expect(onPageDraftChange).toHaveBeenCalledWith(null);
        expect(onZoomChange).toHaveBeenCalledTimes(3);
        r1.unmount();

        // ThumbnailStrip: without IntersectionObserver (setTimeout fallback) + pdf render success & reject
        vi.stubGlobal('IntersectionObserver', undefined);
        const onSelect = vi.fn();
        const renderMock = vi.fn(() => ({promise: Promise.resolve(), cancel: vi.fn()}));
        const fakeDoc = {
            numPages: 2,
            getPage: vi.fn(async (n: number) => {
                if (n === 2) throw new Error('page fail');
                return {
                    getViewport: ({scale}: {scale: number}) => ({width: 200 * scale, height: 300 * scale}),
                    render: renderMock,
                };
            }),
        };
        const r2 = render(<TrainingPdfThumbnailStrip doc={fakeDoc as never} page={1} spread={[1]} onSelect={onSelect} />);
        fireEvent.click(screen.getByLabelText('Trang 2'));
        expect(onSelect).toHaveBeenCalledWith(2);
        await waitFor(() => expect(renderMock).toHaveBeenCalled());
        r2.unmount();

        // ThumbnailStrip with IntersectionObserver + scrollTo trigger
        let ioCb: ((entries: {isIntersecting: boolean}[]) => void) | null = null;
        class FakeIO {
            constructor(cb: (entries: {isIntersecting: boolean}[]) => void) {
                ioCb = cb;
            }
            observe() {}
            disconnect() {}
        }
        vi.stubGlobal('IntersectionObserver', FakeIO);
        const r3 = render(<TrainingPdfThumbnailStrip doc={fakeDoc as never} page={1} spread={[1, 2]} onSelect={onSelect} />);
        act(() => {
            ioCb?.([{isIntersecting: false}]);
            ioCb?.([{isIntersecting: true}]);
        });
        await waitFor(() => expect(fakeDoc.getPage).toHaveBeenCalled());
        r3.unmount();
    });
});
