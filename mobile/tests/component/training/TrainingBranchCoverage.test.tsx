import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen} from '@testing-library/react';
import * as WebBrowser from 'expo-web-browser';
import {TrainingLessonScreen} from '@/components/training/TrainingLessonScreen';
import {MarkdownText} from '@/components/training/MarkdownText';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, q} from '../_setup/query';
import {nav, router} from '../_setup/native-mocks';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    lessonQuery: {} as Record<string, unknown>,
    progressMut: {} as ReturnType<typeof m>,
    player: {
        currentTime: 0,
        duration: 100,
        playing: true,
        timeUpdateEventInterval: 0,
        play: vi.fn(),
        pause: vi.fn(),
    },
    listeners: new Map<string, (payload: Record<string, number>) => void>(),
}));

vi.mock('expo-video', () => ({
    useVideoPlayer: (_url: string, setup?: (p: typeof h.player) => void) => {
        setup?.(h.player);
        return h.player;
    },
    VideoView: () => React.createElement('div', {'data-testid': 'video-view'}),
}));

vi.mock('expo', () => ({
    useEventListener: (_player: unknown, event: string, cb: (payload: Record<string, number>) => void) => {
        h.listeners.set(event, cb);
    },
}));

vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useTraining', () => ({
    useTrainingLesson: () => h.lessonQuery,
    useTrainingLessonProgress: () => h.progressMut,
}));

