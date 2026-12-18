// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';

const mocks = vi.hoisted(() => ({
    isAuthenticated: true,
    toastError: vi.fn(),
    infoQuery: {
        isPending: false,
        data: {
            enabled: true,
            modes: [
                {mode: 1 as const, label: 'Fast', model: 'gpt-4o-mini'},
                {mode: 2 as const, label: 'Pro', model: 'gpt-4o'},
            ],
        } as unknown,
    },
    chatOpts: null as {onSuccess?: (r: unknown) => void; onError?: (e: unknown) => void} | null,
    chatMutate: vi.fn(),
    imageAttachment: vi.fn(),
    videoAttachments: vi.fn(),
}));

vi.mock('next/link', () => ({
    default: ({href, children, className, onClick}: {href: string; children: ReactNode; className?: string; onClick?: () => void}) => (
        <a href={href} className={className} onClick={onClick}>{children}</a>
    ),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 21, username: 'pilot21', fullName: 'Pilot 21'},
        isAuthenticated: mocks.isAuthenticated,
        can: () => true,
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatDate: (v: number | string) => String(v),
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {error: mocks.toastError, success: vi.fn(), info: vi.fn()},
}));
vi.mock('@/hooks/useAssistant', () => ({
    useAssistantInfo: () => mocks.infoQuery,
    useAssistantChat: (opts: {onSuccess?: (r: unknown) => void; onError?: (e: unknown) => void}) => {
        mocks.chatOpts = opts;
        return {mutate: mocks.chatMutate, isPending: false};
    },
}));
vi.mock('@/utils/attachments', () => ({
    MAX_ATTACHMENTS: 3,
    FRAMES_PER_VIDEO: 2,
    imageAttachment: (...args: unknown[]) => mocks.imageAttachment(...args),
    videoAttachments: (...args: unknown[]) => mocks.videoAttachments(...args),
}));

import {AssistantWidget} from '@/components/assistant/widget/AssistantWidget';
import {readMediaAttachments} from '@/components/assistant/widget/AssistantWidgetComposer';
import {ImageViewer} from '@/components/assistant/widget/ChatMessages';
import {SuperheroLogo} from '@/components/assistant/widget/SuperheroLogo';
import {OPEN_ASSISTANT_WIDGET_EVENT} from '@/components/shared/UnifiedFloatingLauncher';

beforeEach(() => {
    Element.prototype.scrollTo = vi.fn();
    Element.prototype.setPointerCapture = vi.fn();
    Element.prototype.releasePointerCapture = vi.fn();
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: vi.fn().mockImplementation(() => ({
            matches: false,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        })),
    });
    sessionStorage.clear();
    localStorage.clear();
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.isAuthenticated = true;
    mocks.infoQuery = {
        isPending: false,
        data: {
            enabled: true,
            modes: [
                {mode: 1 as const, label: 'Fast', model: 'gpt-4o-mini'},
                {mode: 2 as const, label: 'Pro', model: 'gpt-4o'},
            ],
        },
    };
});

