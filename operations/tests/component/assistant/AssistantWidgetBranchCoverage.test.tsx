// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {ApiError} from '@/lib/api';

const toastError = vi.fn();
const mockMutate = vi.fn();
let capturedChatCallbacks: {
    onSuccess?: (reply: {reply: string; conversationId?: number}) => void;
    onError?: (err: unknown) => void;
} = {};

const authState = {
    user: {id: 12, fullName: '', username: 'ops_user'} as {id?: number; fullName?: string; username?: string} | null,
    isAuthenticated: true,
    can: vi.fn(() => true),
};

const infoState = {
    data: {
        enabled: true,
        modes: [
            {mode: 1 as const, label: 'Quick Mode', model: 'gemini-flash'},
            {mode: 2 as const, label: 'Deep Mode', model: 'gemini-pro'},
        ],
    } as {enabled: boolean; modes: Array<{mode: 1 | 2; label: string; model: string}>} | undefined,
    isPending: false,
};

const chatState = {isPending: false};

const readMediaMock = vi.fn();

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => authState,
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) => {
            if (key === 'admin.assistant.error.RATE_LIMIT') return 'Rate limited!';
            return params ? `${key}:${JSON.stringify(params)}` : key;
        },
    }),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {error: (...a: unknown[]) => toastError(...a)},
}));

vi.mock('@/hooks/useAssistant', () => ({
    useAssistantInfo: () => infoState,
    useAssistantChat: (cbs: typeof capturedChatCallbacks) => {
        capturedChatCallbacks = cbs;
        return {mutate: mockMutate, isPending: chatState.isPending};
    },
}));

vi.mock('@/components/assistant/widget/AssistantWidgetLauncher', () => ({
    CORNER_KEY: 'uav_assistant_corner',
    EXPANDED_KEY: 'uav_assistant_expanded',
    isCorner: (v: string | null) => v === 'br' || v === 'bl' || v === 'tr' || v === 'tl',
    PANEL_AT: {br: 'br', bl: 'bl', tr: 'tr', tl: 'tl'},
    PANEL_ORIGIN: {br: 'o-br', bl: 'o-bl', tr: 'o-tr', tl: 'o-tl'},
    AssistantWidgetLauncher: ({onToggle, onCornerChange, onDraggingChange}: {
        onToggle: () => void;
        onCornerChange: (c: 'br' | 'bl' | 'tr' | 'tl') => void;
        onDraggingChange: (d: boolean) => void;
    }) => (
        <div>
            <button type="button" onClick={onToggle}>toggle-launcher</button>
            <button type="button" onClick={() => onCornerChange('tl')}>corner-tl</button>
            <button type="button" onClick={() => onDraggingChange(true)}>drag-on</button>
        </div>
    ),
}));

vi.mock('@/components/assistant/widget/AssistantWidgetHeader', () => ({
    AssistantWidgetHeader: ({subtitle, expanded, onClear, onToggleExpand, onClose}: {
        subtitle: string;
        expanded: boolean;
        onClear: () => void;
        onToggleExpand: () => void;
        onClose: () => void;
    }) => (
        <div data-testid="aw-header" data-subtitle={subtitle} data-expanded={String(expanded)}>
            <button type="button" onClick={onClear}>aw-clear</button>
            <button type="button" onClick={onToggleExpand}>aw-expand</button>
            <button type="button" onClick={onClose}>aw-close</button>
        </div>
    ),
}));

vi.mock('@/components/assistant/widget/AssistantWidgetMessageList', () => ({
    AssistantWidgetMessageList: ({messages, dropping, onAsk, onRetryMessage, onClose}: {
        messages: Array<{clientKey?: string; role: string; content: string; status?: string}>;
        dropping: boolean;
        onAsk: (q: string) => void;
        onRetryMessage: (k: string) => void;
        onClose: () => void;
    }) => (
        <div data-testid="aw-list" data-dropping={String(dropping)} data-count={messages.length}>
            {messages.map((m, i) => (
                <div key={i} data-testid={`msg-${i}`}>{m.role}:{m.status ?? 'ok'}:{m.content}</div>
            ))}
            <button type="button" onClick={() => onAsk('Hello AI')}>ask-text</button>
            <button type="button" onClick={() => onAsk('   ')}>ask-empty</button>
            <button type="button" onClick={() => onRetryMessage('non-existent')}>retry-missing</button>
            <button type="button" onClick={() => onRetryMessage(messages.find(m => m.status === 'failed')?.clientKey ?? '')}>retry-failed</button>
            <button type="button" onClick={onClose}>list-close</button>
        </div>
    ),
}));

