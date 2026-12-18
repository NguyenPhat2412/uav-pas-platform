// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';
import {toast} from '@/providers/ToastContext';
import {AssistantWidget} from '@/components/assistant/widget/AssistantWidget';
import {readMediaAttachments} from '@/components/assistant/widget/AssistantWidgetComposer';
import {ChatMessages} from '@/components/assistant/widget/ChatMessages';
import {OPEN_ASSISTANT_WIDGET_EVENT} from '@/components/shared/UnifiedFloatingLauncher';
import {useAssistantChat, useAssistantInfo} from '@/hooks/useAssistant';
import {imageAttachment, videoAttachments} from '@/utils/attachments';

let isAuth = true;

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: { href: string; children: ReactNode } & Record<string, unknown>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 11, fullName: 'Ops Pilot', username: 'pilot'},
        isAuthenticated: isAuth,
        can: () => true,
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string) => k,
        formatDate: () => '10:00',
    }),
}));

vi.mock('@/hooks/useAssistant', () => ({
    useAssistantInfo: vi.fn(),
    useAssistantChat: vi.fn(),
}));

vi.mock('@/utils/attachments', () => ({
    MAX_ATTACHMENTS: 4,
    FRAMES_PER_VIDEO: 2,
    imageAttachment: vi.fn(),
    videoAttachments: vi.fn(),
}));

