// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {PublicSupportWidget} from '@/components/support/PublicSupportWidget';
import {OPEN_SUPPORT_WIDGET_EVENT} from '@/hooks/usePublicSupport';

const createMutate = vi.fn();
const sendMutateAsync = vi.fn(async () => ({}));
const notifyTypingMock = vi.fn();
let sessionData: Record<string, unknown> | null = null;

vi.mock('@/hooks/usePublicSupport', async (orig) => {
    const actual = await orig<typeof import('@/hooks/usePublicSupport')>();
    return {
        ...actual,
        usePublicSiteInfo: () => ({zaloPhone: '0901234567'}),
        useSupportVisitorPrefill: () => ({fullName: 'Alice', contactInfo: 'alice@uav.vn', organization: 'UAV Co'}),
        usePublicSupportSession: () => ({
            data: sessionData,
            wsConnected: true,
            adminTyping: {isTyping: false, senderName: null},
            isPending: false,
            notifyVisitorTyping: notifyTypingMock,
        }),
        useCreatePublicSupportThread: () => ({mutate: createMutate, isPending: false}),
        useSendPublicSupportMessage: () => ({mutateAsync: sendMutateAsync, isPending: false}),
    };
});
vi.mock('@/components/support/PublicSupportChatPanel', () => ({
    PublicSupportChatPanel: ({
        hasSession,
        startDraft,
        replyDraft,
        onStartDraftChange,
        onCreateSubmit,
        onReplyDraftChange,
        onSendReply,
        onResetSession,
        onClose,
    }: {
        hasSession: boolean;
        startDraft: {fullName: string; contactInfo: string; message: string};
        replyDraft: string;
        onStartDraftChange: (p: Record<string, string>) => void;
        onCreateSubmit: (e: React.FormEvent) => void;
        onReplyDraftChange: (v: string) => void;
        onSendReply: () => void;
        onResetSession: () => void;
        onClose: () => void;
    }) => (
        <div data-testid="support-panel">
            <span>hasSession:{String(hasSession)}</span>
            <span>prefill:{startDraft.fullName}</span>
            <form onSubmit={onCreateSubmit}>
                <input
                    aria-label="start-msg"
                    value={startDraft.message}
                    onChange={e => onStartDraftChange({message: e.target.value})}
                />
                <button type="submit">start-chat</button>
            </form>
            <input aria-label="reply-msg" value={replyDraft} onChange={e => onReplyDraftChange(e.target.value)} />
            <button type="button" onClick={onSendReply}>send-reply</button>
            <button type="button" onClick={onResetSession}>reset-session</button>
            <button type="button" onClick={onClose}>close-chat</button>
        </div>
    ),
}));
vi.mock('@/components/support/PublicSupportLauncher', () => ({
    PublicSupportLauncher: ({onToggle}: {onToggle: () => void}) => (
        <button type="button" onClick={onToggle}>toggle-support</button>
    ),
}));

describe('PublicSupportWidget', () => {
    afterEach(cleanup);
    beforeEach(() => {
        localStorage.clear();
        createMutate.mockReset();
        sendMutateAsync.mockClear();
        notifyTypingMock.mockClear();
        sessionData = null;
    });

    it('opens via custom event with prompt, creates thread using portal prefill, sends replies, and resets session', async () => {
        createMutate.mockImplementation((_payload: unknown, opts: {onSuccess: (s: {visitorToken: string}) => void}) => {
            opts.onSuccess({visitorToken: 'tok-live'});
        });

        render(<PublicSupportWidget mode="portal" />);
        expect(screen.queryByTestId('support-panel')).toBeNull();

        act(() => {
            window.dispatchEvent(new CustomEvent(OPEN_SUPPORT_WIDGET_EVENT, {
                detail: {topic: 'PRICING_PLAN', prompt: 'Cần hỗ trợ hóa đơn INV-1'},
            }));
        });
        expect(screen.getByTestId('support-panel')).toBeTruthy();
        expect(screen.getByText('prefill:Alice')).toBeTruthy();

        fireEvent.submit(screen.getByText('start-chat').closest('form')!);
        expect(createMutate).toHaveBeenCalledWith(
            expect.objectContaining({
                fullName: 'Alice',
                contactInfo: 'alice@uav.vn',
                topic: 'PRICING_PLAN',
                source: 'CUSTOMER_PORTAL',
                message: 'Cần hỗ trợ hóa đơn INV-1',
            }),
            expect.any(Object),
        );
        expect(screen.getByText('hasSession:true')).toBeTruthy();

        fireEvent.change(screen.getByLabelText('reply-msg'), {target: {value: 'Xin cảm ơn'}});
        expect(notifyTypingMock).toHaveBeenCalledWith(true);
        fireEvent.click(screen.getByText('send-reply'));
        await waitFor(() => expect(sendMutateAsync).toHaveBeenCalledWith({visitorToken: 'tok-live', content: 'Xin cảm ơn'}));

        fireEvent.click(screen.getByText('reset-session'));
        expect(screen.getByText('hasSession:false')).toBeTruthy();

        fireEvent.click(screen.getByText('close-chat'));
        expect(screen.queryByTestId('support-panel')).toBeNull();
    });
});