vi.mock('@/components/assistant/widget/AssistantWidgetComposer', () => ({
    readMediaAttachments: (...args: unknown[]) => readMediaMock(...args),
    AssistantWidgetComposer: ({draft, pending = [], onDraftChange, onSelectMode, onAttachFiles, onRemoveAttachment, onSubmit}: {
        draft: string;
        pending?: unknown[];
        onDraftChange: (v: string) => void;
        onSelectMode: (m: 1 | 2) => void;
        onAttachFiles: (files: File[]) => void;
        onRemoveAttachment: (id: string) => void;
        onSubmit: () => void;
    }) => (
        <div data-testid="aw-composer" data-draft={draft} data-pending={String(pending.length)}>
            <button type="button" onClick={() => onDraftChange('draft msg')}>set-draft</button>
            <button type="button" onClick={() => onSelectMode(2)}>mode-2</button>
            <button type="button" onClick={() => onAttachFiles([new File(['txt'], 'a.txt', {type: 'text/plain'})])}>attach-ignored</button>
            <button type="button" onClick={() => onAttachFiles([new File(['img'], 'a.png', {type: 'image/png'})])}>attach-img</button>
            <button type="button" onClick={() => onRemoveAttachment('att-1')}>remove-att</button>
            <button type="button" onClick={onSubmit}>submit-draft</button>
        </div>
    ),
}));

import {AssistantWidget} from '@/components/assistant/widget/AssistantWidget';
import {OPEN_ASSISTANT_WIDGET_EVENT} from '@/components/shared/UnifiedFloatingLauncher';

