// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';
import type {TrainingCourseDetail, TrainingLessonDetail, TrainingLessonType} from '@/types/training.types';

const mocks = vi.hoisted(() => {
    const fakePage = {
        getViewport: vi.fn(({scale}: {scale: number}) => ({width: 600 * scale, height: 800 * scale})),
        render: vi.fn(() => ({promise: Promise.resolve(), cancel: vi.fn()})),
    };
    const fakeDoc = {
        numPages: 4,
        getPage: vi.fn(async () => fakePage),
        destroy: vi.fn(async () => {}),
    };
    const loadingTask = {
        promise: Promise.resolve(fakeDoc),
        destroy: vi.fn(async () => {}),
    };
    return {
        replace: vi.fn(),
        pathname: '/customer/training/drone-101',
        searchParams: new URLSearchParams('lesson=101'),
        coursesQuery: {isPending: false, isError: false, error: null as Error | null, data: [] as unknown[], refetch: vi.fn()},
        courseQuery: {isPending: false, error: null as Error | null, data: undefined as TrainingCourseDetail | undefined},
        lessonQuery: {isPending: false, error: null as Error | null, data: undefined as TrainingLessonDetail | undefined},
        progressMutate: vi.fn(),
        progressReset: vi.fn(),
        fakeDoc,
        fakePage,
        pdfjs: {
            GlobalWorkerOptions: {workerSrc: ''},
            getDocument: vi.fn(() => loadingTask),
        },
    };
});

vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => mocks.pdfjs);
vi.mock('next/link', () => ({
    default: ({href, children, className, onClick}: {href: string; children: ReactNode; className?: string; onClick?: () => void}) => (
        <a href={href} className={className} onClick={onClick}>{children}</a>
    ),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({replace: mocks.replace}),
    usePathname: () => mocks.pathname,
    useSearchParams: () => mocks.searchParams,
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatNumber: (n: number) => String(n),
    }),
}));
vi.mock('@/hooks/useTraining', () => ({
    useTrainingCourses: () => mocks.coursesQuery,
    useTrainingCourse: () => mocks.courseQuery,
    useTrainingLesson: () => mocks.lessonQuery,
    useTrainingLessonProgress: () => ({
        mutate: mocks.progressMutate,
        reset: mocks.progressReset,
        isPending: false,
        error: null,
    }),
    useTrainingCourseChecklist: () => ({
        mutate: vi.fn(),
        isPending: false,
        error: null,
    }),
}));

import {TrainingCourseCatalog} from '@/components/training/catalog/TrainingCourseCatalog';
import {MarkdownSopRenderer} from '@/components/training/player/MarkdownSopRenderer';
import {TrainingCoursePlayer} from '@/components/training/player/TrainingCoursePlayer';
import {PdfPageViewer} from '@/components/training/player/TrainingPdfViewer';
import {SlidesLesson} from '@/components/training/player/TrainingSlidesViewer';
import {ExternalVideoLesson, LessonMediaEmpty, VideoFileLesson} from '@/components/training/player/TrainingVideoAndStage';
import {DocumentLesson, LessonResourceList} from '@/components/training/player/TrainingLessonViewers';
import {
    isEditableTarget,
    readStoredPage,
    resolvePdfDocumentUrl,
    storePage,
} from '@/components/training/player/training-pdf-helpers';

const makeLesson = (id: number, type: TrainingLessonType, extra: Partial<TrainingLessonDetail> = {}): TrainingLessonDetail => ({
    id,
    title: `Lesson ${id}`,
    type,
    durationMinutes: 12,
    summary: 'Lesson summary text',
    bodyMarkdown: '## SOP Heading\n### Sub\n- Bullet **bold** and `code`\n1. Ordered step\n| Col A | Col B |\n| --- | --- |\n| 1 | 2 |\nPlain text.',
    completed: false,
    positionSeconds: 15,
    checklist: ['Check props', 'Verify RTK'],
    resources: [
        {id: 501, title: 'Checklist PDF', filename: 'checklist.pdf', contentType: 'application/pdf', sizeBytes: 5000, url: 'https://cdn.example.com/checklist.pdf'},
        {id: 502, title: 'Ref Link', filename: 'ref.xlsx', contentType: 'application/vnd.ms-excel', sizeBytes: 2048, url: 'https://cdn.example.com/ref.xlsx'},
    ],
    document: {kind: 'FILE', url: 'https://cdn.example.com/guide.pdf', filename: 'guide.pdf', contentType: 'application/pdf', sizeBytes: 12345},
    video: {kind: 'FILE', url: 'https://cdn.example.com/clip.mp4', contentType: 'video/mp4'},
    slides: [
        {id: 1, title: 'Slide 1', caption: 'Intro', url: 'https://cdn.example.com/s1.png', sortOrder: 1},
        {id: 2, title: 'Slide 2', caption: 'Wrap up', url: 'https://cdn.example.com/s2.png', sortOrder: 2},
    ],
    ...extra,
} as unknown as TrainingLessonDetail);

