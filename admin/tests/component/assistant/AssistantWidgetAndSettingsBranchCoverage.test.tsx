// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AssistantWidget} from '@/components/assistant/widget/AssistantWidget';
import {AssistantSettingsSection} from '@/components/assistant/console/AssistantSettingsSection';
import {ApiError} from '@/lib/api';
import {OPEN_ASSISTANT_WIDGET_EVENT} from '@/components/shared/UnifiedFloatingLauncher';
import type {AiRouterSettings, AiRouterStatus} from '@/types/assistant.types';

const state = vi.hoisted(() => ({
    auth: {
        user: {id: 7, username: 'admin1', fullName: ''} as {id?: number; username?: string; fullName?: string} | null,
        isAuthenticated: true,
        can: (_code: string) => true,
    },
    infoQuery: {
        isPending: false,
        data: {
            enabled: true,
            modes: [
                {mode: 1 as const, label: 'Fast', model: 'm1'},
                {mode: 2 as const, label: 'Deep', model: 'm2'},
            ],
        } as {enabled: boolean; modes: Array<{mode: 1 | 2; label: string; model?: string}>} | undefined,
    },
    chatOptions: null as {onSuccess?: (r: {reply: string; conversationId?: number}) => void; onError?: (e: unknown) => void} | null,
    chatMutate: vi.fn(),
    chatPending: false,
    readAttachmentsResult: [] as Array<{id: string; kind: 'image' | 'video'; name: string; src: string; thumb: string; data: string}>,
    triggerAttachCallbacks: false,
    routerSettingsQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as AiRouterSettings | undefined,
    },
    routerStatusQuery: {
        isFetching: false,
        refetch: vi.fn(),
        data: undefined as AiRouterStatus | undefined,
    },
    saveRouterOptions: null as {onSuccess?: () => void; onError?: (e: unknown) => void} | null,
    saveRouterError: null as unknown,
    saveRouterPending: false,
    saveRouterMutate: vi.fn(),
    translateUnknownError: false,
}));

const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn(), info: vi.fn()}));
const confirmMock = vi.hoisted(() => vi.fn(async () => true));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));

vi.mock('@/providers/AuthContext', () => ({useAuth: () => state.auth}));
vi.mock('@/providers/ToastContext', () => ({toast: toastMock}));
vi.mock('@/providers/ConfirmContext', () => ({confirmDialog: confirmMock}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) => {
            if (state.translateUnknownError && (key.startsWith('admin.aiRouter.error.') || key.startsWith('admin.assistant.error.'))) {
                return key;
            }
            if (!params) return key;
            return `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}`;
        },
        formatNumber: (v: number) => String(v),
        formatDate: (v: string) => v,
    }),
}));

vi.mock('@/hooks/useAssistant', () => ({
    useAssistantInfo: () => state.infoQuery,
    useAssistantChat: (opts: {onSuccess?: (r: {reply: string; conversationId?: number}) => void; onError?: (e: unknown) => void}) => {
        state.chatOptions = opts;
        return {mutate: state.chatMutate, isPending: state.chatPending};
    },
    useRouterSettings: () => state.routerSettingsQuery,
    useRouterStatus: () => state.routerStatusQuery,
    useSaveRouterSettings: (opts: {onSuccess?: () => void; onError?: (e: unknown) => void}) => {
        state.saveRouterOptions = opts;
        return {mutate: state.saveRouterMutate, isPending: state.saveRouterPending, error: state.saveRouterError};
    },
}));

vi.mock('@/components/assistant/widget/AssistantWidgetComposer', async (orig) => {
    const mod = await orig<typeof import('@/components/assistant/widget/AssistantWidgetComposer')>();
    return {
        ...mod,
        readMediaAttachments: vi.fn(async (_files, _count, onLimit, onUnreadable) => {
            if (state.triggerAttachCallbacks) {
                onLimit();
                onUnreadable('bad.jpg');
            }
            return state.readAttachmentsResult;
        }),
    };
});

