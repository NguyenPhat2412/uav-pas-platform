// @vitest-environment jsdom
import React from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {TrainingLessonDetail} from '@/types/training.types';

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode; scroll?: boolean; [k: string]: unknown}) => {
        const copy = {...rest};
        delete copy.scroll;
        return <a href={href} {...copy}>{children}</a>;
    },
}));

vi.mock('@/components/data/WorkspaceState', () => ({
    ErrorNotice: ({error}: {error: Error}) => <div data-testid="error-notice">{error.message}</div>,
}));

vi.mock('@/components/training/player/TrainingLessonViewers', () => ({
    STAGE_FRAME: 'stage-frame',
    LessonMediaEmpty: ({title, detail}: {title: string; detail: string}) => (
        <div data-testid="media-empty">{title}|{detail}</div>
    ),
    ExternalVideoLesson: ({url, title}: {url: string; title: string}) => (
        <div data-testid="ext-video">{url}|{title}</div>
    ),
    VideoFileLesson: ({url, positionSeconds, onSave}: {
        url: string;
        positionSeconds: number;
        onSave: (p: {completed: boolean; positionSeconds: number}) => void;
    }) => (
        <div data-testid="file-video" data-pos={positionSeconds}>
            <span>{url}</span>
            <button type="button" onClick={() => onSave({completed: false, positionSeconds: 42})}>save-video</button>
        </div>
    ),
    SlidesLesson: ({slides, onReachedEnd}: {slides: unknown[]; onReachedEnd: () => void}) => (
        <div data-testid="slides-lesson" data-count={slides.length}>
            <button type="button" onClick={onReachedEnd}>end-slides</button>
        </div>
    ),
    DocumentLesson: ({lessonId, onReachedEnd}: {lessonId: number; onReachedEnd: () => void}) => (
        <div data-testid="doc-lesson" data-id={lessonId}>
            <button type="button" onClick={onReachedEnd}>end-doc</button>
        </div>
    ),
    ArticleLesson: ({markdown}: {markdown?: string | null}) => <div data-testid="article-lesson">{markdown}</div>,
}));

import {
    isDarkStage,
    TrainingCompletionControl,
    TrainingPlayerNavButton,
    TrainingPlayerStage,
} from '@/components/training/player/TrainingPlayerStage';

function makeLesson(overrides: Partial<TrainingLessonDetail> = {}): TrainingLessonDetail {
    return {
        id: 10,
        courseId: 1,
        title: 'Lesson 1',
        type: 'ARTICLE',
        completed: false,
        positionSeconds: null,
        bodyMarkdown: '# Hello',
        video: null,
        slides: null,
        document: null,
        ...overrides,
    } as TrainingLessonDetail;
}

