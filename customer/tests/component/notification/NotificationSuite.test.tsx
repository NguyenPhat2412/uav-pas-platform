// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import type {IncomingRealtimeNotificationEvent} from '@/hooks/useNotifications';

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    markOneMutate: vi.fn(),
    updatePrefMutate: vi.fn((_args: unknown, opts?: {onSuccess?: () => void}) => opts?.onSuccess?.()),
    toastSuccess: vi.fn(),
    realtimeHandler: null as ((event: IncomingRealtimeNotificationEvent) => void) | null,
    prefsData: [] as unknown[],
    notifState: {
        notifications: [] as Array<{id: number; type: 'ALERT' | 'WARNING' | 'SUCCESS' | 'INFO'; title: string; message: string; isRead: boolean; createdAt: string}>,
        unreadCount: 0,
        loading: false,
        busy: false,
        error: null as string | null,
        reload: vi.fn(),
        markAllRead: vi.fn(),
        markOneRead: vi.fn(),
    },
}));

vi.mock('next/link', () => ({
    default: ({href, children, onClick, className}: {href: string; children: ReactNode; onClick?: () => void; className?: string}) => (
        <a href={href} onClick={onClick} className={className}>{children}</a>
    ),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: mocks.push}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatDate: (v: string) => v.slice(0, 10),
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {success: mocks.toastSuccess, error: vi.fn()},
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/hooks/useNotifications', () => ({
    useNotificationReadActions: () => ({markOne: {mutate: mocks.markOneMutate}}),
    useRealtimeNotificationFeed: (cb: (event: IncomingRealtimeNotificationEvent) => void) => {
        mocks.realtimeHandler = cb;
    },
    useUserNotificationPreferences: () => ({data: mocks.prefsData}),
    useUserNotificationPreferenceActions: () => ({
        updatePreference: {mutate: mocks.updatePrefMutate, isPending: false},
    }),
    useNotifications: () => mocks.notifState,
}));

import {LiveNotificationPopupHost} from '@/components/notification/popup/LiveNotificationPopupHost';
import {UserNotificationPreferencesCard} from '@/components/notification/policy/UserNotificationPreferencesCard';
import CustomerNotificationsPage from '@/components/notification/inbox/CustomerNotificationsPanel';
import {NotificationBell} from '@/components/notification/inbox/NotificationBell';