describe('AssistantWidget branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        sessionStorage.clear();
        localStorage.clear();
        Element.prototype.scrollTo = vi.fn();
        state.auth = {user: {id: 7, username: 'admin1', fullName: ''}, isAuthenticated: true, can: () => true};
        state.infoQuery = {
            isPending: false,
            data: {enabled: true, modes: [{mode: 1, label: 'Fast', model: 'm1'}, {mode: 2, label: 'Deep'}]},
        };
        state.chatPending = false;
        state.readAttachmentsResult = [];
        state.triggerAttachCallbacks = false;
        state.translateUnknownError = false;
    });
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('covers unauthenticated return null, corrupted/throwing storage, sending->failed recovery, drag/drop, attach callbacks, retry, errors, and non-ADMIN portal', async () => {
        // 1. Unauthenticated -> null
        state.auth = {user: null, isAuthenticated: false, can: () => false};
        const {unmount: u0} = render(<AssistantWidget portal="ADMIN"/>);
        expect(document.body.textContent).toBe('');
        u0();

        // 2. Corrupted JSON in sessionStorage + valid corner in localStorage + sending message recovery
        state.auth = {user: {id: 7, username: 'admin1', fullName: ''}, isAuthenticated: true, can: () => true};
        sessionStorage.setItem('uav_assistant_history:ADMIN:7', '{bad-json');
        sessionStorage.setItem('uav_assistant_thread:ADMIN:7', '42');
        localStorage.setItem('uav_assistant_corner', 'tl');
        localStorage.setItem('uav_assistant_expanded', '1');
        const {unmount: u1} = render(<AssistantWidget portal="ADMIN"/>);
        u1();

        // 3. Valid array with sending message + non-array JSON + saveHistory quota fallback
        sessionStorage.setItem(
            'uav_assistant_history:CUSTOMER:anon',
            JSON.stringify([
                {role: 'user', content: 'prev', at: 1, clientKey: 'k-prev', status: 'sending', images: [{kind: 'image', name: 'a.png', src: 's', thumb: 't'}]},
                {role: 'assistant', content: 'ans', at: 2},
                {role: 'other', content: 'skip'},
            ]),
        );
        state.auth = {user: {}, isAuthenticated: true, can: () => true};
        const origSetItem = Storage.prototype.setItem;
        let throwOnce = true;
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
            if (this === sessionStorage && throwOnce) {
                throwOnce = false;
                throw new Error('QuotaExceeded');
            }
            return origSetItem.call(this, k, v);
        });

        render(<AssistantWidget portal="CUSTOMER"/>);
        // Open via launcher button
        fireEvent.click(screen.getByRole('button', {name: 'admin.assistant.open'}));
        const dialog = screen.getByRole('dialog');

        // Drag over, drag leave (on self vs child), drop non-media then drop image with callbacks
        fireEvent.dragOver(dialog);
        fireEvent.dragLeave(dialog);

        state.triggerAttachCallbacks = true;
        state.readAttachmentsResult = [{id: 'att-1', kind: 'image', name: 'pic.png', src: 'data:x', thumb: 'data:t', data: 'abc'}];
        const imgFile = new File(['x'], 'pic.png', {type: 'image/png'});
        const txtFile = new File(['x'], 'doc.txt', {type: 'text/plain'});
        await act(async () => {
            fireEvent.drop(dialog, {dataTransfer: {files: [txtFile]}});
        });
        await act(async () => {
            fireEvent.drop(dialog, {dataTransfer: {files: [imgFile]}});
        });
        expect(toastMock.error).toHaveBeenCalled();

        // Remove attachment button if rendered, or submit attachment-only message
        const form = dialog.querySelector('form');
        if (form) fireEvent.submit(form);
        expect(state.chatMutate).toHaveBeenCalled();

        // Trigger onSuccess without conversationId, then with conversationId
        act(() => {
            state.chatOptions?.onSuccess?.({reply: 'Done'});
        });

        // Submit another message and trigger onError with ApiError (known + unknown code) and generic Error
        const textarea = dialog.querySelector('textarea')!;
        fireEvent.change(textarea, {target: {value: 'hello'}});
        if (form) fireEvent.submit(form);
        act(() => {
            state.chatOptions?.onError?.(new ApiError(500, 'Err', 'boom', '/chat', 'RATE_LIMIT'));
        });
        state.translateUnknownError = true;
        act(() => {
            state.chatOptions?.onError?.(new ApiError(500, 'Err', 'boom', '/chat', 'UNKNOWN_CODE'));
            state.chatOptions?.onError?.(new Error('plain'));
        });

        // Retry failed message
        const retryBtns = screen.queryAllByRole('button').filter(b => b.textContent?.includes('retry') || b.getAttribute('aria-label')?.includes('retry'));
        if (retryBtns[0]) fireEvent.click(retryBtns[0]);

        // Toggle expand twice (to hit v ? '0' : '1' both branches) and close via Escape + OPEN_ASSISTANT_WIDGET_EVENT
        const expandBtn = screen.getAllByRole('button').find(b => b.getAttribute('aria-label')?.includes('collapse') || b.getAttribute('aria-label')?.includes('expand'));
        if (expandBtn) {
            fireEvent.click(expandBtn);
            fireEvent.click(expandBtn);
        }
        fireEvent.keyDown(dialog, {key: 'Escape'});
        expect(screen.queryByRole('dialog')).toBeNull();

        act(() => {
            window.dispatchEvent(new Event(OPEN_ASSISTANT_WIDGET_EVENT));
        });
        expect(screen.getByRole('dialog')).toBeTruthy();

        // Disabled assistant dragOver early return
        state.infoQuery = {isPending: false, data: {enabled: false, modes: []}};
        fireEvent.dragOver(screen.getByRole('dialog'));
    });

    it('covers storage getItem throwing during loadConversation and loadHistory + remove attachment', async () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        state.readAttachmentsResult = [{id: 'att-2', kind: 'video', name: 'v.mp4', src: 's', thumb: 't', data: 'd'}];
        render(<AssistantWidget portal="ADMIN" hideLauncher/>);
        act(() => {
            window.dispatchEvent(new Event(OPEN_ASSISTANT_WIDGET_EVENT));
        });
        const dialog = screen.getByRole('dialog');
        const vidFile = new File(['v'], 'v.mp4', {type: 'video/mp4'});
        await act(async () => {
            fireEvent.drop(dialog, {dataTransfer: {files: [vidFile]}});
        });
        // Click remove attachment button
        const removeBtn = screen.getAllByRole('button').find(b => b.getAttribute('aria-label')?.includes('v.mp4') || b.getAttribute('aria-label')?.includes('remove'));
        if (removeBtn) fireEvent.click(removeBtn);
    });
});