const sampleCourse: TrainingCourseDetail = {
    id: 1,
    slug: 'drone-101',
    title: 'Drone Safety 101',
    description: 'Comprehensive UAV training',
    category: 'SAFETY',
    portalTier: 'CUSTOMER',
    status: 'IN_PROGRESS',
    totalLessons: 4,
    completedLessons: 1,
    progressPercent: 25,
    totalDurationMinutes: 45,
    checklistSteps: ['Check props', 'Verify GPS lock'],
    checkedSteps: [0],
    sections: [
        {
            id: 1,
            title: 'Section 1: Fundamentals',
            sortOrder: 1,
            lessons: [
                {id: 101, title: 'SOP Article', type: 'ARTICLE', durationMinutes: 10, completed: false, sortOrder: 1},
                {id: 102, title: 'PDF Manual', type: 'DOCUMENT', durationMinutes: 15, completed: false, sortOrder: 2},
                {id: 103, title: 'Slide Deck', type: 'SLIDES', durationMinutes: 10, completed: false, sortOrder: 3},
                {id: 104, title: 'Flight Video', type: 'VIDEO', durationMinutes: 10, completed: true, sortOrder: 4},
            ],
        },
    ],
} as unknown as TrainingCourseDetail;

beforeEach(() => {
    class RO {
        observe() {}
        disconnect() {}
    }
    globalThis.ResizeObserver = RO as unknown as typeof ResizeObserver;
    class IO {
        observe() {}
        disconnect() {}
        unobserve() {}
    }
    globalThis.IntersectionObserver = IO as unknown as typeof IntersectionObserver;

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
        setTransform: vi.fn(),
        clearRect: vi.fn(),
        fillRect: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    Element.prototype.scrollIntoView = vi.fn();
    Element.prototype.scrollTo = vi.fn();
    localStorage.clear();
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('training-pdf-helpers & MarkdownSopRenderer', () => {
    it('resolves PDF URLs, stores/reads pages, checks editable targets, and renders full Markdown SOP', () => {
        expect(resolvePdfDocumentUrl('https://bucket.r2.cloudflarestorage.com/doc.pdf')).toContain('/api/training-pdf-proxy?url=');
        expect(resolvePdfDocumentUrl('http://localhost:8080/api/v1/training/assets/1')).toContain('/api/training-pdf-proxy?url=');
        expect(resolvePdfDocumentUrl('https://cdn.example.com/plain.pdf')).toBe('https://cdn.example.com/plain.pdf');

        storePage('doc1', 3);
        expect(readStoredPage('doc1', 5)).toBe(3);

        const inp = document.createElement('input');
        const div = document.createElement('div');
        expect(isEditableTarget(inp)).toBe(true);
        expect(isEditableTarget(div)).toBe(false);
        expect(isEditableTarget(null)).toBe(false);

        render(
            <MarkdownSopRenderer
                markdown={'## Title\n### Sub\n- One **strong** `code`\n1. First\n2. Second\n| A | B |\n| - | - |\n| 1 | 2 |\nPlain paragraph.'}
            />
        );
        expect(screen.getByText('Title')).toBeTruthy();
        expect(screen.getByText('strong')).toBeTruthy();
        expect(screen.getByText('code')).toBeTruthy();
    });
});

describe('MarkdownSopRenderer', () => {
    it('renders code inside bold text and headings without stray backticks', () => {
        const {container} = render(<MarkdownSopRenderer markdown={'## Trang (`/admin`)\n- **Hạn mức (`Quota`)** còn lại'}/>);
        expect(container.textContent).toBe('Trang (/admin)Hạn mức (Quota) còn lại');
        expect(container.querySelector('strong code')?.textContent).toBe('Quota');
    });
});

describe('TrainingCourseCatalog', () => {
    it('renders loading, error, populated, search filter, category filter, and empty states', () => {
        mocks.coursesQuery = {isPending: true, isError: false, error: null, data: [], refetch: vi.fn()};
        const {rerender} = render(<TrainingCourseCatalog portal="CUSTOMER" courseHref={s => `/customer/training/${s}`} />);

        mocks.coursesQuery = {isPending: false, isError: true, error: new Error('Load failed'), data: [], refetch: vi.fn()};
        rerender(<TrainingCourseCatalog portal="CUSTOMER" courseHref={s => `/customer/training/${s}`} embedded />);
        fireEvent.click(screen.getByRole('button', {name: 'common.retry'}));
        expect(mocks.coursesQuery.refetch).toHaveBeenCalledTimes(1);

        mocks.coursesQuery = {
            isPending: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
            data: [
                {id: 1, slug: 'safety-101', title: 'Safety Course', description: 'Preflight', category: 'SAFETY', status: 'COMPLETED', totalLessons: 5, completedLessons: 5, progressPercent: 100, totalDurationMinutes: 30},
                {id: 2, slug: 'ops-201', title: 'Empty Ops', description: 'Pending', category: 'OPERATIONS', status: 'NOT_STARTED', totalLessons: 0, completedLessons: 0, progressPercent: 0, totalDurationMinutes: 0},
            ],
        };
        rerender(<TrainingCourseCatalog portal="CUSTOMER" courseHref={s => `/customer/training/${s}`} manage />);
        expect(screen.getByText('Safety Course')).toBeTruthy();

        const search = screen.getByRole('searchbox');
        fireEvent.change(search, {target: {value: 'Safety'}});
        expect(screen.queryByText('Empty Ops')).toBeNull();
        fireEvent.click(screen.getByLabelText('marketplaceShop.trainingClearSearch'));
        expect(screen.getByText('Empty Ops')).toBeTruthy();

        fireEvent.change(search, {target: {value: 'nonexistent'}});
        expect(screen.queryByText('Safety Course')).toBeNull();
    });
});

describe('PdfPageViewer, SlidesLesson, DocumentLesson, LessonResourceList & Video viewers', () => {
    it('loads PDF via pdfjs, navigates pages, switches zoom & single/book mode, toggles thumbnails, handles keyboard shortcuts', async () => {
        const onReachEnd = vi.fn();
        render(
            <PdfPageViewer
                url="https://cdn.example.com/manual.pdf"
                title="UAV Manual"
                storageKey="manual-1"
                onReachEnd={onReachEnd}
            />
        );

        await waitFor(() => expect(mocks.pdfjs.getDocument).toHaveBeenCalled());
        await waitFor(() => expect(screen.getByText(/\/ 4/)).toBeTruthy());

        const buttons = screen.getAllByRole('button');
        for (const btn of buttons) {
            if (!(btn as HTMLButtonElement).disabled && !btn.getAttribute('aria-label')?.includes('Toàn màn hình')) {
                fireEvent.click(btn);
            }
        }
        fireEvent.keyDown(window, {key: 'ArrowRight'});
        fireEvent.keyDown(window, {key: 'ArrowLeft'});
        fireEvent.keyDown(window, {key: '+'});
        fireEvent.keyDown(window, {key: '-'});
        fireEvent.keyDown(window, {key: '0'});
    });

    it('renders SlidesLesson, VideoFileLesson, ExternalVideoLesson, DocumentLesson (embed & empty), and LessonResourceList', () => {
        const onReachedEnd = vi.fn();
        const onSave = vi.fn();
        render(
            <div>
                <SlidesLesson
                    slides={[
                        {id: 1, title: 'S1', caption: 'First slide', url: 'https://cdn/s1.png', sortOrder: 1} as never,
                        {id: 2, title: 'S2', caption: 'Last slide', url: 'https://cdn/s2.png', sortOrder: 2} as never,
                    ]}
                    title="Safety Deck"
                    completed={false}
                    onReachedEnd={onReachedEnd}
                />
                <SlidesLesson slides={[]} title="Empty Deck" completed={false} onReachedEnd={vi.fn()} />
                <VideoFileLesson url="https://cdn/clip.mp4" contentType="video/mp4" completed={false} positionSeconds={10} onSave={onSave} />
                <ExternalVideoLesson url="https://www.youtube.com/embed/dQw4w9WgXcQ" title="YT" />
                <ExternalVideoLesson url="https://evil.example.com/bad" title="Bad" />
                <DocumentLesson
                    document={{kind: 'EXTERNAL', url: 'https://docs.google.com/document/d/abc/preview', title: 'GDoc'} as never}
                    title="Doc"
                    lessonId={99}
                    completed={false}
                    onReachedEnd={vi.fn()}
                />
                <DocumentLesson document={null} title="Missing Doc" lessonId={100} completed={false} onReachedEnd={vi.fn()} />
                <LessonResourceList resources={makeLesson(1, 'ARTICLE').resources} />
                <LessonMediaEmpty title="No media" detail="Add a file" tone="light" />
            </div>
        );

        // Navigate slides via keyboard ArrowRight to reach end
        fireEvent.keyDown(window, {key: 'ArrowRight'});
        expect(onReachedEnd).toHaveBeenCalledTimes(1);

        // Video events
        const video = document.querySelector('video')!;
        fireEvent.loadedMetadata(video);
        fireEvent.timeUpdate(video);
        fireEvent.pause(video);
        fireEvent.ended(video);
        expect(onSave).toHaveBeenCalled();
        fireEvent.error(video);
        expect(screen.getByText('Không phát được video')).toBeTruthy();
    });
});

describe('TrainingCoursePlayer full integration', () => {
    it('shows the course text when no lesson file was uploaded, with its checklist', () => {
        const readable = {...sampleCourse, sections: [], lessonCount: 0, estimatedMinutes: 15, overviewMarkdown: '## Giấy phép bay\nNộp trước 7 ngày.'};
        mocks.courseQuery = {data: readable, error: null, isPending: false} as never;
        mocks.lessonQuery = {data: undefined, error: null, isPending: false} as never;
        render(<TrainingCoursePlayer slug="drone-101" backHref="/customer/training"/>);
        expect(screen.getByText('Nộp trước 7 ngày.')).toBeTruthy();
        expect(screen.queryByText('Chưa có bài học')).toBeNull();
        expect(screen.queryByText('0/0 bài')).toBeNull();
        fireEvent.click(screen.getByRole('tab', {name: /Checklist/}));
        expect(screen.getByText('Verify GPS lock')).toBeTruthy();
    });

    it('renders course player across 404, loading, and all lesson types + tabs + sidebar toggle + completion', () => {
        mocks.courseQuery = {isPending: false, error: new ApiError(404, 'NOT_FOUND', 'Missing'), data: undefined};
        const {rerender} = render(<TrainingCoursePlayer slug="missing" backHref="/customer/training" />);
        expect(screen.getByText('Không tìm thấy khóa học')).toBeTruthy();

        mocks.courseQuery = {isPending: true, error: null, data: undefined};
        rerender(<TrainingCoursePlayer slug="drone-101" backHref="/customer/training" />);
        expect(screen.getByRole('status')).toBeTruthy();

        // ARTICLE lesson
        mocks.courseQuery = {isPending: false, error: null, data: sampleCourse};
        mocks.lessonQuery = {isPending: false, error: null, data: makeLesson(101, 'ARTICLE')};
        mocks.searchParams = new URLSearchParams('lesson=101');
        rerender(<TrainingCoursePlayer slug="drone-101" backHref="/customer/training" />);

        expect(screen.getByText('Drone Safety 101')).toBeTruthy();
        expect(screen.getByText('SOP Heading')).toBeTruthy();

        // Switch lesson tabs
        const tabs = screen.getAllByRole('tab');
        for (const tab of tabs) {
            fireEvent.click(tab);
        }

        // Mark complete
        const completeBtn = screen.getByRole('button', {name: /Đánh dấu hoàn thành/i});
        fireEvent.click(completeBtn);
        expect(mocks.progressMutate).toHaveBeenCalled();

        // Switch through DOCUMENT, SLIDES, VIDEO lessons
        for (const [id, type] of [[102, 'DOCUMENT'], [103, 'SLIDES'], [104, 'VIDEO']] as const) {
            mocks.searchParams = new URLSearchParams(`lesson=${id}`);
            mocks.lessonQuery = {isPending: false, error: null, data: makeLesson(id, type)};
            rerender(<TrainingCoursePlayer slug="drone-101" backHref="/customer/training" />);
        }
    });
});
