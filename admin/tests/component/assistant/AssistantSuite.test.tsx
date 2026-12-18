// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AssistantWidget} from '@/components/assistant/widget/AssistantWidget';
import {ChatMessages} from '@/components/assistant/widget/ChatMessages';
import {AssistantSettingsSection} from '@/components/assistant/console/AssistantSettingsSection';
import {AssistantConversations} from '@/components/assistant/console/AssistantConversations';
import AdminRouterConsole, {AdminAiConversationsWorkspace, consoleUrl} from '@/components/assistant/console/AdminRouterConsole';
import {OPEN_ASSISTANT_WIDGET_EVENT} from '@/components/shared/UnifiedFloatingLauncher';

const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn(), info: vi.fn()}));
const confirmMock = vi.hoisted(() => vi.fn(async () => true));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));
vi.mock('@/components/layout/AdminPage', () => ({
    AdminPage: ({children}: {children: ReactNode}) => <div data-testid="admin-page">{children}</div>,
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, username: 'admin1', fullName: 'Admin One', role: 'ROLE_ADMIN'},
        isAuthenticated: true,
        permissionsReady: true,
        can: () => true,
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatDate: (v: string) => v,
        formatNumber: (v: number) => String(v),
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastMock.success(...a),
        error: (...a: unknown[]) => toastMock.error(...a),
        info: (...a: unknown[]) => toastMock.info(...a),
    },
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (...a: unknown[]) => confirmMock(...a),
}));
vi.mock('@/utils/attachments', () => ({
    MAX_ATTACHMENTS: 4,
    FRAMES_PER_VIDEO: 2,
    imageAttachment: vi.fn(async (file: File) => ({
        id: `att-${file.name}`,
        kind: 'IMAGE' as const,
        name: file.name,
        src: 'data:image/png;base64,AAA',
        thumb: 'data:image/png;base64,AAA',
        data: 'data:image/png;base64,AAA',
    })),
    videoAttachments: vi.fn(async (file: File) => [{
        id: `vid-${file.name}`,
        kind: 'VIDEO_FRAME' as const,
        name: file.name,
        src: 'data:image/png;base64,BBB',
        thumb: 'data:image/png;base64,BBB',
        data: 'data:image/png;base64,BBB',
    }]),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('Assistant Components Suite', () => {
    let qc: QueryClient;
    const renderQ = (ui: ReactNode) => render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
        localStorage.clear();
        sessionStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-ast';
        toastMock.success.mockReset();
        toastMock.error.mockReset();
        toastMock.info.mockReset();
        confirmMock.mockReset().mockResolvedValue(true);
        Element.prototype.scrollTo = vi.fn();
        HTMLElement.prototype.setPointerCapture = vi.fn();
        HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
            this.open = true;
        };
        HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
            this.open = false;
        };
        vi.stubGlobal('matchMedia', vi.fn().mockImplementation(() => ({
            matches: false,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        })));
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('AssistantWidget opens via launcher & custom event, drags launcher, switches modes, sends/fails/retries, attaches & clears', async () => {
        let failChat = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            if (path.endsWith('/assistant')) {
                return json({
                    enabled: true,
                    modes: [
                        {mode: 1, label: 'Fast', model: 'gpt-4o-mini'},
                        {mode: 2, label: 'Deep', model: 'claude-3-5'},
                    ],
                });
            }
            if (path.includes('/assistant/chat') && init.method === 'POST') {
                if (failChat) return json({code: 'RATE_LIMITED', message: 'Slow down'}, 429);
                return json({reply: 'Mission status is nominal.', conversationId: 77});
            }
            return json({});
        }));

        renderQ(<AssistantWidget portal="ADMIN" />);

        // Drag launcher to test AssistantWidgetLauncher pointer handlers
        const launcher = screen.getByRole('button', {name: 'admin.assistant.open'});
        fireEvent.pointerDown(launcher, {button: 0, clientX: 500, clientY: 500, pointerId: 1});
        fireEvent.pointerMove(launcher, {clientX: 100, clientY: 100});
        fireEvent.pointerUp(launcher);
        fireEvent.click(launcher); // Suppressed immediately after drag

        // Open via custom event
        act(() => {
            window.dispatchEvent(new CustomEvent(OPEN_ASSISTANT_WIDGET_EVENT));
        });
        expect(screen.getByRole('dialog', {name: 'admin.assistant.title'})).toBeTruthy();

        await waitFor(() => expect(screen.getByRole('radio', {name: 'Deep'})).toBeTruthy());
        fireEvent.click(screen.getByRole('radio', {name: 'Deep'}));

        // Attach an image file
        const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
        fireEvent.change(fileInput, {target: {files: [new File(['img'], 'drone.png', {type: 'image/png'})]}});
        await waitFor(() => expect(screen.getByRole('button', {name: /admin\.assistant\.removeAttachment/})).toBeTruthy());

        // Send a message -> succeeds
        const textarea = screen.getByLabelText('admin.assistant.input');
        fireEvent.change(textarea, {target: {value: 'Check fleet status'}});
        fireEvent.keyDown(textarea, {key: 'Enter', shiftKey: false});
        await waitFor(() => expect(screen.getByText('Mission status is nominal.')).toBeTruthy());

        // Send failing message -> click retry -> succeeds
        failChat = true;
        fireEvent.change(textarea, {target: {value: 'Second question'}});
        fireEvent.click(screen.getByRole('button', {name: 'admin.assistant.send'}));
        await waitFor(() => expect(screen.getByText(/Không gửi được · Thử lại/)).toBeTruthy());

        failChat = false;
        fireEvent.click(screen.getByText(/Không gửi được · Thử lại/));
        await waitFor(() => expect(screen.getAllByText('Mission status is nominal.').length).toBe(2));

        // Expand, clear, and Escape close
        fireEvent.click(screen.getByRole('button', {name: /admin\.assistant\.expand|admin\.assistant\.collapse/}));
        fireEvent.click(screen.getByRole('button', {name: 'admin.assistant.clear'}));
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('ChatMessages renders images, video frames, statuses, and opens/navigates ImageViewer', () => {
        const retry = vi.fn();
        const now = Date.now();
        render(
            <ChatMessages
                onRetryMessage={retry}
                messages={[
                    {
                        role: 'user',
                        content: 'Look at these',
                        at: now - 86_400_000,
                        clientKey: 'u1',
                        status: 'seen',
                        images: [
                            {kind: 'IMAGE', name: 'img1.png', src: 'data:image/png;base64,1', thumb: 'data:image/png;base64,1'},
                            {kind: 'VIDEO_FRAME', name: 'clip.mp4 · 0:02', src: 'data:image/png;base64,2', thumb: 'data:image/png;base64,2'},
                        ],
                    },
                    {role: 'assistant', content: 'Looks clear', at: now, note: 'gpt-4o · 120ms'},
                    {role: 'user', content: 'Pending', at: now, clientKey: 'u2', status: 'sending'},
                    {role: 'user', content: 'Failed', at: now, clientKey: 'u3', status: 'failed'},
                ]}
            />,
        );

        const imgBtns = screen.getAllByRole('button', {name: 'admin.assistant.viewImage'});
        fireEvent.click(imgBtns[0]);
        expect(screen.getByRole('dialog', {name: 'admin.assistant.viewImage'})).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'admin.assistant.nextImage'}));
        fireEvent.click(screen.getByRole('button', {name: 'admin.assistant.prevImage'}));
        fireEvent.keyDown(window, {key: 'ArrowRight'});
        fireEvent.keyDown(window, {key: 'ArrowLeft'});
        fireEvent.click(screen.getByRole('button', {name: 'admin.assistant.close'}));

        fireEvent.click(screen.getByText(/Không gửi được · Thử lại/));
        expect(retry).toHaveBeenCalledWith('u3');
    });

    it('AssistantSettingsSection, AssistantConversations, and AdminRouterConsole load, save, inspect, and delete', async () => {
        expect(consoleUrl('http://router:3000/v1/')).toBe('http://router:3000/dashboard');
        const SETTINGS_MOCK = {
            baseUrl: 'http://router.local:4000/v1',
            apiKeyConfigured: true,
            apiKeyHint: '9988',
            enabled: true,
            mode1Label: 'Nhanh',
            mode1Model: 'gpt-4o-mini',
            mode2Label: 'Chuyên sâu',
            mode2Model: 'claude-3-5',
            systemPrompt: 'Be helpful',
            version: 1,
            updatedBy: 'admin1',
        };
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            const method = init.method ?? 'GET';
            if (path.endsWith('/ai-router') && method === 'GET') {
                return json(SETTINGS_MOCK);
            }
            if (path.endsWith('/ai-router') && (method === 'PUT' || method === 'PATCH')) {
                return json({...SETTINGS_MOCK, version: 2});
            }
            if (path.includes('/ai-router/status')) {
                return json({reachable: true, authenticated: true, latencyMs: 42, models: ['gpt-4o-mini', 'claude-3-5']});
            }
            if (path.includes('/conversations/101') && method === 'GET') {
                return json({
                    conversation: {
                        id: 101, username: 'pilot1', fullName: 'Pilot One', portal: 'OPERATIONS',
                        title: 'Weather briefing', messageCount: 2, totalTokens: 320,
                        createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:01:00Z',
                    },
                    messages: [
                        {role: 'user', content: 'Wind speed?', createdAt: '2026-01-01T00:00:00Z', attachments: []},
                        {role: 'assistant', content: '5 m/s', createdAt: '2026-01-01T00:01:00Z', attachments: [], model: 'gpt-4o-mini', latencyMs: 85},
                    ],
                });
            }
            if (path.includes('/conversations/101') && method === 'DELETE') {
                return json({ok: true});
            }
            if (path.includes('/conversations')) {
                return json({
                    content: [{
                        id: 101, username: 'pilot1', fullName: 'Pilot One', portal: 'OPERATIONS',
                        title: 'Weather briefing', messageCount: 2, totalTokens: 320,
                        createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:01:00Z',
                    }],
                    totalPages: 1,
                    totalElements: 1,
                });
            }
            return json({});
        }));

        renderQ(
            <div>
                <AssistantSettingsSection />
                <AssistantConversations />
                <AdminRouterConsole />
                <AdminAiConversationsWorkspace />
            </div>,
        );

        await waitFor(() => expect(screen.getAllByText('Weather briefing').length).toBeGreaterThan(0));
        expect(screen.getByTitle('admin.aiRouter.frameTitle')).toBeTruthy();

        // Save settings & disconnect
        fireEvent.click(screen.getByRole('button', {name: 'admin.aiRouter.save'}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('admin.aiRouter.saved'));

        fireEvent.click(screen.getByRole('button', {name: 'admin.aiRouter.disconnect'}));
        await waitFor(() => expect(confirmMock).toHaveBeenCalled());

        // Switch AdminRouterConsole tab to chats
        fireEvent.click(screen.getByRole('tab', {name: 'admin.aiRouter.tab.chats'}));

        // Open conversation drawer and delete
        fireEvent.click(screen.getAllByRole('button', {name: 'Weather briefing'})[0]);
        await waitFor(() => expect(screen.getByText('Wind speed?')).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: 'admin.assistantChats.delete'}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('admin.assistantChats.deleted'));
    });
});
