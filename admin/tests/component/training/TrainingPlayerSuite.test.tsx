// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {PdfPageViewer} from '@/components/training/player/TrainingPdfViewer';
import {isEditableTarget, readStoredPage, resolvePdfDocumentUrl, storePage} from '@/components/training/player/training-pdf-helpers';
import {MarkdownSopRenderer} from '@/components/training/player/MarkdownSopRenderer';
import {SlidesLesson} from '@/components/training/player/TrainingSlidesViewer';
import {ExternalVideoLesson, VideoFileLesson} from '@/components/training/player/TrainingVideoAndStage';
import {ArticleLesson, DocumentEmbedLesson, DocumentLesson, LessonResourceList} from '@/components/training/player/TrainingLessonViewers';
import {TrainingCoursePlayer} from '@/components/training/player/TrainingCoursePlayer';

const routerMocks = vi.hoisted(() => ({replace: vi.fn(), pathname: '/admin/training/learn', search: 'lesson=10'}));
const pdfState = vi.hoisted(() => ({shouldFail: false, numPages: 4}));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({replace: routerMocks.replace, push: vi.fn()}),
    usePathname: () => routerMocks.pathname,
    useSearchParams: () => new URLSearchParams(routerMocks.search),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 1, role: 'ROLE_ADMIN'}, isAuthenticated: true, permissionsReady: true, can: () => true}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({locale: 'vi', t: (k: string) => k}),
}));
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({
    GlobalWorkerOptions: {workerSrc: ''},
    getDocument: vi.fn(() => {
        if (pdfState.shouldFail) {
            return {
                promise: Promise.reject(new Error('CORS failed')),
                destroy: vi.fn(async () => {}),
            };
        }
        return {
            promise: Promise.resolve({
                numPages: pdfState.numPages,
                getPage: vi.fn(async (n: number) => ({
                    pageNumber: n,
                    getViewport: ({scale}: {scale: number}) => ({width: 600 * scale, height: 800 * scale}),
                    render: () => ({promise: Promise.resolve(), cancel: vi.fn()}),
                })),
            }),
            destroy: vi.fn(async () => {}),
        };
    }),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('Training Player Components Suite', () => {
    let qc: QueryClient;
    const renderQ = (ui: ReactNode) => render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
        localStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-tr';
        pdfState.shouldFail = false;
        pdfState.numPages = 4;
        routerMocks.replace.mockReset();
        routerMocks.search = 'lesson=10';

        // Mock canvas 2d context & ResizeObserver & IntersectionObserver
        HTMLCanvasElement.prototype.getContext = vi.fn(() => ({drawImage: vi.fn()})) as unknown as typeof HTMLCanvasElement.prototype.getContext;
        Element.prototype.scrollTo = vi.fn();

        class ResizeObserverMock {
            private cb: ResizeObserverCallback;
            constructor(cb: ResizeObserverCallback) {
                this.cb = cb;
            }
            observe(target: Element) {
                this.cb([{target, contentRect: {width: 960, height: 720} as DOMRectReadOnly} as ResizeObserverEntry], this as unknown as ResizeObserver);
            }
            unobserve() {}
            disconnect() {}
        }
        class IntersectionObserverMock {
            private cb: IntersectionObserverCallback;
            constructor(cb: IntersectionObserverCallback) {
                this.cb = cb;
            }
            observe(target: Element) {
                this.cb([{target, isIntersecting: true} as IntersectionObserverEntry], this as unknown as IntersectionObserver);
            }
            unobserve() {}
            disconnect() {}
        }
        vi.stubGlobal('ResizeObserver', ResizeObserverMock);
        vi.stubGlobal('IntersectionObserver', IntersectionObserverMock);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('training-pdf-helpers & PdfPageViewer render book spread, navigate pages, zoom, thumbnails, keyboard, and fallback', async () => {
        expect(resolvePdfDocumentUrl('https://bucket.r2.cloudflarestorage.com/doc.pdf')).toContain('/api/training-pdf-proxy?url=');
        expect(resolvePdfDocumentUrl('http://localhost:8080/api/v1/training/assets/1')).toContain('/api/training-pdf-proxy?url=');
        expect(resolvePdfDocumentUrl('https://example.com/file.pdf')).toBe('https://example.com/file.pdf');
        storePage('lesson-1', 2);
        expect(readStoredPage('lesson-1', 4)).toBe(2);
        const inp = document.createElement('input');
        expect(isEditableTarget(inp)).toBe(true);
        expect(isEditableTarget(document.createElement('div'))).toBe(false);

        const onReachedEnd = vi.fn();
        render(
            <PdfPageViewer
                url="https://example.com/sop.pdf"
                title="SOP Manual"
                storageKey="lesson-pdf"
                completed={false}
                onReachedEnd={onReachedEnd}
                fallback={<div>Fallback PDF</div>}
            />,
        );

        await waitFor(() => expect(screen.getByText(/\/ 4/)).toBeTruthy());

        // Next/prev spread, keyboard navigation, zoom in/out/reset, single-page mode, thumbnails
        const region = screen.getByRole('region', {name: /SOP Manual/});
        fireEvent.keyDown(region, {key: 'ArrowRight'});
        fireEvent.keyDown(region, {key: 'ArrowLeft'});
        fireEvent.keyDown(region, {key: 'End'});
        fireEvent.keyDown(region, {key: 'Home'});
        fireEvent.keyDown(region, {key: '+'});
        fireEvent.keyDown(region, {key: '-'});

        fireEvent.click(screen.getByRole('button', {name: 'Phóng to'}));
        fireEvent.click(screen.getByRole('button', {name: 'Vừa trang'}));
        fireEvent.click(screen.getByRole('button', {name: /Sách 2 trang/}));
        fireEvent.click(screen.getByRole('button', {name: /Mục lục trang/}));

        await waitFor(() => expect(screen.getByRole('button', {name: 'Trang 3'})).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: 'Trang 4'}));
        expect(onReachedEnd).toHaveBeenCalled();

        // Page input jump
        const pageInput = screen.getByLabelText('Số trang');
        fireEvent.change(pageInput, {target: {value: '2'}});
        fireEvent.keyDown(pageInput, {key: 'Enter'});
        fireEvent.blur(pageInput);

        // Fullscreen toggle
        fireEvent.click(screen.getByRole('button', {name: 'Toàn màn hình'}));

        // Failure fallback
        cleanup();
        pdfState.shouldFail = true;
        render(
            <PdfPageViewer
                url="https://example.com/bad.pdf"
                title="Broken PDF"
                storageKey="bad-pdf"
                completed={false}
                fallback={<div>Fallback PDF</div>}
            />,
        );
        await waitFor(() => expect(screen.getByText('Fallback PDF')).toBeTruthy());
    });

    it('MarkdownSopRenderer renders headings, paragraphs, bold, code, lists, and tables', () => {
        const md = [
            '## Pre-flight Checklist',
            'Inspect **battery** with `CHK-01` tool.',
            '- Check propellers',
            '- Verify `GPS` lock',
            '1. Power on RC',
            '2. Power on **UAV**',
            '| Item | Limit |',
            '| --- | --- |',
            '| Wind | **10 m/s** |',
        ].join('\n');

        render(<MarkdownSopRenderer markdown={md} />);
        expect(screen.getByText('Pre-flight Checklist')).toBeTruthy();
        expect(screen.getByText('CHK-01')).toBeTruthy();
        expect(screen.getByText('Check propellers')).toBeTruthy();
        expect(screen.getByText('Power on RC')).toBeTruthy();
        expect(screen.getByText('10 m/s')).toBeTruthy();
    });

    it('SlidesLesson, VideoFileLesson, ExternalVideoLesson, ArticleLesson, DocumentLesson, LessonResourceList', async () => {
        const onEnd = vi.fn();
        const onSave = vi.fn();
        render(
            <div>
                <SlidesLesson
                    title="Safety Deck"
                    completed={false}
                    onReachedEnd={onEnd}
                    slides={[
                        {url: 'https://cdn.example/s1.png', caption: 'Intro'},
                        {url: '', caption: 'Missing image'},
                    ]}
                />
                <SlidesLesson title="Empty Deck" completed={false} onReachedEnd={vi.fn()} slides={[]} />
                <VideoFileLesson url="https://cdn.example/v.mp4" contentType="video/mp4" completed={false} positionSeconds={10} onSave={onSave} />
                <ExternalVideoLesson url="https://www.youtube.com/embed/abc123" title="YT" />
                <ExternalVideoLesson url="https://evil.example/x" title="Bad" />
                <ArticleLesson markdown="" />
                <ArticleLesson markdown="## Hello" />
                <DocumentLesson document={null} title="No Doc" lessonId={1} completed={false} onReachedEnd={vi.fn()} />
                <DocumentEmbedLesson url="https://docs.google.com/presentation/d/1/preview" title="Google Deck" />
                <DocumentEmbedLesson url="https://evil.example/doc" title="Bad Doc" />
                <LessonResourceList
                    resources={[
                        {title: 'Manual.pdf', contentType: 'application/pdf', size: 2048, url: 'https://cdn.example/m.pdf'},
                        {title: 'Offline.xlsx', contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: 512, url: ''},
                    ]}
                />
            </div>,
        );

        // Navigate slides to last -> triggers onReachedEnd
        fireEvent.click(screen.getByRole('button', {name: 'Slide tiếp'}));
        expect(onEnd).toHaveBeenCalledTimes(1);
        fireEvent.keyDown(window, {key: 'ArrowLeft'});
        fireEvent.keyDown(window, {key: 'ArrowRight'});
        fireEvent.click(screen.getByRole('button', {name: 'Toàn màn hình'}));

        // Video events: loadedmetadata, timeupdate (95% watched), pause, ended, error
        const video = document.querySelector('video')!;
        Object.defineProperty(video, 'duration', {value: 100, configurable: true});
        Object.defineProperty(video, 'currentTime', {value: 95, writable: true, configurable: true});
        fireEvent.loadedMetadata(video);
        fireEvent.timeUpdate(video);
        fireEvent.pause(video);
        fireEvent.ended(video);
        expect(onSave).toHaveBeenCalled();
        fireEvent.error(video);
        expect(screen.getByText('Không phát được video')).toBeTruthy();
    });

    it('TrainingCoursePlayer loads course & lessons, switches tabs, toggles checklist & curriculum sidebar, and marks complete', async () => {
        const courseData = {
            id: 5,
            slug: 'uav-safety',
            title: 'UAV Safety 101',
            summary: 'Core safety SOP',
            targetPortal: 'OPERATIONS',
            category: 'SAFETY',
            level: 'BEGINNER',
            isMandatory: true,
            estimatedMinutes: 30,
            lessonCount: 2,
            documentCount: 1,
            checklistSteps: ['Check battery', 'Calibrate IMU'],
            checkedSteps: [0],
            sections: [
                {
                    title: 'Foundations',
                    lessons: [
                        {id: 10, title: 'Article One', type: 'ARTICLE', durationMinutes: 10, completed: false, resourceCount: 1},
                        {id: 11, title: 'Video Two', type: 'VIDEO', durationMinutes: 20, completed: true, resourceCount: 0},
                    ],
                },
            ],
        };
        const lesson10 = {
            id: 10,
            title: 'Article One',
            type: 'ARTICLE',
            durationMinutes: 10,
            completed: false,
            positionSeconds: 0,
            bodyMarkdown: '## Lesson 10 Body\nRead carefully.',
            resources: [{title: 'Checklist.pdf', contentType: 'application/pdf', size: 1024, url: 'https://cdn.example/c.pdf'}],
        };

        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            if (path.includes('/progress') || path.includes('/checklist')) {
                return json({ok: true});
            }
            if (path.includes('/lessons/10')) return json(lesson10);
            if (path.includes('/courses/uav-safety')) return json(courseData);
            void init;
            return json({});
        }));

        renderQ(<TrainingCoursePlayer slug="uav-safety" backHref="/admin/training" />);

        await waitFor(() => expect(screen.getByText('Lesson 10 Body')).toBeTruthy());
        expect(screen.getByText('1/2 bài')).toBeTruthy();

        // Mark article complete
        fireEvent.click(screen.getByRole('button', {name: /Đánh dấu hoàn thành/}));

        // Switch to Resources tab & Checklist tab
        fireEvent.click(screen.getByRole('tab', {name: /Tài liệu/}));
        await waitFor(() => expect(screen.getByText('Checklist.pdf')).toBeTruthy());

        fireEvent.click(screen.getByRole('tab', {name: /Checklist/}));
        const checkboxes = screen.getAllByRole('checkbox');
        fireEvent.click(checkboxes[1]);

        // Open resources dropdown in curriculum sidebar
        fireEvent.click(screen.getByRole('button', {name: /Tài liệu \(1\)/}));
        fireEvent.keyDown(document, {key: 'Escape'});

        // Toggle section accordion & close/reopen curriculum sidebar
        fireEvent.click(screen.getByRole('button', {name: /Phần 1: Foundations/}));
        fireEvent.click(screen.getByRole('button', {name: 'Ẩn nội dung khóa học'}));
        fireEvent.click(screen.getByRole('button', {name: /Nội dung khóa học/}));

        // 404 course state
        cleanup();
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Not found'}, 404)));
        act(() => {
            renderQ(<TrainingCoursePlayer slug="missing-course" backHref="/admin/training" />);
        });
        await waitFor(() => expect(screen.getByText('Không tìm thấy khóa học')).toBeTruthy());
    });
});