describe('LiveNotificationPopupHost', () => {
    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.clearAllMocks();
        delete (window as unknown as {AudioContext?: unknown}).AudioContext;
        delete (window as unknown as {Notification?: unknown}).Notification;
    });

    it('renders realtime popups for CRITICAL/ACTION/INFO, plays chime, triggers OS notification, pauses/resumes, opens and dismisses', () => {
        vi.useFakeTimers();

        // Mock WebAudio & Browser Notification
        class FakeAudioContext {
            currentTime = 0;
            destination = {};
            createOscillator() {
                return {type: 'sine', frequency: {setValueAtTime: vi.fn()}, connect: vi.fn(), start: vi.fn(), stop: vi.fn()};
            }
            createGain() {
                return {gain: {setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn()}, connect: vi.fn()};
            }
            close = vi.fn(async () => {});
        }
        (window as unknown as {AudioContext: unknown}).AudioContext = FakeAudioContext;

        const osInstances: Array<{onclick?: () => void; close: ReturnType<typeof vi.fn>}> = [];
        class FakeNotification {
            static permission: NotificationPermission = 'granted';
            onclick?: () => void;
            close = vi.fn();
            constructor() {
                osInstances.push(this);
            }
        }
        (window as unknown as {Notification: unknown}).Notification = FakeNotification;

        render(<LiveNotificationPopupHost area="customer" />);
        expect(mocks.realtimeHandler).toBeTruthy();

        // Fire CRITICAL + desktopOs test notification
        act(() => {
            mocks.realtimeHandler!({
                notification: {id: 1, title: '[Test] Emergency', content: 'Battery low', severity: 'CRITICAL', moduleCode: 'MISSION', actionUrl: '/customer/missions/1'} as never,
                screenPopup: true,
                desktopOs: true,
            });
            // Duplicate id ignored
            mocks.realtimeHandler!({
                notification: {id: 1, title: 'Dup', content: '', severity: 'INFO', moduleCode: 'MISSION'} as never,
                screenPopup: true,
                desktopOs: false,
            });
            // ACTION severity
            mocks.realtimeHandler!({
                notification: {id: 2, title: 'Action Required', content: 'Review', severity: 'ACTION', moduleCode: 'BILLING'} as never,
                screenPopup: true,
                desktopOs: false,
            });
            // INFO severity
            mocks.realtimeHandler!({
                notification: {id: 3, title: 'Info Notice', content: 'Updated', severity: 'INFO', moduleCode: 'SYSTEM'} as never,
                screenPopup: true,
                desktopOs: false,
            });
            // screenPopup false does not add card
            mocks.realtimeHandler!({
                notification: {id: 4, title: 'Silent', content: '', severity: 'INFO', moduleCode: 'SYSTEM'} as never,
                screenPopup: false,
                desktopOs: false,
            });
        });

        // OS notification click handler works
        expect(osInstances.length).toBe(1);
        osInstances[0].onclick?.();
        expect(mocks.markOneMutate).toHaveBeenCalledWith(1);
        expect(mocks.push).toHaveBeenCalled();
        expect(osInstances[0].close).toHaveBeenCalled();

        // Hover pause/resume on ACTION alert
        const alerts = screen.getAllByRole('alert');
        expect(alerts.length).toBe(3);
        fireEvent.mouseEnter(alerts[0]);
        act(() => {
            vi.advanceTimersByTime(1000);
        });
        fireEvent.mouseLeave(alerts[0]);

        // Click open CTA on a popup
        fireEvent.click(screen.getAllByRole('button', {name: /popupOpen/})[0]);
        expect(mocks.push).toHaveBeenCalled();

        // Click dismiss button
        const dismissBtns = screen.getAllByLabelText('notificationCenter.popupDismiss');
        fireEvent.click(dismissBtns[0]);
        act(() => {
            vi.advanceTimersByTime(20_000);
        });
    });
});

