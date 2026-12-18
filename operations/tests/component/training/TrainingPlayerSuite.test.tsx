// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';
import {MarkdownSopRenderer} from '@/components/training/player/MarkdownSopRenderer';
import {
    isEditableTarget,
    loadPdfjs,
    readStoredPage,
    resolvePdfDocumentUrl,
    storePage,
} from '@/components/training/player/training-pdf-helpers';
import {PdfPageViewer} from '@/components/training/player/TrainingPdfViewer';
import {SlidesLesson} from '@/components/training/player/TrainingSlidesViewer';
import {
    ExternalVideoLesson,
    LessonMediaEmpty,
    VideoFileLesson,
} from '@/components/training/player/TrainingVideoAndStage';
import {
    ArticleLesson,
    DocumentEmbedLesson,
    DocumentLesson,
    LessonResourceList,
} from '@/components/training/player/TrainingLessonViewers';
import {TrainingCoursePlayer} from '@/components/training/player/TrainingCoursePlayer';
import {
    useTrainingCourse,
    useTrainingCourseChecklist,
    useTrainingLesson,
    useTrainingLessonProgress,
} from '@/hooks/useTraining';

const replaceMock = vi.fn();
let currentSearch = '';

vi.mock('next/navigation', () => ({
    useRouter: () => ({replace: replaceMock}),
    usePathname: () => '/operations/training/flight-sop',
    useSearchParams: () => new URLSearchParams(currentSearch),
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: { href: string; children: ReactNode; scroll?: boolean } & Record<string, unknown>) => {
        const safe = {...rest};
        delete safe.scroll;
        return <a href={href} {...safe}>{children}</a>;
    },
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k}),
}));

vi.mock('@/hooks/useTraining', () => ({
    useTrainingCourse: vi.fn(),
    useTrainingLesson: vi.fn(),
    useTrainingLessonProgress: vi.fn(),
    useTrainingCourseChecklist: vi.fn(),
}));

const getDocumentMock = vi.fn();
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({
    GlobalWorkerOptions: {workerSrc: ''},
    getDocument: (...args: unknown[]) => getDocumentMock(...args),
}));

function makeFakePdfDoc(numPages = 4, failRender = false) {
    return {
        numPages,
        getPage: vi.fn(async (pageNum: number) => ({
            pageNumber: pageNum,
            getViewport: ({scale}: { scale: number }) => ({width: 600 * scale, height: 800 * scale}),
            render: () => ({
                promise: failRender ? Promise.reject(new Error('Render error')) : Promise.resolve(),
                cancel: vi.fn(),
            }),
        })),
    };
}