describe('AssistantSettingsSection branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.translateUnknownError = false;
        state.saveRouterPending = false;
        state.saveRouterError = null;
        state.routerStatusQuery = {isFetching: false, refetch: vi.fn(), data: undefined};
        state.routerSettingsQuery = {isPending: false, isError: false, error: null, refetch: vi.fn(), data: undefined};
    });
    afterEach(cleanup);

    const baseSettings: AiRouterSettings = {
        version: 1,
        baseUrl: 'https://router.example/v1',
        apiKeyConfigured: true,
        apiKeyHint: '9999',
        enabled: true,
        mode1Label: 'Fast',
        mode1Model: 'gpt-4o-mini',
        mode2Label: 'Deep',
        mode2Model: 'claude-3-7',
        systemPrompt: 'Be helpful',
        updatedBy: 'admin1',
    };

    it('covers status strip offline/error/keyInvalid/keyMissing, form edits, field errors, save error variants, and disconnect', async () => {
        const qc = new QueryClient();
        // 1. Offline status with error + unconfigured key + disabled
        state.routerSettingsQuery.data = {...baseSettings, apiKeyConfigured: false, apiKeyHint: null, enabled: false, updatedBy: null};
        state.routerStatusQuery.data = {reachable: false, authenticated: false, latencyMs: null, models: [], error: 'HTTP_502'};
        const {rerender} = render(
            <QueryClientProvider client={qc}>
                <AssistantSettingsSection/>
            </QueryClientProvider>,
        );
        expect(screen.getByText('admin.aiRouter.offline')).toBeTruthy();
        expect(screen.getByText('admin.aiRouter.keyMissing')).toBeTruthy();

        // Click recheck button
        fireEvent.click(screen.getByRole('button', {name: /recheck/}));
        expect(state.routerStatusQuery.refetch).toHaveBeenCalled();

        // 2. Configured key, unauthenticated, unknown error code fallback, and fieldErrors (both CODE and plain text)
        state.translateUnknownError = true;
        state.routerSettingsQuery.data = {...baseSettings, version: 2, apiKeyHint: null};
        state.routerStatusQuery.data = {reachable: true, authenticated: false, latencyMs: 120, models: ['m-a', 'm-b'], error: null};
        state.saveRouterError = new ApiError(400, 'BadRequest', 'Invalid', '/ai-router', 'BAD_KEY', {
            baseUrl: 'INVALID_URL',
            apiKey: 'Plain api key error',
            mode1Label: 'MODE_REQUIRED',
            mode1Model: 'Model invalid',
            systemPrompt: 'Too long',
        });
        rerender(
            <QueryClientProvider client={qc}>
                <AssistantSettingsSection/>
            </QueryClientProvider>,
        );
        expect(screen.getByText('admin.aiRouter.keyInvalid')).toBeTruthy();
        expect(screen.getByText('Plain api key error')).toBeTruthy();

        // Edit every input & textarea & checkbox
        const inputs = Array.from(document.querySelectorAll('input'));
        fireEvent.change(inputs[0], {target: {value: 'https://new.example'}}); // baseUrl
        fireEvent.change(inputs[1], {target: {value: 'sk-secret'}}); // apiKey
        fireEvent.click(inputs[2]); // enabled checkbox
        fireEvent.change(inputs[3], {target: {value: 'Fast2'}}); // mode1Label
        fireEvent.change(inputs[4], {target: {value: 'm-a'}}); // mode1Model
        fireEvent.change(inputs[5], {target: {value: 'Deep2'}}); // mode2Label
        fireEvent.change(inputs[6], {target: {value: 'm-b'}}); // mode2Model
        const ta = document.querySelector('textarea')!;
        fireEvent.change(ta, {target: {value: 'New prompt'}});

        // Submit form and trigger onError branches (ApiError with code, Error without code, non-Error)
        fireEvent.submit(document.querySelector('form')!);
        expect(state.saveRouterMutate).toHaveBeenCalled();
        act(() => {
            state.saveRouterOptions?.onError?.(new ApiError(500, 'Err', 'bad', '/x', 'ROUTER_DOWN'));
            state.saveRouterOptions?.onError?.(new Error('network fail'));
            state.saveRouterOptions?.onError?.('raw-error');
            state.saveRouterOptions?.onSuccess?.();
        });
        expect(toastMock.error).toHaveBeenCalledTimes(3);
        expect(toastMock.success).toHaveBeenCalled();

        // Disconnect cancelled then confirmed
        confirmMock.mockResolvedValueOnce(false);
        fireEvent.click(screen.getByRole('button', {name: /disconnect/}));
        await waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(1));

        confirmMock.mockResolvedValueOnce(true);
        fireEvent.click(screen.getByRole('button', {name: /disconnect/}));
        await waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(2));

        // Saving pending state
        state.saveRouterPending = true;
        rerender(
            <QueryClientProvider client={qc}>
                <AssistantSettingsSection/>
            </QueryClientProvider>,
        );
        expect(screen.getByText('admin.aiRouter.saving')).toBeTruthy();
    });
});
