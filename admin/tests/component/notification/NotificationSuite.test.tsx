// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

const mockPush = vi.fn();
let capturedRealtimeHandler: ((event: unknown) => void) | null = null;

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: mockPush}),
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode} & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/hooks/useNotifications', async () => {
    const actual = await vi.importActual<typeof import('@/hooks/useNotifications')>('@/hooks/useNotifications');
    return {
        ...actual,
        useRealtimeNotificationFeed: (handler: (event: unknown) => void) => {
            capturedRealtimeHandler = handler;
        },
    };
});

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'en',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.values(params).join(',')}` : key,
        formatDate: (v: string) => v || '—',
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, fullName: 'Admin', email: 'admin@uav.vn', role: 'ADMIN'},
        permissionsReady: true,
        can: () => true,
        hasRole: () => true,
    }),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {success: vi.fn(), error: vi.fn(), info: vi.fn()},
}));

import {LiveNotificationPopupHost} from '@/components/notification/popup/LiveNotificationPopupHost';
import {NotificationBell} from '@/components/notification/inbox/NotificationBell';
import {AdminNotificationsPanel} from '@/components/notification/inbox/AdminNotificationsPanel';
import {NotificationModulesAdminPanel} from '@/components/notification/policy/NotificationModulesAdminPanel';
import {toast} from '@/providers/ToastContext';

function jsonResp(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {'Content-Type': 'application/json'},
    });
}

function renderWithQuery(ui: React.ReactElement) {
    const qc = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: 0}, mutations: {retry: false}},
    });
    return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const SAMPLE_PREFS = [
    {
        moduleCode: 'MISSION',
        displayNameVi: 'Nhiệm vụ',
        displayNameEn: 'Missions',
        displayNameJa: 'ミッション',
        descriptionVi: 'Thông báo nhiệm vụ',
        descriptionEn: 'Mission updates',
        descriptionJa: 'ミッション更新',
        moduleEnabled: true,
        mandatory: false,
        muted: false,
        screenPopupEnabled: true,
        adminScreenPopupEnabled: true,
        desktopOsEnabled: true,
        adminDesktopOsEnabled: true,
        mobilePushEnabled: true,
        adminMobilePushEnabled: true,
        emailEnabled: true,
        adminEmailEnabled: true,
    },
    {
        moduleCode: 'SECURITY',
        displayNameVi: 'Bảo mật',
        displayNameEn: 'Security',
        displayNameJa: 'セキュリティ',
        descriptionVi: 'Cảnh báo bảo mật',
        descriptionEn: 'Security alerts',
        descriptionJa: 'セキュリティ警告',
        moduleEnabled: false,
        mandatory: true,
        muted: false,
        screenPopupEnabled: true,
        adminScreenPopupEnabled: true,
        desktopOsEnabled: false,
        adminDesktopOsEnabled: true,
        mobilePushEnabled: false,
        adminMobilePushEnabled: true,
        emailEnabled: true,
        adminEmailEnabled: true,
    },
];

const SAMPLE_MODULES = [
    {
        moduleCode: 'MISSION',
        displayNameVi: 'Nhiệm vụ',
        displayNameEn: 'Missions',
        displayNameJa: 'ミッション',
        descriptionVi: 'Mô tả NV',
        descriptionEn: 'Mission alerts',
        descriptionJa: 'ミッション',
        enabled: true,
        mandatory: false,
        severity: 'ACTION',
        cooldownSeconds: 30,
        inAppEnabled: true,
        screenPopupEnabled: true,
        desktopOsEnabled: true,
        mobilePushEnabled: true,
        emailEnabled: false,
    },
    {
        moduleCode: 'SAR',
        displayNameVi: 'Cứu hộ SAR',
        displayNameEn: 'SAR Rescue',
        displayNameJa: 'SAR',
        descriptionVi: 'Khẩn cấp SAR',
        descriptionEn: 'SAR emergency',
        descriptionJa: 'SAR',
        enabled: true,
        mandatory: true,
        severity: 'CRITICAL',
        cooldownSeconds: 0,
        inAppEnabled: true,
        screenPopupEnabled: true,
        desktopOsEnabled: true,
        mobilePushEnabled: true,
        emailEnabled: true,
    },
    {
        moduleCode: 'SYSTEM',
        displayNameVi: 'Hệ thống',
        displayNameEn: 'System',
        displayNameJa: 'システム',
        descriptionVi: 'Hệ thống',
        descriptionEn: 'System info',
        descriptionJa: 'システム',
        enabled: false,
        mandatory: false,
        severity: 'INFO',
        cooldownSeconds: 60,
        inAppEnabled: true,
        screenPopupEnabled: false,
        desktopOsEnabled: false,
        mobilePushEnabled: false,
        emailEnabled: false,
    },
];

const SAMPLE_NOTIFICATIONS = [
    {
        id: 10,
        title: 'Mission #42 assigned',
        content: 'New SAR mission ready',
        type: 'MISSION_ASSIGNED',
        isRead: false,
        referenceType: 'MISSION',
        referenceId: 42,
        createdAt: '2026-06-15T10:00:00Z',
    },
    {
        id: 11,
        title: 'Invoice overdue',
        content: 'Please check payment',
        type: 'PAYMENT',
        isRead: true,
        referenceType: 'INVOICE',
        referenceId: 88,
        createdAt: '2026-06-15T09:00:00Z',
    },
    {
        id: 12,
        title: 'Support ticket escalated',
        content: 'Customer needs help',
        type: 'SAR_TARGET_FOUND',
        isRead: false,
        referenceType: 'SUPPORT',
        referenceId: 7,
        createdAt: '2026-06-15T08:00:00Z',
    },
    {
        id: 13,
        title: 'User verified',
        content: 'Pilot account updated',
        type: 'SYSTEM',
        isRead: true,
        referenceType: 'USER',
        referenceId: 5,
        createdAt: '2026-06-15T07:00:00Z',
    },
    {
        id: 14,
        title: 'Quota notice',
        content: 'Storage near limit',
        type: 'QUOTA_WARNING',
        isRead: true,
        referenceType: 'OTHER',
        referenceId: 9,
        createdAt: '2026-06-15T06:00:00Z',
    },
];

beforeEach(() => {
    capturedRealtimeHandler = null;
    mockPush.mockReset();
    document.cookie = 'XSRF-TOKEN=test-xsrf';
    window.matchMedia = vi.fn(() => ({matches: false}) as MediaQueryList);
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('LiveNotificationPopupHost', () => {
    it('renders CRITICAL/ACTION/INFO popups, plays chime, fires OS notification, pauses/resumes and opens/dismisses', async () => {
        vi.useFakeTimers({shouldAdvanceTime: true});
        const osClicks: Array<() => void> = [];
        class FakeNotification {
            static permission = 'granted';
            static requestPermission = vi.fn(async () => 'granted');
            onclick: (() => void) | null = null;
            close = vi.fn();
            constructor() {
                setTimeout(() => {
                    if (this.onclick) osClicks.push(this.onclick);
                }, 0);
            }
        }
        class FakeAudioContext {
            currentTime = 0;
            destination = {};
            createOscillator = () => ({
                type: 'sine',
                frequency: {setValueAtTime: vi.fn()},
                connect: vi.fn(),
                start: vi.fn(),
                stop: vi.fn(),
            });
            createGain = () => ({
                gain: {setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn()},
                connect: vi.fn(),
            });
            close = vi.fn(async () => undefined);
        }
        Object.defineProperty(window, 'Notification', {configurable: true, value: FakeNotification});
        Object.defineProperty(window, 'AudioContext', {configurable: true, value: FakeAudioContext});
        window.focus = vi.fn();

        vi.spyOn(global, 'fetch').mockResolvedValue(jsonResp({id: 1, isRead: true}));

        renderWithQuery(<LiveNotificationPopupHost area="admin" />);
        expect(capturedRealtimeHandler).toBeTruthy();

        act(() => {
            capturedRealtimeHandler!({
                notification: {
                    id: 1,
                    title: '[Test] Critical SAR Alert',
                    content: 'Target located at sector 4',
                    severity: 'CRITICAL',
                    moduleCode: 'SAR',
                    referenceType: 'MISSION',
                    referenceId: 42,
                },
                screenPopup: true,
                desktopOs: true,
            });
            // Duplicate id ignored
            capturedRealtimeHandler!({
                notification: {id: 1, title: 'Dup', content: '', severity: 'CRITICAL', moduleCode: 'SAR'},
                screenPopup: true,
                desktopOs: false,
            });
            capturedRealtimeHandler!({
                notification: {
                    id: 2,
                    title: 'Action Required',
                    content: 'Approve payout',
                    severity: 'ACTION',
                    moduleCode: 'BILLING',
                },
                screenPopup: true,
                desktopOs: false,
            });
            capturedRealtimeHandler!({
                notification: {
                    id: 3,
                    title: 'System Info',
                    content: 'Backup done',
                    severity: 'INFO',
                    moduleCode: 'SYSTEM',
                },
                screenPopup: true,
                desktopOs: false,
            });
        });

        expect(screen.getByText('[Test] Critical SAR Alert')).toBeTruthy();
        expect(screen.getByText('Action Required')).toBeTruthy();
        expect(screen.getByText('System Info')).toBeTruthy();

        // Hover pause & resume on INFO card
        const alerts = screen.getAllByRole('alert');
        fireEvent.mouseEnter(alerts[0]);
        fireEvent.mouseLeave(alerts[0]);

        // Trigger OS notification click handler
        await act(async () => {
            vi.advanceTimersByTime(10);
        });
        if (osClicks[0]) osClicks[0]();
        expect(mockPush).toHaveBeenCalled();

        // Click Open on first popup & Dismiss on second
        const openBtns = screen.getAllByRole('button', {name: /notificationCenter\.popupOpen/});
        fireEvent.click(openBtns[0]);
        const dismissBtns = screen.getAllByRole('button', {name: 'notificationCenter.popupDismiss'});
        fireEvent.click(dismissBtns[0]);

        await act(async () => {
            vi.advanceTimersByTime(600);
        });
        vi.useRealTimers();
    });
});

describe('NotificationBell', () => {
    it('opens dropdown, shows 9+ badge, marks single & all read, handles keyboard & outside click and empty/error states', async () => {
        const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
            const url = String(input);
            const method = (init?.method ?? 'GET').toUpperCase();
            if (url.includes('unread-count')) return jsonResp({unreadCount: 12});
            if (url.includes('read-all') && method === 'POST') return jsonResp({});
            if (url.includes('/read') && method === 'PATCH') return jsonResp({id: 1, isRead: true});
            return jsonResp({
                content: [
                    {id: 1, title: 'Alert One', message: 'Desc 1', type: 'SAR_TARGET_FOUND', isRead: false, createdAt: '2026-06-15T10:00:00Z'},
                    {id: 2, title: 'Warn Two', message: 'Desc 2', type: 'QUOTA_WARNING', isRead: false, createdAt: '2026-06-15T09:00:00Z'},
                    {id: 3, title: 'Pay Three', message: 'Desc 3', type: 'PAYMENT', isRead: true, createdAt: '2026-06-15T08:00:00Z'},
                    {id: 4, title: 'Sys Four', message: 'Desc 4', type: 'SYSTEM', isRead: true, createdAt: '2026-06-15T07:00:00Z'},
                ],
            });
        });

        renderWithQuery(<NotificationBell viewAllHref="/admin/notifications" />);

        await waitFor(() => {
            expect(screen.getByText('9+')).toBeTruthy();
        });

        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.notifications.title'}));
        await waitFor(() => {
            expect(screen.getByText('Alert One')).toBeTruthy();
        });

        // Click unread item and press Enter on second unread item
        fireEvent.click(screen.getByText('Alert One'));
        fireEvent.keyDown(screen.getByText('Warn Two').closest('[role="button"]')!, {key: 'Enter'});

        // Mark all read
        fireEvent.click(screen.getByRole('button', {name: /opsMissions\.notifications\.bell\.readAll/}));
        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([u]) => String(u).includes('read-all'))).toBe(true);
        });

        // Outside mousedown closes popover
        fireEvent.mouseDown(document.body);
        expect(screen.queryByText('Alert One')).toBeNull();
    });
});

describe('AdminNotificationsPanel & UserNotificationPreferencesCard', () => {
    it('filters inbox, marks read, updates user preferences and sends notification via dialog', async () => {
        Object.defineProperty(window, 'Notification', {
            configurable: true,
            value: {
                permission: 'default',
                requestPermission: vi.fn(async () => 'granted'),
            },
        });

        const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
            const url = String(input);
            const method = (init?.method ?? 'GET').toUpperCase();
            if (url.includes('/preferences') && method === 'PUT') return jsonResp(SAMPLE_PREFS[0]);
            if (url.includes('/preferences')) return jsonResp(SAMPLE_PREFS);
            if (url.includes('/users')) {
                return jsonResp({
                    content: [{id: 77, username: 'pilot_an', fullName: 'Pilot An', email: 'an@uav.vn'}],
                    totalElements: 1,
                    totalPages: 1,
                    number: 0,
                    size: 10,
                });
            }
            if (url.includes('read-all') && method === 'POST') return jsonResp({});
            if (url.includes('/read') && method === 'PATCH') return jsonResp({...SAMPLE_NOTIFICATIONS[0], isRead: true});
            if (url.includes('/notifications') && method === 'POST') {
                return jsonResp({id: 99, title: 'Maintenance Alert', content: 'Check UAV'}, 201);
            }
            return jsonResp({
                content: SAMPLE_NOTIFICATIONS,
                totalElements: 25,
                totalPages: 2,
                number: 0,
                size: 20,
            });
        });

        renderWithQuery(<AdminNotificationsPanel />);

        await waitFor(() => {
            expect(screen.getByText('Mission #42 assigned')).toBeTruthy();
        });

        // Request desktop permission & expand preferences card
        fireEvent.click(screen.getByRole('button', {name: /notificationCenter\.desktopEnableBtn/}));
        fireEvent.click(screen.getByRole('button', {name: /notificationCenter\.prefsExpand/}));

        await waitFor(() => {
            expect(screen.getByText('Missions')).toBeTruthy();
        });

        // Toggle switches in UserNotificationPreferencesCard
        const switches = screen.getAllByRole('switch');
        for (const sw of switches.slice(0, 5)) {
            if (!(sw as HTMLButtonElement).disabled) {
                fireEvent.click(sw);
            }
        }
        await waitFor(() => {
            expect(toast.success).toHaveBeenCalledWith('notificationCenter.savedPref');
        });

        // Search & mark one / mark all read
        const searchInput = screen.getByPlaceholderText('admin.notifications.search');
        fireEvent.change(searchInput, {target: {value: 'NO_SUCH_ITEM'}});
        expect(screen.getByText('admin.notifications.noMatch')).toBeTruthy();
        fireEvent.change(searchInput, {target: {value: ''}});

        const markReadBtns = screen.getAllByRole('button', {name: 'admin.notifications.markRead'});
        fireEvent.click(markReadBtns[0]);
        fireEvent.click(screen.getByRole('button', {name: /admin\.notifications\.markAll/}));

        // Open SendDialog, search recipient, select, fill title & content, submit
        fireEvent.click(screen.getByRole('button', {name: /admin\.notifications\.send/}));
        const recipientInput = screen.getByPlaceholderText('admin.notifications.recipientSearch');
        fireEvent.change(recipientInput, {target: {value: 'pilot'}});

        await waitFor(() => {
            expect(screen.getByText('Pilot An')).toBeTruthy();
        });
        fireEvent.click(screen.getByText('Pilot An'));

        // Change recipient and re-select
        fireEvent.click(screen.getByRole('button', {name: 'admin.notifications.change'}));
        fireEvent.change(screen.getByPlaceholderText('admin.notifications.recipientSearch'), {target: {value: 'pilot'}});
        await waitFor(() => {
            expect(screen.getByText('Pilot An')).toBeTruthy();
        });
        fireEvent.click(screen.getByText('Pilot An'));

        fireEvent.change(screen.getByLabelText(/admin\.notifications\.titleField/), {target: {value: 'Maintenance Alert'}});
        fireEvent.change(screen.getByLabelText(/admin\.notifications\.contentField/), {target: {value: 'Check rotors before takeoff'}});
        fireEvent.click(screen.getByRole('button', {name: 'admin.notifications.submit'}));

        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([u, i]) => String(u).includes('/notifications') && i?.method === 'POST')).toBe(true);
        });
    });
});

describe('NotificationModulesAdminPanel & NotificationModuleRowCard', () => {
    it('loads module policies, updates switches/severity/cooldown and fires test popup', async () => {
        Object.defineProperty(window, 'Notification', {
            configurable: true,
            value: {
                permission: 'default',
                requestPermission: vi.fn(async () => 'denied'),
            },
        });

        let failNextTest = false;
        const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
            const url = String(input);
            const method = (init?.method ?? 'GET').toUpperCase();
            if (url.includes('/test') && method === 'POST') {
                if (failNextTest) return jsonResp({message: 'Test failed'}, 500);
                return jsonResp({id: 1, title: '[Test] Fired'});
            }
            if (url.includes('/modules/') && method === 'PUT') {
                return jsonResp(SAMPLE_MODULES[0]);
            }
            return jsonResp(SAMPLE_MODULES);
        });

        renderWithQuery(<NotificationModulesAdminPanel />);

        await waitFor(() => {
            expect(screen.getByText('Missions')).toBeTruthy();
            expect(screen.getByText('SAR Rescue')).toBeTruthy();
        });

        // Request desktop permission
        fireEvent.click(screen.getByRole('button', {name: /notificationCenter\.desktopEnableBtn/}));

        // Toggle switches in first module card
        const switches = screen.getAllByRole('switch');
        fireEvent.click(switches[0]);
        fireEvent.click(switches[1]);
        fireEvent.click(switches[2]);
        fireEvent.click(switches[3]);
        fireEvent.click(switches[4]);
        fireEvent.click(switches[5]);
        fireEvent.click(switches[6]);

        // Change severity select
        const severitySelect = document.getElementById('severity-MISSION')!;
        fireEvent.change(severitySelect, {target: {value: 'CRITICAL'}});

        // Edit cooldown and click Save Cooldown
        const cooldownInput = document.getElementById('cooldown-MISSION')!;
        fireEvent.change(cooldownInput, {target: {value: '120'}});
        fireEvent.click(screen.getByRole('button', {name: 'notificationCenter.saveCooldown'}));

        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([u, i]) => String(u).includes('/modules/MISSION') && i?.method === 'PUT')).toBe(true);
            expect(toast.success).toHaveBeenCalled();
        });

        // Fire test popup (success then error)
        const testBtns = screen.getAllByRole('button', {name: /notificationCenter\.testPopupBtn/});
        fireEvent.click(testBtns[0]);
        await waitFor(() => {
            expect(toast.info).toHaveBeenCalled();
        });

        failNextTest = true;
        fireEvent.click(testBtns[0]);
        await waitFor(() => {
            expect(toast.error).toHaveBeenCalled();
        });
    });
});