describe('UserNotificationPreferencesCard, CustomerNotificationsPanel & NotificationBell', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
        delete (window as unknown as {Notification?: unknown}).Notification;
    });

    it('requests desktop permission and toggles all channel switches in UserNotificationPreferencesCard', async () => {
        const requestPermission = vi.fn(async () => 'granted' as NotificationPermission);
        (window as unknown as {Notification: unknown}).Notification = {
            permission: 'default',
            requestPermission,
        };

        mocks.prefsData = [
            {
                moduleCode: 'MISSION',
                displayNameVi: 'Nhiệm vụ',
                displayNameEn: 'Missions',
                nameVi: 'Nhiệm vụ',
                nameEn: 'Missions',
                descriptionVi: 'Cập nhật nhiệm vụ',
                descriptionEn: 'Mission updates',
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
                nameVi: 'Bảo mật',
                nameEn: 'Security',
                descriptionVi: 'Bắt buộc',
                descriptionEn: 'Mandatory',
                moduleEnabled: false,
                mandatory: true,
                muted: false,
                screenPopupEnabled: true,
                adminScreenPopupEnabled: true,
                desktopOsEnabled: false,
                adminDesktopOsEnabled: false,
                mobilePushEnabled: false,
                adminMobilePushEnabled: false,
                emailEnabled: true,
                adminEmailEnabled: true,
            },
        ];

        render(<UserNotificationPreferencesCard />);
        fireEvent.click(screen.getByRole('button', {name: /desktopEnableBtn/}));
        expect(requestPermission).toHaveBeenCalledTimes(1);

        expect(screen.getByText('Nhiệm vụ')).toBeTruthy();
        expect(screen.getByText('Bảo mật')).toBeTruthy();

        const switches = screen.getAllByRole('switch').filter(el => !(el as HTMLButtonElement).disabled);
        for (const sw of switches) {
            fireEvent.click(sw);
        }
        expect(mocks.updatePrefMutate).toHaveBeenCalledTimes(1);
        expect(mocks.toastSuccess).toHaveBeenCalled();
    });

    it('renders CustomerNotificationsPanel in loading, error, empty, filtered, and interactive states', () => {
        mocks.prefsData = [];
        mocks.notifState = {
            notifications: [
                {id: 1, type: 'ALERT', title: 'Alert 1', message: 'Urgent', isRead: false, createdAt: '2026-05-01T10:00:00Z'},
                {id: 2, type: 'WARNING', title: 'Warn 2', message: 'Caution', isRead: true, createdAt: '2026-05-01T09:00:00Z'},
                {id: 3, type: 'SUCCESS', title: 'Done 3', message: 'Completed', isRead: false, createdAt: '2026-05-01T08:00:00Z'},
                {id: 4, type: 'INFO', title: 'Info 4', message: 'Details', isRead: true, createdAt: '2026-05-01T07:00:00Z'},
            ],
            unreadCount: 2,
            loading: false,
            busy: false,
            error: null,
            reload: vi.fn(),
            markAllRead: vi.fn(),
            markOneRead: vi.fn(),
        };

        const {rerender} = render(<CustomerNotificationsPage />);
        expect(screen.getByText('Alert 1')).toBeTruthy();

        // Click unread item & keyboard Enter on unread item
        fireEvent.click(screen.getByText('Alert 1'));
        expect(mocks.notifState.markOneRead).toHaveBeenCalledWith(1);
        fireEvent.keyDown(screen.getByText('Done 3').closest('[role="button"]')!, {key: 'Enter'});
        expect(mocks.notifState.markOneRead).toHaveBeenCalledWith(3);

        // Mark all read
        fireEvent.click(screen.getByRole('button', {name: /markRead/}));
        expect(mocks.notifState.markAllRead).toHaveBeenCalledTimes(1);

        // Filter to UNREAD, then empty unread list
        const select = screen.getByRole('combobox', {name: /notificationsPage\.filter/});
        fireEvent.change(select, {target: {value: 'UNREAD'}});
        expect(screen.queryByText('Warn 2')).toBeNull();

        // Error & loading state
        mocks.notifState.loading = true;
        mocks.notifState.error = 'Failed to load';
        mocks.notifState.notifications = [];
        mocks.notifState.unreadCount = 0;
        rerender(<CustomerNotificationsPage />);
        fireEvent.click(screen.getByRole('button', {name: 'common.retry'}));
        expect(mocks.notifState.reload).toHaveBeenCalledTimes(1);

        // Empty state with UNREAD filter -> reset button
        mocks.notifState.loading = false;
        mocks.notifState.error = null;
        rerender(<CustomerNotificationsPage />);
        fireEvent.click(screen.getByRole('button', {name: /notificationsPage\.all/}));
    });

    it('renders NotificationBell with unread 9+ badge, popover states, read actions, and outside click close', () => {
        mocks.notifState = {
            notifications: [
                {id: 10, type: 'ALERT', title: 'Bell Alert', message: 'Msg', isRead: false, createdAt: '2026-05-01T10:00:00Z'},
                {id: 11, type: 'WARNING', title: 'Bell Warn', message: 'Msg', isRead: true, createdAt: '2026-05-01T10:00:00Z'},
                {id: 12, type: 'SUCCESS', title: 'Bell Ok', message: 'Msg', isRead: true, createdAt: '2026-05-01T10:00:00Z'},
                {id: 13, type: 'INFO', title: 'Bell Info', message: 'Msg', isRead: true, createdAt: '2026-05-01T10:00:00Z'},
            ],
            unreadCount: 12,
            loading: false,
            busy: false,
            error: null,
            reload: vi.fn(),
            markAllRead: vi.fn(),
            markOneRead: vi.fn(),
        };

        const {rerender} = render(<NotificationBell viewAllHref="/customer/notifications" />);
        expect(screen.getByText('9+')).toBeTruthy();

        // Open popover
        fireEvent.click(screen.getByLabelText('opsMissions.notifications.title'));
        expect(screen.getByText('Bell Alert')).toBeTruthy();
        fireEvent.click(screen.getByText('Bell Alert'));
        expect(mocks.notifState.markOneRead).toHaveBeenCalledWith(10);
        fireEvent.keyDown(screen.getByText('Bell Alert').closest('[role="button"]')!, {key: ' '});
        fireEvent.click(screen.getByRole('button', {name: /readAll/}));
        expect(mocks.notifState.markAllRead).toHaveBeenCalledTimes(1);

        // Error & loading & empty states
        mocks.notifState.loading = true;
        mocks.notifState.error = 'Net err';
        mocks.notifState.notifications = [];
        rerender(<NotificationBell />);
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.notifications.retry'}));
        expect(mocks.notifState.reload).toHaveBeenCalledTimes(1);

        mocks.notifState.loading = false;
        mocks.notifState.error = null;
        rerender(<NotificationBell />);
        expect(screen.getByText('opsMissions.notifications.bell.empty')).toBeTruthy();

        // Click outside closes popover
        fireEvent.mouseDown(document.body);
        expect(screen.queryByText('opsMissions.notifications.bell.empty')).toBeNull();
    });

    it('opens the provider studio when a PROVIDER / PROVIDER_DOCUMENT / LISTING notification is clicked', () => {
        mocks.push.mockClear();
        mocks.notifState = {
            notifications: [
                {id: 21, type: 'INFO', title: 'Giấy tờ bị từ chối', message: 'CCCD mờ', isRead: false, createdAt: '2026-05-01T10:00:00Z', referenceType: 'PROVIDER_DOCUMENT', referenceId: 3},
                {id: 22, type: 'INFO', title: 'Hồ sơ đã duyệt', message: 'OK', isRead: true, createdAt: '2026-05-01T10:00:00Z', referenceType: 'PROVIDER', referenceId: 3},
                {id: 23, type: 'INFO', title: 'Gian hàng đã duyệt', message: 'OK', isRead: true, createdAt: '2026-05-01T10:00:00Z', referenceType: 'LISTING', referenceId: 9},
                {id: 24, type: 'INFO', title: 'Thông báo chung', message: 'OK', isRead: true, createdAt: '2026-05-01T10:00:00Z'},
            ] as typeof mocks.notifState.notifications,
            unreadCount: 1,
            loading: false,
            busy: false,
            error: null,
            reload: vi.fn(),
            markAllRead: vi.fn(),
            markOneRead: vi.fn(),
        };

        const bell = render(<NotificationBell viewAllHref="/customer/notifications" />);
        fireEvent.click(screen.getByLabelText('opsMissions.notifications.title'));
        fireEvent.click(screen.getByText('Giấy tờ bị từ chối'));
        expect(mocks.notifState.markOneRead).toHaveBeenCalledWith(21);
        expect(mocks.push).toHaveBeenLastCalledWith('/customer/provider/onboarding');
        bell.unmount();

        render(<CustomerNotificationsPage />);
        fireEvent.click(screen.getByText('Hồ sơ đã duyệt'));
        expect(mocks.push).toHaveBeenLastCalledWith('/customer/provider/onboarding');
        fireEvent.keyDown(screen.getByText('Gian hàng đã duyệt').closest('[role="button"]')!, {key: 'Enter'});
        expect(mocks.push).toHaveBeenLastCalledWith('/customer/provider/listings');
        fireEvent.click(screen.getByText('Thông báo chung'));
        expect(mocks.push).toHaveBeenCalledTimes(3);
    });
});