describe('AssistantWidget full workflow', () => {
    it('returns null when unauthenticated', () => {
        mocks.isAuthenticated = false;
        const {container} = render(<AssistantWidget portal="CUSTOMER" />);
        expect(container.innerHTML).toBe('');
    });

    it('opens via launcher & event, switches mode, sends, handles error + retry, attaches files, expands, clears, and drags launcher', async () => {
        mocks.imageAttachment.mockResolvedValue({
            id: 'img-1',
            kind: 'IMAGE',
            name: 'shot.jpg',
            src: 'data:image/jpeg;base64,AAA',
            thumb: 'data:image/jpeg;base64,AAA',
            data: 'AAA',
        });

        let callCount = 0;
        mocks.chatMutate.mockImplementation(() => {
            callCount++;
            if (callCount === 1) {
                mocks.chatOpts?.onSuccess?.({
                    reply: '**Hello**\n- Item 1\n`code`\nSee [docs](https://uav.vn)',
                    conversationId: 77,
                });
            } else if (callCount === 2) {
                mocks.chatOpts?.onError?.(new ApiError(503, 'ERR', 'Fail', undefined, 'RATE_LIMIT'));
            } else {
                mocks.chatOpts?.onSuccess?.({reply: 'Retry worked', conversationId: 77});
            }
        });

        render(<AssistantWidget portal="CUSTOMER" />);

        // Drag launcher to another corner and release (suppresses trailing click), then click to open
        const launcher = screen.getByRole('button', {name: 'admin.assistant.open'});
        fireEvent.pointerDown(launcher, {pointerId: 1, clientX: 800, clientY: 600, button: 0});
        fireEvent.pointerMove(launcher, {pointerId: 1, clientX: 20, clientY: 20});
        fireEvent.pointerUp(launcher, {pointerId: 1, clientX: 20, clientY: 20});
        fireEvent.click(launcher); // swallowed after drag
        fireEvent.click(launcher); // opens dialog

        expect(screen.getByRole('dialog')).toBeTruthy();

        // Switch mode to Pro
        fireEvent.click(screen.getByRole('radio', {name: 'Pro'}));

        // Expand & collapse
        fireEvent.click(screen.getByLabelText('admin.assistant.expand'));
        expect(screen.getByLabelText('admin.assistant.collapse')).toBeTruthy();
        fireEvent.click(screen.getByLabelText('admin.assistant.collapse'));

        // Attach image via drag-and-drop & remove & re-attach
        const dialog = screen.getByRole('dialog');
        const imgFile = new File(['abc'], 'shot.jpg', {type: 'image/jpeg'});
        fireEvent.dragOver(dialog);
        fireEvent.drop(dialog, {dataTransfer: {files: [imgFile]}});
        await waitFor(() => expect(screen.getByAltText('shot.jpg')).toBeTruthy());

        // Type prompt and press Enter to send (succeeds)
        const textarea = screen.getByLabelText('admin.assistant.input');
        fireEvent.change(textarea, {target: {value: 'Check flight weather'}});
        fireEvent.keyDown(textarea, {key: 'Enter', shiftKey: false});
        expect(mocks.chatMutate).toHaveBeenCalledTimes(1);
        expect(await screen.findByText(/Hello/)).toBeTruthy();

        // Click attached image to open ImageViewer, then close it via Escape/backdrop
        const imgButtons = screen.getAllByAltText('shot.jpg');
        fireEvent.click(imgButtons[0].closest('button')!);
        const dialogs = screen.getAllByRole('dialog');
        fireEvent.click(dialogs[dialogs.length - 1]);

        // Send second message -> fails -> retry succeeds
        fireEvent.change(textarea, {target: {value: 'Second question'}});
        fireEvent.submit(textarea.closest('form')!);
        expect(mocks.toastError).toHaveBeenCalled();

        const retryBtn = await screen.findByRole('button', {name: /Thử lại/i});
        fireEvent.click(retryBtn);
        expect(await screen.findByText(/Retry worked/)).toBeTruthy();

        // Clear conversation
        fireEvent.click(screen.getByLabelText('admin.assistant.clear'));
        expect(screen.queryByText('Retry worked')).toBeNull();

        // Close on Escape, re-open via custom event
        fireEvent.keyDown(dialog, {key: 'Escape'});
        expect(screen.queryByRole('dialog')).toBeNull();
        act(() => {
            window.dispatchEvent(new CustomEvent(OPEN_ASSISTANT_WIDGET_EVENT));
        });
        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('renders disabled and pending info states in AssistantWidget', () => {
        mocks.infoQuery = {isPending: true, data: undefined};
        const {rerender} = render(<AssistantWidget portal="ADMIN" />);
        fireEvent.click(screen.getByRole('button', {name: 'admin.assistant.open'}));
        expect(screen.getByRole('dialog')).toBeTruthy();

        mocks.infoQuery = {isPending: false, data: {enabled: false, modes: []}};
        rerender(<AssistantWidget portal="ADMIN" />);
        expect(screen.getByRole('dialog')).toBeTruthy();
    });
});

describe('readMediaAttachments, ImageViewer & SuperheroLogo', () => {
    it('handles images, videos, unreadable files, and max attachment limit', async () => {
        const onLimit = vi.fn();
        const onUnreadable = vi.fn();
        mocks.imageAttachment
            .mockResolvedValueOnce({id: '1', kind: 'IMAGE', name: 'a.png', src: 's', thumb: 't', data: 'd'})
            .mockRejectedValueOnce(new Error('corrupt'));
        mocks.videoAttachments.mockResolvedValueOnce([
            {id: 'v1', kind: 'VIDEO_FRAME', name: 'clip · 0:01', src: 's', thumb: 't', data: 'd'},
            {id: 'v2', kind: 'VIDEO_FRAME', name: 'clip · 0:02', src: 's', thumb: 't', data: 'd'},
        ]);

        const res = await readMediaAttachments(
            [
                new File(['1'], 'a.png', {type: 'image/png'}),
                new File(['2'], 'bad.png', {type: 'image/png'}),
                new File(['3'], 'clip.mp4', {type: 'video/mp4'}),
                new File(['4'], 'extra.png', {type: 'image/png'}),
                new File(['5'], 'note.txt', {type: 'text/plain'}),
            ],
            0,
            onLimit,
            onUnreadable,
        );
        expect(res.length).toBe(3);
        expect(onUnreadable).toHaveBeenCalledWith('bad.png');
        expect(onLimit).toHaveBeenCalledTimes(1);
    });

    it('navigates ImageViewer via buttons and arrow keys and renders SuperheroLogo', () => {
        const onClose = vi.fn();
        render(
            <div>
                <SuperheroLogo title="AI Mascot" />
                <SuperheroLogo />
                <ImageViewer
                    images={[
                        {kind: 'IMAGE', name: 'one.png', src: 'data:1', thumb: 'data:1'},
                        {kind: 'VIDEO_FRAME', name: 'two.mp4 · 0:01', src: 'data:2', thumb: 'data:2'},
                    ]}
                    start={0}
                    onClose={onClose}
                    label="Preview"
                />
            </div>
        );

        expect(screen.getByText(/one\.png/)).toBeTruthy();
        fireEvent.click(screen.getByLabelText('admin.assistant.nextImage'));
        expect(screen.getByText(/two\.mp4/)).toBeTruthy();
        fireEvent.click(screen.getByLabelText('admin.assistant.prevImage'));
        expect(screen.getByText(/one\.png/)).toBeTruthy();
        fireEvent.keyDown(window, {key: 'ArrowRight'});
        fireEvent.keyDown(window, {key: 'ArrowLeft'});
        fireEvent.click(screen.getByLabelText('admin.assistant.close'));
        expect(onClose).toHaveBeenCalled();
    });
});