describe('TrainingLessonScreen & MarkdownText branch coverage', () => {
    beforeEach(() => {
        nav.pathname = '/operations/training/lesson/10';
        nav.params = {id: '10', slug: 'uav-safety'};
        h.listeners.clear();
        h.player.currentTime = 0;
        h.player.duration = 100;
        h.player.playing = true;
        h.player.timeUpdateEventInterval = 0;
        h.progressMut = {
            ...m(),
            mutate: vi.fn((_v: unknown, opts?: { onError?: () => void }) => opts?.onError?.()),
        };
        toast.show.mockClear();
        router.replace.mockClear();
    });

    test('covers loading, error retry, FILE video resume/periodic save/auto-complete/save-on-unmount, and EMBED video', () => {
        h.lessonQuery = loading();
        renderWithProviders(<TrainingLessonScreen/>).unmount();

        h.lessonQuery = failed();
        const err = renderWithProviders(<TrainingLessonScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        err.unmount();

        // FILE video lesson
        const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(100_000);
        h.lessonQuery = q({
            id: 10,
            courseSlug: 'uav-safety',
            title: 'An toàn bay video',
            type: 'VIDEO',
            durationMinutes: 12,
            completed: false,
            positionSeconds: 25,
            video: {kind: 'FILE', url: 'https://cdn.example/v.mp4'},
            slides: [],
            resources: [
                {title: 'Checklist PDF', url: 'https://cdn.example/c.pdf', size: 2048},
                {title: 'No URL', url: null, size: 100},
            ],
            prevLessonId: 9,
            nextLessonId: 11,
        });
        const {unmount} = renderWithProviders(<TrainingLessonScreen/>);
        expect(h.player.timeUpdateEventInterval).toBe(1);

        // sourceLoad seeks to resume position (lines 33-36)
        h.listeners.get('sourceLoad')?.({duration: 100});
        expect(h.player.currentTime).toBe(25);

        // Periodic save after 20s (lines 43-46)
        nowSpy.mockReturnValue(125_000);
        h.listeners.get('timeUpdate')?.({currentTime: 40});
        expect(h.progressMut.mutate).toHaveBeenCalled();

        // Completion at >= 90% (lines 39-42) -> triggers onError toast (line 164)
        h.listeners.get('timeUpdate')?.({currentTime: 95});
        expect(toast.show).toHaveBeenCalled();

        // Open resource link & prev/next lesson buttons (lines 114, 175, 209, 211)
        fireEvent.click(screen.getByLabelText('Checklist PDF'));
        expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://cdn.example/c.pdf');
        const pagerBtns = screen.getAllByRole('button');
        pagerBtns.forEach(b => fireEvent.click(b));
        expect(router.replace).toHaveBeenCalled();

        // Unmount saves current position (line 56)
        unmount();
        nowSpy.mockRestore();

        // EMBED video lesson
        h.lessonQuery = q({
            id: 11,
            courseSlug: 'uav-safety',
            title: 'Video ngoài',
            type: 'VIDEO',
            durationMinutes: 0,
            completed: false,
            positionSeconds: 0,
            video: {kind: 'EMBED', url: 'https://youtube.com/watch?v=1'},
            slides: [],
            resources: [],
            prevLessonId: null,
            nextLessonId: null,
        });
        const {unmount: uEmbed} = renderWithProviders(<TrainingLessonScreen/>);
        for (const b of screen.getAllByRole('button')) fireEvent.click(b);
        expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://youtube.com/watch?v=1');
        uEmbed();
    });

    test('covers SLIDES navigation & auto-complete, DOCUMENT FILE/EMBED, empty ARTICLE, and MarkdownText all syntax blocks', () => {
        // 1) SLIDES with 2 slides -> navigate next to reach end -> completes
        h.lessonQuery = q({
            id: 20,
            courseSlug: 'uav-safety',
            title: 'Bài slide',
            type: 'SLIDES',
            durationMinutes: 5,
            completed: false,
            slides: [
                {url: 'https://cdn.example/s1.png', caption: 'Slide 1'},
                {url: null, caption: null},
            ],
            resources: [],
            prevLessonId: null,
            nextLessonId: null,
        });
        const {unmount: uSlides} = renderWithProviders(<TrainingLessonScreen/>);
        const slideBtns = screen.getAllByRole('button');
        // Click next slide (goes index 0 -> 1, reaches last slide -> completeAtEnd)
        fireEvent.click(slideBtns[1]);
        // Click prev slide (goes index 1 -> 0)
        fireEvent.click(slideBtns[0]);
        expect(h.progressMut.mutate).toHaveBeenCalled();
        uSlides();

        // 2) DOCUMENT EMBED + completed badge
        h.lessonQuery = q({
            id: 21,
            courseSlug: 'uav-safety',
            title: 'Tài liệu nhúng',
            type: 'DOCUMENT',
            durationMinutes: 0,
            completed: true,
            document: {kind: 'EMBED', url: 'https://docs.example/sop'},
            slides: [],
            resources: [],
        });
        renderWithProviders(<TrainingLessonScreen/>).unmount();

        // 3) DOCUMENT FILE
        h.lessonQuery = q({
            id: 22,
            courseSlug: 'uav-safety',
            title: 'Tài liệu file',
            type: 'DOCUMENT',
            durationMinutes: 3,
            completed: false,
            document: {kind: 'FILE', url: 'https://docs.example/sop.pdf', fileName: 'sop.pdf', size: 4096},
            slides: [],
            resources: [],
        });
        renderWithProviders(<TrainingLessonScreen/>).unmount();

        // 4) ARTICLE with empty body (noContent)
        h.lessonQuery = q({
            id: 23,
            courseSlug: 'uav-safety',
            title: 'Bài rỗng',
            type: 'ARTICLE',
            durationMinutes: 0,
            completed: false,
            bodyMarkdown: '   ',
            slides: [],
            resources: [],
        });
        renderWithProviders(<TrainingLessonScreen/>).unmount();

        // 5) MarkdownText covering headings, bullets, numbered lists, tables with separator, bold, code, and paragraphs stopped by each block type
        const fullMd = [
            '# Tiêu đề **quan trọng**',
            '',
            'Đoạn văn với **chữ đậm** và `mã lệnh` tiếp dòng',
            'dòng thứ hai.',
            '## Mục 2',
            'Đoạn trước bảng',
            '| Cột A | Cột B |',
            '| --- | --- |',
            '| **Giá trị 1** | `RTK` |',
            'Đoạn trước danh sách',
            '- Mục chấm 1',
            '* Mục chấm 2',
            'Đoạn trước số thứ tự',
            '1. Bước một',
            '2. Bước hai',
        ].join('\r\n');
        renderWithProviders(<MarkdownText markdown={fullMd}/>);
        expect(screen.getByText(/RTK/)).toBeTruthy();
        expect(screen.getByText(/Bước hai/)).toBeTruthy();
    });
});