describe('AssistantSuite', () => {
    let chatOpts: { onSuccess?: (r: unknown) => void; onError?: (e: unknown) => void } = {};
    const mutateMock = vi.fn();

    beforeEach(() => {
        isAuth = true;
        localStorage.clear();
        sessionStorage.clear();
        vi.clearAllMocks();
        HTMLElement.prototype.scrollTo = vi.fn();
        HTMLElement.prototype.setPointerCapture = vi.fn();
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: vi.fn().mockReturnValue({matches: false}),
        });
        vi.spyOn(toast, 'error').mockReturnValue('e1');

        vi.mocked(imageAttachment).mockResolvedValue({
            id: 'img-1',
            kind: 'IMAGE',
            name: 'uav.png',
            src: 'data:image/png;base64,A',
            thumb: 'data:image/png;base64,A',
            data: 'data:image/png;base64,A',
        } as never);
        vi.mocked(videoAttachments).mockResolvedValue([
            {
                id: 'vid-1',
                kind: 'VIDEO_FRAME',
                name: 'flight.mp4 · 0:01',
                src: 'data:image/jpeg;base64,B',
                thumb: 'data:image/jpeg;base64,B',
                data: 'data:image/jpeg;base64,B',
            },
        ] as never);

        vi.mocked(useAssistantInfo).mockReturnValue({
            data: {
                enabled: true,
                modes: [
                    {mode: 1, label: 'Fast', model: 'gpt-4o-mini'},
                    {mode: 2, label: 'Pro', model: 'gpt-4o'},
                ],
            },
            isPending: false,
        } as never);

        vi.mocked(useAssistantChat).mockImplementation((opts?: unknown) => {
            chatOpts = (opts ?? {}) as typeof chatOpts;
            return {
                mutate: mutateMock,
                isPending: false,
            } as never;
        });
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('opens via launcher & custom event, drags launcher to corner, asks FAQ, attaches media, retries failed turn, expands, clears', async () => {
        const {container} = render(<AssistantWidget portal="OPERATIONS"/>);

        const launcher = screen.getByRole('button', {name: 'admin.assistant.open'});
        // Drag launcher > 6px to exercise FLIP drag + corner persistence
        fireEvent.pointerDown(launcher, {button: 0, clientX: 500, clientY: 500, pointerId: 1});
        fireEvent.pointerMove(launcher, {clientX: 20, clientY: 20});
        fireEvent.pointerUp(launcher);
        fireEvent.click(launcher); // ignored right after drag

        // Click again opens dialog
        fireEvent.click(launcher);
        expect(screen.getByRole('dialog')).toBeTruthy();

        // Mode switch
        fireEvent.click(screen.getByRole('radio', {name: 'Pro'}));

        // Attach image via file input & paste
        const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
        const imgFile = new File(['png'], 'uav.png', {type: 'image/png'});
        fireEvent.change(fileInput, {target: {files: [imgFile]}});
        await waitFor(() => expect(screen.getByAltText('uav.png')).toBeTruthy());

        // Remove attachment
        fireEvent.click(screen.getByLabelText('admin.assistant.removeAttachment'));
        expect(screen.queryByAltText('uav.png')).toBeNull();

        // Drag & drop image onto dialog
        const dialog = screen.getByRole('dialog');
        fireEvent.dragOver(dialog);
        fireEvent.drop(dialog, {dataTransfer: {files: [imgFile]}});
        await waitFor(() => expect(screen.getByAltText('uav.png')).toBeTruthy());

        // Type & press Enter to send -> simulate failure first, then retry -> success
        const textarea = screen.getByLabelText('admin.assistant.input');
        fireEvent.change(textarea, {target: {value: 'Kiểm tra pin UAV?'}});
        mutateMock.mockImplementationOnce(() => {
            chatOpts.onError?.(new ApiError(500, 'ERR', 'Fail', '/chat', 'RATE_LIMIT'));
        });
        fireEvent.keyDown(textarea, {key: 'Enter', shiftKey: false});
        expect(toast.error).toHaveBeenCalled();

        // Click retry on failed user message
        mutateMock.mockImplementationOnce(() => {
            chatOpts.onSuccess?.({reply: 'Pin cần đạt >= 80%', conversationId: 55});
        });
        fireEvent.click(screen.getByRole('button', {name: /Thử lại/}));
        expect(screen.getByText('Pin cần đạt >= 80%')).toBeTruthy();

        // Expand & collapse + clear + Escape close
        fireEvent.click(screen.getByLabelText('admin.assistant.expand'));
        fireEvent.click(screen.getByLabelText('admin.assistant.clear'));
        fireEvent.keyDown(dialog, {key: 'Escape'});
        expect(screen.queryByRole('dialog')).toBeNull();

        // Open via OPEN_ASSISTANT_WIDGET_EVENT
        act(() => {
            window.dispatchEvent(new CustomEvent(OPEN_ASSISTANT_WIDGET_EVENT));
        });
        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('covers AssistantWidget disabled/loading/unauthenticated states, ChatMessages ImageViewer, and readMediaAttachments', async () => {
        // Unauthenticated returns null
        isAuth = false;
        const {container, rerender} = render(<AssistantWidget portal="ADMIN"/>);
        expect(container.firstChild).toBeNull();

        // Disabled assistant shows settings link for admin
        isAuth = true;
        vi.mocked(useAssistantInfo).mockReturnValue({data: {enabled: false, modes: []}, isPending: false} as never);
        rerender(<AssistantWidget portal="ADMIN"/>);
        fireEvent.click(screen.getByRole('button', {name: 'admin.assistant.open'}));
        expect(screen.getByText('admin.assistant.openSettings')).toBeTruthy();

        // Loading state
        vi.mocked(useAssistantInfo).mockReturnValue({data: undefined, isPending: true} as never);
        rerender(<AssistantWidget portal="ADMIN"/>);
        expect(screen.getByText('admin.assistant.loading')).toBeTruthy();
        cleanup();

        // ChatMessages with multiple images, video frame badge, old timestamp, sending & settled states -> ImageViewer prev/next/keyboard/close
        const oldAt = Date.now() - 86_400_000 * 2;
        render(
            <ChatMessages
                messages={[
                    {
                        role: 'user',
                        content: 'Xem ảnh bay',
                        at: oldAt,
                        clientKey: 'k1',
                        status: 'seen',
                        note: 'mode 1',
                        images: [
                            {kind: 'IMAGE', name: 'a.png', src: 'data:a', thumb: 'data:a'},
                            {kind: 'VIDEO_FRAME', name: 'clip.mp4 · 0:02', src: 'data:b', thumb: 'data:b'},
                        ],
                    },
                    {role: 'assistant', content: 'Đã kiểm tra', at: oldAt + 1000},
                    {role: 'user', content: 'Đang gửi...', at: Date.now(), clientKey: 'k2', status: 'sending'},
                ]}
            />,
        );
        const viewBtns = screen.getAllByLabelText('admin.assistant.viewImage');
        fireEvent.click(viewBtns[0]);
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.click(screen.getByLabelText('admin.assistant.nextImage'));
        fireEvent.click(screen.getByLabelText('admin.assistant.prevImage'));
        fireEvent.keyDown(window, {key: 'ArrowRight'});
        fireEvent.keyDown(window, {key: 'ArrowLeft'});
        fireEvent.click(screen.getByLabelText('admin.assistant.close'));

        // readMediaAttachments: video, limit reached, unreadable error
        const onLimit = vi.fn();
        const onUnreadable = vi.fn();
        const vidFile = new File(['v'], 'flight.mp4', {type: 'video/mp4'});
        const badImg = new File(['x'], 'bad.png', {type: 'image/png'});
        vi.mocked(imageAttachment).mockRejectedValueOnce(new Error('decode'));

        const res1 = await readMediaAttachments([vidFile, badImg], 0, onLimit, onUnreadable);
        expect(res1.length).toBe(1);
        expect(onUnreadable).toHaveBeenCalledWith('bad.png');

        await readMediaAttachments([vidFile], 4, onLimit, onUnreadable);
        expect(onLimit).toHaveBeenCalled();
    });
});