describe('TrainingPlayerStage branch coverage', () => {
    afterEach(() => cleanup());

    it('covers isDarkStage and all TrainingPlayerStage branches (null lessonId, error, loading dark/light, video empty/file/external, slides, document, article)', () => {
        expect(isDarkStage('VIDEO')).toBe(true);
        expect(isDarkStage('SLIDES')).toBe(true);
        expect(isDarkStage('ARTICLE')).toBe(false);
        expect(isDarkStage(undefined)).toBe(false);

        const onSave = vi.fn();

        // 1. lessonId === null with default & custom emptyHint
        const {rerender} = render(
            <TrainingPlayerStage lessonId={null} expectedType="VIDEO" lesson={undefined} error={null} onSave={onSave} />,
        );
        expect(screen.getByTestId('media-empty').textContent).toContain('Chưa có bài học');

        rerender(
            <TrainingPlayerStage lessonId={null} expectedType="ARTICLE" lesson={undefined} error={null} emptyHint="Custom hint" onSave={onSave} />,
        );
        expect(screen.getByTestId('media-empty').textContent).toContain('Custom hint');

        // 2. error state
        rerender(
            <TrainingPlayerStage lessonId={1} expectedType="VIDEO" lesson={undefined} error={new Error('Load fail')} onSave={onSave} />,
        );
        expect(screen.getByTestId('error-notice').textContent).toBe('Load fail');

        // 3. loading skeleton: dark (VIDEO) & light (ARTICLE)
        rerender(
            <TrainingPlayerStage lessonId={1} expectedType="VIDEO" lesson={undefined} error={null} onSave={onSave} />,
        );
        expect(screen.getByRole('status').className).toContain('bg-[#1c1d1f]');

        rerender(
            <TrainingPlayerStage lessonId={1} expectedType="ARTICLE" lesson={undefined} error={null} onSave={onSave} />,
        );
        expect(screen.getByRole('status').className).toContain('bg-slate-100');

        // 4. VIDEO without video object -> empty
        rerender(
            <TrainingPlayerStage lessonId={10} expectedType="VIDEO" lesson={makeLesson({type: 'VIDEO', video: null})} error={null} onSave={onSave} />,
        );
        expect(screen.getByTestId('media-empty').textContent).toContain('Bài học này chưa có video.');

        // 5. VIDEO kind=FILE without url -> storage hint
        rerender(
            <TrainingPlayerStage
                lessonId={10}
                expectedType="VIDEO"
                lesson={makeLesson({type: 'VIDEO', video: {kind: 'FILE', url: null, contentType: 'video/mp4'} as never})}
                error={null}
                onSave={onSave}
            />,
        );
        expect(screen.getByTestId('media-empty').textContent).toContain('Kho lưu trữ tệp');

        // 6. VIDEO kind=EXTERNAL
        rerender(
            <TrainingPlayerStage
                lessonId={10}
                expectedType="VIDEO"
                lesson={makeLesson({type: 'VIDEO', video: {kind: 'EXTERNAL', url: 'https://youtu.be/abc'} as never})}
                error={null}
                onSave={onSave}
            />,
        );
        expect(screen.getByTestId('ext-video').textContent).toContain('https://youtu.be/abc');

        // 7. VIDEO kind=FILE with url & null positionSeconds -> calls onSave
        rerender(
            <TrainingPlayerStage
                lessonId={10}
                expectedType="VIDEO"
                lesson={makeLesson({type: 'VIDEO', positionSeconds: null, video: {kind: 'FILE', url: 'https://cdn/v.mp4', contentType: 'video/mp4'} as never})}
                error={null}
                onSave={onSave}
            />,
        );
        expect(screen.getByTestId('file-video').getAttribute('data-pos')).toBe('0');
        fireEvent.click(screen.getByText('save-video'));
        expect(onSave).toHaveBeenCalledWith(10, {completed: false, positionSeconds: 42}, false);

        // 8. SLIDES (null slides fallback to []) -> onReachedEnd
        rerender(
            <TrainingPlayerStage
                lessonId={10}
                expectedType="SLIDES"
                lesson={makeLesson({type: 'SLIDES', slides: null})}
                error={null}
                onSave={onSave}
            />,
        );
        expect(screen.getByTestId('slides-lesson').getAttribute('data-count')).toBe('0');
        fireEvent.click(screen.getByText('end-slides'));
        expect(onSave).toHaveBeenCalledWith(10, {completed: true, positionSeconds: 0}, false);

        // 9. DOCUMENT -> onReachedEnd
        rerender(
            <TrainingPlayerStage
                lessonId={10}
                expectedType="DOCUMENT"
                lesson={makeLesson({type: 'DOCUMENT', document: {kind: 'FILE', url: 'https://cdn/a.pdf'} as never})}
                error={null}
                onSave={onSave}
            />,
        );
        fireEvent.click(screen.getByText('end-doc'));
        expect(onSave).toHaveBeenCalledWith(10, {completed: true, positionSeconds: 0}, false);

        // 10. ARTICLE
        rerender(
            <TrainingPlayerStage
                lessonId={10}
                expectedType="ARTICLE"
                lesson={makeLesson({type: 'ARTICLE', bodyMarkdown: '## Body'})}
                error={null}
                onSave={onSave}
            />,
        );
        expect(screen.getByTestId('article-lesson').textContent).toBe('## Body');
    });

    it('covers TrainingCompletionControl and TrainingPlayerNavButton across all states', () => {
        const onComplete = vi.fn();

        // Completed badge
        const {rerender} = render(
            <TrainingCompletionControl lesson={makeLesson({completed: true})} saving={false} onComplete={onComplete} />,
        );
        expect(screen.getByLabelText('Đã hoàn thành')).toBeTruthy();

        // Non-manual SLIDES
        rerender(
            <TrainingCompletionControl lesson={makeLesson({type: 'SLIDES', completed: false})} saving={false} onComplete={onComplete} />,
        );
        expect(screen.getByText('Hoàn thành khi xem đến slide cuối')).toBeTruthy();

        // Non-manual FILE VIDEO
        rerender(
            <TrainingCompletionControl
                lesson={makeLesson({type: 'VIDEO', completed: false, video: {kind: 'FILE', url: 'x'} as never})}
                saving={false}
                onComplete={onComplete}
            />,
        );
        expect(screen.getByText('Hoàn thành khi xem 90% video')).toBeTruthy();

        // Manual EXTERNAL VIDEO, DOCUMENT, ARTICLE
        rerender(
            <TrainingCompletionControl
                lesson={makeLesson({type: 'VIDEO', completed: false, video: {kind: 'EXTERNAL', url: 'x'} as never})}
                saving={false}
                onComplete={onComplete}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: 'Đánh dấu đã xem'}));
        expect(onComplete).toHaveBeenCalledTimes(1);

        rerender(
            <TrainingCompletionControl lesson={makeLesson({type: 'DOCUMENT', completed: false})} saving={false} onComplete={onComplete} />,
        );
        expect(screen.getByRole('button', {name: 'Đánh dấu đã đọc'})).toBeTruthy();

        // Unknown type fallback label
        rerender(
            <TrainingCompletionControl lesson={makeLesson({type: 'ARTICLE', completed: false})} saving={false} onComplete={onComplete} />,
        );
        expect(screen.getByRole('button', {name: 'Đánh dấu hoàn thành'})).toBeTruthy();

        // Nav buttons: prev/next enabled & disabled
        render(
            <div>
                <TrainingPlayerNavButton href={null} direction="prev" />
                <TrainingPlayerNavButton href="/next" direction="next" />
                <TrainingPlayerNavButton href="/prev" direction="prev" />
                <TrainingPlayerNavButton href={null} direction="next" />
            </div>,
        );
        expect(screen.getAllByLabelText('Bài trước').length).toBe(2);
        expect(screen.getAllByLabelText('Bài tiếp').length).toBe(2);
    });
});