describe('AssistantWidget branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        sessionStorage.clear();
        localStorage.clear();
        authState.isAuthenticated = true;
        authState.user = {id: 12, fullName: '', username: 'ops_user'};
        infoState.data = {
            enabled: true,
            modes: [
                {mode: 1, label: 'Quick Mode', model: 'gemini-flash'},
                {mode: 2, label: 'Deep Mode', model: 'gemini-pro'},
            ],
        };
        chatState.isPending = false;
        readMediaMock.mockResolvedValue([
            {id: 'att-1', kind: 'image', name: 'a.png', src: 'data:img', thumb: 'data:thumb', data: 'b64'},
        ]);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('restores saved history (marking sending->failed), saved corner/expanded, handles storage errors and ADMIN portal subtitle', () => {
        localStorage.setItem('uav_assistant_corner', 'bl');
        localStorage.setItem('uav_assistant_expanded', '1');
        sessionStorage.setItem('uav_assistant_thread:ADMIN:12', '99');
        sessionStorage.setItem('uav_assistant_history:ADMIN:12', JSON.stringify([
            {role: 'user', content: 'old', at: 1, clientKey: 'k1', status: 'sending', images: [{kind: 'image', name: 'p', src: 's', thumb: 't'}]},
            {role: 'invalid', content: 'skip'},
            {role: 'assistant', content: 'ans', at: 2},
        ]));

        render(<AssistantWidget portal="ADMIN" />);
        fireEvent.click(screen.getByText('toggle-launcher'));
        expect(screen.getByTestId('aw-header').getAttribute('data-subtitle')).toBe('gemini-flash');
        expect(screen.getByTestId('aw-header').getAttribute('data-expanded')).toBe('true');
        expect(screen.getByTestId('msg-0').textContent).toBe('user:failed:old');

        // Expand toggle back to false (covers v ? '0' : '1')
        fireEvent.click(screen.getByText('aw-expand'));
        expect(localStorage.getItem('uav_assistant_expanded')).toBe('0');

        // Retry failed message & trigger onSuccess (with & without conversationId) and onError (with ApiError code & unknown code)
        fireEvent.click(screen.getByText('retry-missing'));
        fireEvent.click(screen.getByText('retry-failed'));
        expect(mockMutate).toHaveBeenCalledTimes(1);

        act(() => {
            capturedChatCallbacks.onError?.(new ApiError(429, 'Too Many', 'limit', '/x', 'RATE_LIMIT'));
        });
        expect(toastError).toHaveBeenCalledWith('Rate limited!');

        // Error without activeKey and non-ApiError
        act(() => {
            capturedChatCallbacks.onError?.(new Error('generic'));
        });
        expect(toastError).toHaveBeenCalledWith('admin.assistant.failed:{"code":""}');

        // Retry again then succeed
        fireEvent.click(screen.getByText('retry-failed'));
        act(() => {
            capturedChatCallbacks.onSuccess?.({reply: 'Recovered', conversationId: 100});
        });
        expect(sessionStorage.getItem('uav_assistant_thread:ADMIN:12')).toBe('100');

        // Drag on & close via list-close and Escape
        fireEvent.click(screen.getByText('drag-on'));
        fireEvent.click(screen.getByText('list-close'));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('covers attachment-only ask, earlier-image summarization, readMedia callbacks, dragOver/dragLeave/drop, disabled dragOver, and storage catch fallbacks', async () => {
        // Corrupt sessionStorage JSON + throwing setItem on first call (fallback slim save)
        sessionStorage.setItem('uav_assistant_history:OPERATIONS:anon', '{not-json');
        authState.user = null;

        let setCalls = 0;
        const origSetItem = Storage.prototype.setItem;
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
            setCalls += 1;
            if (this === sessionStorage && k.includes('history') && setCalls === 1) {
                throw new Error('QuotaExceeded');
            }
            return origSetItem.call(this, k, v);
        });

        render(<AssistantWidget portal="OPERATIONS" />);
        act(() => {
            window.dispatchEvent(new Event(OPEN_ASSISTANT_WIDGET_EVENT));
        });
        const dialog = screen.getByRole('dialog');

        // Trigger readMediaAttachments limit & unreadable callbacks + attach non-media ignored
        fireEvent.click(screen.getByText('attach-ignored'));
        expect(readMediaMock).not.toHaveBeenCalled();

        readMediaMock.mockImplementationOnce(async (_files, _len, onLimit, onUnreadable) => {
            onLimit();
            onUnreadable('corrupt.png');
            return [{id: 'att-1', kind: 'image', name: 'a.png', src: 'data:img', thumb: 'data:thumb', data: 'b64'}];
        });
        fireEvent.click(screen.getByText('attach-img'));
        await waitFor(() => {
            expect(toastError).toHaveBeenCalledTimes(2);
            expect(screen.getByTestId('aw-composer').getAttribute('data-pending')).toBe('1');
        });

        // Submit empty draft WITH pending attachment -> attachmentOnly branch
        fireEvent.click(screen.getByText('ask-empty'));
        expect(mockMutate).toHaveBeenCalledTimes(1);
        act(() => {
            capturedChatCallbacks.onSuccess?.({reply: 'Saw your photo'});
        });

        // Ask another message so earlier message with images hits attachedEarlier branch
        fireEvent.click(screen.getByText('ask-text'));
        expect(mockMutate).toHaveBeenCalledTimes(2);
        const sentMessages = mockMutate.mock.calls[1][0].messages as Array<{content: string}>;
        expect(sentMessages[0].content).toContain('admin.assistant.attachedEarlier');

        // DragOver, DragLeave (self vs child), Drop
        fireEvent.dragOver(dialog);
        expect(screen.getByTestId('aw-list').getAttribute('data-dropping')).toBe('true');
        fireEvent.dragLeave(dialog);
        expect(screen.getByTestId('aw-list').getAttribute('data-dropping')).toBe('false');
        fireEvent.drop(dialog, {dataTransfer: {files: [new File(['v'], 'v.mp4', {type: 'video/mp4'})]}});
        await waitFor(() => expect(readMediaMock).toHaveBeenCalledTimes(2));

        // Clear + Escape close
        fireEvent.click(screen.getByText('aw-clear'));
        fireEvent.keyDown(dialog, {key: 'Escape'});
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('handles disabled assistant dragOver no-op, no activeMode guards, and loadConversation throwing', () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('denied');
        });
        infoState.data = {enabled: false, modes: []};
        render(<AssistantWidget portal="OPERATIONS" hideLauncher />);
        act(() => {
            window.dispatchEvent(new Event(OPEN_ASSISTANT_WIDGET_EVENT));
        });
        const dialog = screen.getByRole('dialog');
        fireEvent.dragOver(dialog);
        expect(screen.getByTestId('aw-list').getAttribute('data-dropping')).toBe('false');
        fireEvent.click(screen.getByText('ask-text'));
        fireEvent.click(screen.getByText('retry-failed'));
        expect(mockMutate).not.toHaveBeenCalled();
    });
});