class MockResizeObserver {
    cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) {
        this.cb = cb;
    }
    observe(target: Element) {
        this.cb([{contentRect: {width: 900, height: 700}, target} as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
    unobserve() {}
    disconnect() {}
}

class MockIntersectionObserver {
    cb: IntersectionObserverCallback;
    constructor(cb: IntersectionObserverCallback) {
        this.cb = cb;
    }
    observe(target: Element) {
        this.cb([{isIntersecting: true, target} as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    unobserve() {}
    disconnect() {}
}

const sampleCourse = {
    id: 10,
    slug: 'flight-sop',
    title: 'SOP Bay UAV An Toàn',
    summary: 'Khóa học chuẩn hóa vận hành bay.',
    targetPortal: 'OPERATIONS' as const,
    category: 'FLIGHT_OPS',
    level: 'BEGINNER' as const,
    isMandatory: true,
    lessonCount: 4,
    estimatedMinutes: 40,
    documentCount: 2,
    checklistSteps: ['Kiểm tra pin UAV', 'Kiểm tra gió bề mặt'],
    checkedSteps: [0],
    sections: [
        {
            title: 'Cơ bản',
            lessons: [
                {id: 101, title: 'Video giới thiệu', type: 'VIDEO' as const, durationMinutes: 10, completed: true, resourceCount: 2},
                {id: 102, title: 'Slide an toàn', type: 'SLIDES' as const, durationMinutes: 10, completed: false, resourceCount: 0},
                {id: 103, title: 'Tài liệu SOP', type: 'DOCUMENT' as const, durationMinutes: 10, completed: false, resourceCount: 1},
                {id: 104, title: 'Bài đọc quy chuẩn', type: 'ARTICLE' as const, durationMinutes: 10, completed: false, resourceCount: 0},
            ],
        },
    ],
};

describe('TrainingPlayerSuite', () => {
    beforeEach(() => {
        localStorage.clear();
        currentSearch = '';
        replaceMock.mockReset();
        getDocumentMock.mockReset();
        vi.stubGlobal('ResizeObserver', MockResizeObserver);
        vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
        HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({drawImage: vi.fn()}) as never;
        HTMLElement.prototype.scrollTo = vi.fn();
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    it('renders MarkdownSopRenderer with headings, paragraphs, inline bold/code, ul, ol, and tables', () => {
        const md = [
            '## Quy trình bay',
            'Kiểm tra **pin** và `telemetry` trước khi cất cánh.',
            '### Danh sách kiểm tra',
            '- Kiểm tra **cánh quạt**',
            '* Kiểm tra `GPS`',
            '1. Bật bộ điều khiển',
            '2. Cất cánh thử nghiệm',
            '| Thông số | Giá trị |',
            '| --- | --- |',
            '| Gió tối đa | `10 m/s` |',
        ].join('\n');
        render(<MarkdownSopRenderer markdown={md}/>);
        expect(screen.getByText('Quy trình bay')).toBeTruthy();
        expect(screen.getByText('pin').tagName).toBe('STRONG');
        expect(screen.getByText('telemetry').tagName).toBe('CODE');
        expect(screen.getByText('Bật bộ điều khiển')).toBeTruthy();
        expect(screen.getByText('Thông số')).toBeTruthy();
        expect(screen.getByText('10 m/s')).toBeTruthy();
    });

    it('covers training-pdf-helpers URL resolution, storage, loadPdfjs, and editable targets', async () => {
        expect(resolvePdfDocumentUrl('https://acc.r2.cloudflarestorage.com/doc.pdf')).toContain('/api/training-pdf-proxy?url=');
        expect(resolvePdfDocumentUrl('http://127.0.0.1:8080/api/v1/training/assets/1/download')).toContain('/api/training-pdf-proxy?url=');
        expect(resolvePdfDocumentUrl('https://cdn.example.com/doc.pdf')).toBe('https://cdn.example.com/doc.pdf');

        storePage('lesson-1', 3);
        expect(readStoredPage('lesson-1', 5)).toBe(3);
        expect(readStoredPage('missing', 5)).toBeNull();

        const input = document.createElement('input');
        const div = document.createElement('div');
        expect(isEditableTarget(input)).toBe(true);
        expect(isEditableTarget(div)).toBe(false);
        expect(isEditableTarget(null)).toBe(false);

        const pdfjs = await loadPdfjs();
        expect(pdfjs.getDocument).toBeTypeOf('function');
    });

    it('renders PdfPageViewer with 2-page spread, toolbar controls, keyboard nav, thumbnails, and fullscreen', async () => {
        const fakeDoc = makeFakePdfDoc(4);
        getDocumentMock.mockReturnValue({promise: Promise.resolve(fakeDoc), destroy: vi.fn().mockResolvedValue(undefined)});
        const onReachedEnd = vi.fn();

        render(
            <PdfPageViewer
                url="https://acc.r2.cloudflarestorage.com/manual.pdf"
                title="Sổ tay bay"
                storageKey="103"
                completed={false}
                onReachedEnd={onReachedEnd}
                fallback={<div data-testid="pdf-fallback">Fallback</div>}
            />,
        );

        await waitFor(() => expect(fakeDoc.getPage).toHaveBeenCalledWith(1));

        // Toolbar interactions: toggle thumbnails, select page 4 via thumbnail -> triggers onReachedEnd
        fireEvent.click(screen.getByRole('button', {name: /Mục lục trang/i}));
        const thumb4 = await screen.findByRole('button', {name: 'Trang 4'});
        fireEvent.click(thumb4);
        await waitFor(() => expect(onReachedEnd).toHaveBeenCalledTimes(1));

        // Page input draft change, Enter, Escape, blur
        const pageInput = screen.getByLabelText('Số trang');
        fireEvent.focus(pageInput);
        fireEvent.change(pageInput, {target: {value: '2'}});
        fireEvent.keyDown(pageInput, {key: 'Enter'});
        fireEvent.change(pageInput, {target: {value: '1'}});
        fireEvent.keyDown(pageInput, {key: 'Escape'});
        fireEvent.blur(pageInput);

        // Zoom in, zoom out, fit page
        fireEvent.click(screen.getByLabelText('Phóng to'));
        fireEvent.click(screen.getByLabelText('Thu nhỏ'));
        fireEvent.click(screen.getByLabelText('Phóng to'));
        fireEvent.click(screen.getByLabelText('Vừa trang'));

        // Toggle 1-page / 2-page book mode
        fireEvent.click(screen.getByRole('button', {name: /Sách 2 trang/i}));
        fireEvent.click(screen.getByRole('button', {name: /1 trang/i}));

        // Keyboard shortcuts on viewer region
        const region = screen.getByRole('region');
        fireEvent.keyDown(region, {key: 'ArrowRight'});
        fireEvent.keyDown(region, {key: 'ArrowLeft'});
        fireEvent.keyDown(region, {key: 'End'});
        fireEvent.keyDown(region, {key: 'Home'});
        fireEvent.keyDown(region, {key: '+'});
        fireEvent.keyDown(region, {key: '-'});

        // Side flip buttons & fullscreen toggle
        fireEvent.click(screen.getByLabelText('Lật trang sau'));
        fireEvent.click(screen.getByLabelText('Lật trang trước'));
        fireEvent.click(screen.getByLabelText('Toàn màn hình'));
    });

    it('falls back when PdfPageViewer fails to load and shows error alert when page render fails', async () => {
        getDocumentMock.mockReturnValue({promise: Promise.reject(new Error('403')), destroy: vi.fn().mockResolvedValue(undefined)});
        const {unmount} = render(
            <PdfPageViewer
                url="https://acc.r2.cloudflarestorage.com/bad.pdf"
                title="Bad"
                storageKey="bad"
                completed={false}
                fallback={<div data-testid="pdf-fallback">Fallback PDF</div>}
            />,
        );
        expect(await screen.findByTestId('pdf-fallback')).toBeTruthy();
        unmount();

        const badRenderDoc = makeFakePdfDoc(2, true);
        getDocumentMock.mockReturnValue({promise: Promise.resolve(badRenderDoc), destroy: vi.fn().mockResolvedValue(undefined)});
        render(
            <PdfPageViewer
                url="https://cdn.example.com/corrupt.pdf"
                title="Corrupt"
                storageKey="corrupt"
                completed={false}
                fallback={<div>Fallback</div>}
            />,
        );
        expect(await screen.findByRole('alert')).toBeTruthy();
    });

    it('renders SlidesLesson (empty, populated, navigation, keyboard, fullscreen, onReachedEnd)', () => {
        const onReachedEnd = vi.fn();
        const {rerender} = render(<SlidesLesson slides={[]} title="Empty" completed={false} onReachedEnd={onReachedEnd}/>);
        expect(screen.getByText('Bài này chưa có slide')).toBeTruthy();

        rerender(
            <SlidesLesson
                slides={[
                    {url: 'https://cdn.example.com/s1.png', caption: 'Slide 1'} as never,
                    {url: '', caption: 'Slide 2'} as never,
                ]}
                title="Safety Slides"
                completed={false}
                onReachedEnd={onReachedEnd}
            />,
        );
        expect(screen.getByAltText('Slide 1')).toBeTruthy();
        fireEvent.click(screen.getByLabelText('Slide tiếp'));
        expect(onReachedEnd).toHaveBeenCalledTimes(1);
        expect(screen.getByText(/Ảnh chưa xem được/)).toBeTruthy();

        fireEvent.keyDown(window, {key: 'ArrowLeft'});
        fireEvent.keyDown(window, {key: 'ArrowRight'});
        fireEvent.click(screen.getByLabelText('Slide 1'));
        fireEvent.click(screen.getByLabelText('Toàn màn hình'));
    });

    it('renders VideoFileLesson, ExternalVideoLesson, ArticleLesson, DocumentLesson, DocumentEmbedLesson, LessonResourceList', () => {
        const onSave = vi.fn();
        const {container, unmount} = render(
            <VideoFileLesson url="https://cdn.example.com/v.mp4" contentType="video/mp4" completed={false} positionSeconds={20} onSave={onSave}/>,
        );
        const video = container.querySelector('video')!;
        Object.defineProperty(video, 'duration', {configurable: true, value: 100});
        Object.defineProperty(video, 'currentTime', {configurable: true, writable: true, value: 95});
        Object.defineProperty(video, 'paused', {configurable: true, value: false});
        Object.defineProperty(video, 'ended', {configurable: true, value: false});

        fireEvent.loadedMetadata(video);
        video.currentTime = 95;
        fireEvent.timeUpdate(video);
        expect(onSave).toHaveBeenCalledWith(expect.objectContaining({completed: true}));
        fireEvent.pause(video);
        fireEvent.ended(video);
        fireEvent.error(video);
        expect(screen.getByText('Không phát được video')).toBeTruthy();
        unmount();

        render(
            <div>
                <ExternalVideoLesson url="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="YT"/>
                <ExternalVideoLesson url="https://evil.com/x" title="Bad YT"/>
                <ArticleLesson markdown=""/>
                <ArticleLesson markdown="## Nội dung bài đọc"/>
                <DocumentLesson document={null} title="NoDoc" lessonId={1} completed={false} onReachedEnd={vi.fn()}/>
                <DocumentLesson
                    document={{kind: 'EMBED', url: 'https://docs.google.com/document/d/12345678901234567890/preview'} as never}
                    title="GDoc"
                    lessonId={2}
                    completed={false}
                    onReachedEnd={vi.fn()}
                />
                <DocumentEmbedLesson url="https://bad.example.com/doc" title="BadDoc"/>
                <LessonMediaEmpty title="Empty light" detail="Detail" tone="light"/>
                <LessonResourceList
                    resources={[
                        {title: 'Checklist.pdf', contentType: 'application/pdf', size: 2048, url: 'https://cdn.example.com/c.pdf'} as never,
                        {title: 'Photo.png', contentType: 'image/png', size: 0, url: null} as never,
                    ]}
                />
            </div>,
        );
        expect(screen.getByTitle('YT')).toBeTruthy();
        expect(screen.getByText('Liên kết video không hợp lệ')).toBeTruthy();
        expect(screen.getByText('Bài đọc chưa có nội dung')).toBeTruthy();
        expect(screen.getByText('Nội dung bài đọc')).toBeTruthy();
        expect(screen.getByText('Tài liệu chưa sẵn sàng')).toBeTruthy();
        expect(screen.getByTitle('GDoc')).toBeTruthy();
        expect(screen.getByText('Liên kết tài liệu không hợp lệ')).toBeTruthy();
        expect(screen.getByText('Checklist.pdf')).toBeTruthy();
        expect(screen.getByText('Photo.png')).toBeTruthy();
    });

    it('renders TrainingCoursePlayer across loading, 404, error, populated, tabs, checklist, and sidebar resources', async () => {
        const mutateProgress = vi.fn();
        const resetProgress = vi.fn();
        const mutateChecklist = vi.fn();

        vi.mocked(useTrainingLessonProgress).mockReturnValue({
            mutate: mutateProgress,
            reset: resetProgress,
            isPending: false,
            error: null,
        } as never);
        vi.mocked(useTrainingCourseChecklist).mockReturnValue({
            mutate: mutateChecklist,
            isPending: false,
            error: null,
        } as never);

        // 1. Loading state
        vi.mocked(useTrainingCourse).mockReturnValue({data: undefined, error: null} as never);
        vi.mocked(useTrainingLesson).mockReturnValue({data: undefined, error: null, isPending: true} as never);
        const {rerender} = render(<TrainingCoursePlayer slug="flight-sop" backHref="/operations/training"/>);
        expect(screen.getByRole('status', {name: 'Đang tải khóa học'})).toBeTruthy();

        // 2. 404 state
        vi.mocked(useTrainingCourse).mockReturnValue({data: undefined, error: new ApiError(404, 'NOT_FOUND', 'Missing')} as never);
        rerender(<TrainingCoursePlayer slug="flight-sop" backHref="/operations/training"/>);
        expect(screen.getByText('Không tìm thấy khóa học')).toBeTruthy();

        // 3. Generic error state
        vi.mocked(useTrainingCourse).mockReturnValue({data: undefined, error: new Error('Server 500')} as never);
        rerender(<TrainingCoursePlayer slug="flight-sop" backHref="/operations/training"/>);
        expect(screen.getByText('Server 500')).toBeTruthy();

        // 4. Populated course with ARTICLE lesson + resources + checklist
        currentSearch = 'lesson=104';
        vi.mocked(useTrainingCourse).mockReturnValue({data: sampleCourse, error: null} as never);
        vi.mocked(useTrainingLesson).mockReturnValue({
            data: {
                id: 104,
                title: 'Bài đọc quy chuẩn',
                type: 'ARTICLE',
                completed: false,
                positionSeconds: 0,
                bodyMarkdown: '## Quy chuẩn bay\nNội dung chi tiết.',
                resources: [{title: 'Guide.pdf', contentType: 'application/pdf', size: 1024, url: 'https://cdn.example.com/g.pdf'}],
            },
            error: null,
            isPending: false,
        } as never);

        rerender(<TrainingCoursePlayer slug="flight-sop" backHref="/operations/training"/>);
        expect(screen.getByText('SOP Bay UAV An Toàn')).toBeTruthy();
        expect(screen.getByText('Quy chuẩn bay')).toBeTruthy();

        // Manual completion button
        fireEvent.click(screen.getByRole('button', {name: /Đánh dấu hoàn thành/i}));
        expect(mutateProgress).toHaveBeenCalled();

        // Switch tabs: Tài liệu & Checklist
        fireEvent.click(screen.getByRole('tab', {name: /Tài liệu/i}));
        expect(screen.getByText('Guide.pdf')).toBeTruthy();

        fireEvent.click(screen.getByRole('tab', {name: /Checklist/i}));
        const checkboxes = screen.getAllByRole('checkbox');
        fireEvent.click(checkboxes[1]);
        expect(mutateChecklist).toHaveBeenCalledWith({checkedSteps: [0, 1], markCompleted: false});

        // Open lesson resources dropdown in sidebar & close via Escape
        const resBtns = screen.getAllByRole('button', {name: /Tài liệu \(/i});
        fireEvent.click(resBtns[0]);
        act(() => {
            fireEvent.keyDown(document, {key: 'Escape'});
        });

        // Collapse section & hide/show curriculum sidebar
        fireEvent.click(screen.getByRole('button', {name: /Phần 1: Cơ bản/i}));
        fireEvent.click(screen.getByRole('button', {name: /Ẩn nội dung khóa học/i}));
        expect(screen.queryByRole('complementary')).toBeNull();
        fireEvent.click(screen.getByRole('button', {name: /Nội dung khóa học/i}));
        expect(screen.getByRole('complementary')).toBeTruthy();
    });
});
