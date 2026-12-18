// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {LiveNotificationPopupHost} from '@/components/notification/popup/LiveNotificationPopupHost';
import {UserNotificationPreferencesCard} from '@/components/notification/policy/UserNotificationPreferencesCard';
import OperationsNotificationsPanel from '@/components/notification/inbox/OperationsNotificationsPanel';
import {NotificationBell} from '@/components/notification/inbox/NotificationBell';
import {OperationsSupportQuickDock} from '@/components/support/OperationsSupportQuickDock';
import {SupportMessageStatusRow} from '@/components/support/SupportMessageStatusRow';
import {OPEN_OPS_SUPPORT_DOCK_EVENT} from '@/components/shared/UnifiedFloatingLauncher';
import {
    useNotificationReadActions,
    useNotifications,
    useRealtimeNotificationFeed,
    useUserNotificationPreferenceActions,
    useUserNotificationPreferences,
    type IncomingRealtimeNotificationEvent,
} from '@/hooks/useNotifications';
import {
    useOperationsSupportRealtime,
    useOpsReplySupportThread,
    useOpsSupportQuickReplies,
    useOpsSupportSummary,
    useOpsSupportThreadDetail,
    useOpsSupportThreads,
} from '@/hooks/useOperationsSupport';

const pushMock = vi.fn();
let realtimeHandler: ((e: IncomingRealtimeNotificationEvent) => void) | null = null;
let supportAllowed = true;

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: pushMock}),
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: { href: string; children: ReactNode } & Record<string, unknown>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('next/image', () => ({
    // eslint-disable-next-line @next/next/no-img-element
    default: ({alt, ...rest}: { alt: string } & Record<string, unknown>) => <img alt={alt} {...rest}/>,
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, fullName: 'Ops Support', username: 'support'},
        isAuthenticated: true,
        permissionsReady: true,
        can: () => supportAllowed,
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string) => k,
        locale: 'vi',
        formatDate: () => '10:30',
    }),
}));

vi.mock('@/components/layout/OperationsPage', () => ({
    OperationsPage: ({children}: { children: ReactNode }) => <div data-testid="ops-page">{children}</div>,
}));

vi.mock('@/hooks/useNotifications', () => ({
    useRealtimeNotificationFeed: vi.fn(),
    useNotificationReadActions: vi.fn(),
    useUserNotificationPreferences: vi.fn(),
    useUserNotificationPreferenceActions: vi.fn(),
    useNotifications: vi.fn(),
}));

vi.mock('@/hooks/useOperationsSupport', async () => {
    const actual = await vi.importActual<typeof import('@/hooks/useOperationsSupport')>('@/hooks/useOperationsSupport');
    return {
        ...actual,
        useOperationsSupportRealtime: vi.fn(),
        useOpsSupportSummary: vi.fn(),
        useOpsSupportThreads: vi.fn(),
        useOpsSupportThreadDetail: vi.fn(),
        useOpsSupportQuickReplies: vi.fn(),
        useOpsReplySupportThread: vi.fn(),
    };
});

describe('NotificationSupportSuite', () => {
    const markOneMutate = vi.fn();
    const updatePrefMutate = vi.fn();
    const markAllReadMock = vi.fn();
    const markOneReadMock = vi.fn();
    const reloadMock = vi.fn();
    const notifyAdminTypingMock = vi.fn();
    const replyMutateAsync = vi.fn();

    beforeEach(() => {
        supportAllowed = true;
        realtimeHandler = null;
        vi.clearAllMocks();
        HTMLElement.prototype.scrollTo = vi.fn();
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: vi.fn().mockReturnValue({matches: false}),
        });

        vi.mocked(useRealtimeNotificationFeed).mockImplementation(cb => {
            realtimeHandler = cb;
        });
        vi.mocked(useNotificationReadActions).mockReturnValue({markOne: {mutate: markOneMutate}} as never);
        vi.mocked(useUserNotificationPreferences).mockReturnValue({
            data: [
                {
                    moduleCode: 'MISSION',
                    displayNameVi: 'Nhiệm vụ',
                    displayNameEn: 'Mission',
                    displayNameJa: 'Mission',
                    descriptionVi: 'Cảnh báo nhiệm vụ',
                    descriptionEn: 'Mission alerts',
                    descriptionJa: 'Mission alerts',
                    severity: 'ACTION',
                    moduleEnabled: true,
                    mandatory: false,
                    muted: false,
                    adminScreenPopupEnabled: true,
                    adminDesktopOsEnabled: true,
                    adminMobilePushEnabled: true,
                    adminEmailEnabled: true,
                    screenPopupEnabled: true,
                    desktopOsEnabled: true,
                    mobilePushEnabled: true,
                    emailEnabled: true,
                },
                {
                    moduleCode: 'SAR',
                    displayNameVi: 'SAR',
                    displayNameEn: 'SAR',
                    displayNameJa: 'SAR',
                    descriptionVi: 'Khẩn cấp',
                    descriptionEn: 'Urgent',
                    descriptionJa: 'Urgent',
                    severity: 'CRITICAL',
                    moduleEnabled: false,
                    mandatory: true,
                    muted: false,
                    adminScreenPopupEnabled: true,
                    adminDesktopOsEnabled: true,
                    adminMobilePushEnabled: true,
                    adminEmailEnabled: true,
                    screenPopupEnabled: true,
                    desktopOsEnabled: true,
                    mobilePushEnabled: true,
                    emailEnabled: true,
                },
            ],
        } as never);
        vi.mocked(useUserNotificationPreferenceActions).mockReturnValue({
            updatePreference: {mutate: updatePrefMutate, isPending: false},
        } as never);
        vi.mocked(useNotifications).mockReturnValue({
            notifications: [
                {id: '1', title: 'SAR Target', message: 'Detected heat', type: 'ALERT', isRead: false, createdAt: '2026-05-01T10:00:00Z'},
                {id: '2', title: 'Wind Warn', message: 'High gust', type: 'WARNING', isRead: true, createdAt: '2026-05-01T09:00:00Z'},
                {id: '3', title: 'Done', message: 'Completed', type: 'SUCCESS', isRead: true, createdAt: '2026-05-01T08:00:00Z'},
                {id: '4', title: 'Info', message: 'Sync ok', type: 'INFO', isRead: true, createdAt: '2026-05-01T07:00:00Z'},
            ],
            unreadCount: 1,
            loading: false,
            busy: false,
            error: null,
            reload: reloadMock,
            markAllRead: markAllReadMock,
            markOneRead: markOneReadMock,
        } as never);

        vi.mocked(useOperationsSupportRealtime).mockReturnValue({
            wsConnected: true,
            typingByThread: {101: 'Khách hàng A'},
            notifyAdminTyping: notifyAdminTypingMock,
        } as never);
        vi.mocked(useOpsSupportSummary).mockReturnValue({data: {unreadMessages: 3}} as never);
        vi.mocked(useOpsSupportThreads).mockReturnValue({
            data: {
                content: [
                    {id: 101, code: 'SUP-101', fullName: 'Khách hàng A', status: 'OPEN', topic: 'DISPATCH', source: 'WEB', unreadForAdmin: 2, updatedAt: '2026-05-01T10:00:00Z', lastMessagePreview: 'Cần hỗ trợ bay', lastSenderRole: 'VISITOR'},
                    {id: 102, code: 'SUP-102', fullName: 'Khách hàng B', status: 'RESOLVED', topic: 'BILLING', source: 'MOBILE', unreadForAdmin: 0, updatedAt: '2026-05-01T09:00:00Z', lastMessagePreview: 'Đã xong', lastSenderRole: 'ADMIN'},
                ],
            },
        } as never);
        vi.mocked(useOpsSupportThreadDetail).mockReturnValue({
            data: {
                thread: {id: 101, code: 'SUP-101', fullName: 'Khách hàng A', status: 'OPEN', topic: 'DISPATCH'},
                messages: [
                    {id: 1, senderRole: 'VISITOR', senderName: 'Khách hàng A', content: 'Xin chào', createdAt: '2026-05-01T10:00:00Z'},
                    {id: 2, senderRole: 'ADMIN', senderName: 'Ops', content: 'Tôi nghe đây', createdAt: '2026-05-01T10:01:00Z', deliveredAt: '2026-05-01T10:01:01Z'},
                ],
            },
        } as never);
        vi.mocked(useOpsSupportQuickReplies).mockReturnValue({
            data: [{id: 1, title: 'Chào hỏi', content: 'Xin chào {{name}}', topic: 'DISPATCH'}],
        } as never);
        vi.mocked(useOpsReplySupportThread).mockReturnValue({
            mutateAsync: replyMutateAsync.mockResolvedValue({id: 3}),
        } as never);
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('exercises LiveNotificationPopupHost with realtime events, audio chime, browser Notification, hover pause/resume, open & dismiss', () => {
        vi.useFakeTimers();
        const closeOs = vi.fn();
        let osOnClick: (() => void) | null = null;
        class MockNotification {
            static permission = 'granted';
            onclick: (() => void) | null = null;
            close = closeOs;
            constructor() {
                setTimeout(() => {
                    osOnClick = this.onclick;
                }, 0);
            }
        }
        vi.stubGlobal('Notification', MockNotification);

        class MockAudioContext {
            currentTime = 0;
            destination = {};
            createOscillator = () => ({type: 'sine', frequency: {setValueAtTime: vi.fn()}, connect: vi.fn(), start: vi.fn(), stop: vi.fn()});
            createGain = () => ({gain: {setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn()}, connect: vi.fn()});
            close = vi.fn().mockResolvedValue(undefined);
        }
        vi.stubGlobal('AudioContext', MockAudioContext);
        window.focus = vi.fn();

        render(<LiveNotificationPopupHost area="operations"/>);

        act(() => {
            realtimeHandler?.({
                notification: {id: 501, title: '[Test] SAR Alert', content: 'Target found', severity: 'CRITICAL', moduleCode: 'SAR', referenceType: 'MISSION', referenceId: 9},
                screenPopup: true,
                desktopOs: true,
            });
            realtimeHandler?.({
                notification: {id: 502, title: 'Action Req', content: 'Check order', severity: 'ACTION', moduleCode: 'MISSION'},
                screenPopup: true,
                desktopOs: false,
            });
            realtimeHandler?.({
                notification: {id: 503, title: 'Info Notice', content: 'Sync done', severity: 'INFO', moduleCode: 'SYSTEM'},
                screenPopup: true,
                desktopOs: false,
            });
            // Duplicate ignored
            realtimeHandler?.({
                notification: {id: 503, title: 'Info Notice', severity: 'INFO'},
                screenPopup: true,
                desktopOs: false,
            });
        });

        const alerts = screen.getAllByRole('alert');
        expect(alerts.length).toBe(3);

        // Hover pause & resume
        fireEvent.mouseEnter(alerts[0]);
        fireEvent.mouseLeave(alerts[0]);

        // Open action button -> marks read & pushes route
        fireEvent.click(screen.getAllByRole('button', {name: 'notificationCenter.popupOpen'})[0]);
        expect(markOneMutate).toHaveBeenCalled();
        expect(pushMock).toHaveBeenCalled();

        // Dismiss button
        fireEvent.click(screen.getAllByLabelText('notificationCenter.popupDismiss')[0]);
        act(() => {
            vi.advanceTimersByTime(300);
        });
        osOnClick?.();
        expect(closeOs).toHaveBeenCalled();
    });

    it('exercises OperationsNotificationsPanel, UserNotificationPreferencesCard, and NotificationBell', async () => {
        const reqPerm = vi.fn().mockResolvedValue('granted');
        vi.stubGlobal('Notification', {permission: 'default', requestPermission: reqPerm});

        render(
            <div>
                <OperationsNotificationsPanel/>
                <NotificationBell/>
            </div>,
        );

        // Preferences card: request desktop permission + expand + toggle switches
        fireEvent.click(screen.getByRole('button', {name: 'notificationCenter.desktopEnableBtn'}));
        await waitFor(() => expect(reqPerm).toHaveBeenCalled());
        fireEvent.click(screen.getByRole('button', {name: 'notificationCenter.prefsExpand'}));
        const switches = screen.getAllByRole('switch');
        fireEvent.click(switches[0]);
        expect(updatePrefMutate).toHaveBeenCalled();

        // Filter search & type & mark one & mark all
        fireEvent.change(screen.getByPlaceholderText('opsMissions.notifications.searchPlaceholder'), {target: {value: 'SAR'}});
        fireEvent.change(screen.getByLabelText('opsMissions.notifications.col.type'), {target: {value: 'ALERT'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.notifications.markOne'}));
        expect(markOneReadMock).toHaveBeenCalledWith('1');
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.notifications.markAll'}));
        expect(markAllReadMock).toHaveBeenCalled();

        // NotificationBell open, mark one via click & keyboard, close outside
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.notifications.title'}));
        const item = screen.getAllByText('SAR Target').at(-1)!.closest('[role="button"]')!;
        fireEvent.keyDown(item, {key: 'Enter'});
        fireEvent.mouseDown(document.body);

        // Standalone UserNotificationPreferencesCard with unsupported Notification
        cleanup();
        vi.stubGlobal('Notification', undefined);
        delete (window as unknown as Record<string, unknown>).Notification;
        render(<UserNotificationPreferencesCard/>);
        expect(screen.getByText('notificationCenter.prefsTitle')).toBeTruthy();
        expect(screen.queryByRole('button', {name: 'notificationCenter.desktopEnableBtn'})).toBeNull();
    });

    it('routes PROVIDER / PROVIDER_DOCUMENT notifications to onboarding and LISTING to provider listings', () => {
        pushMock.mockClear();
        vi.mocked(useNotifications).mockReturnValue({
            notifications: [
                {id: '31', title: 'Giấy tờ bị từ chối', message: 'CCCD mờ', type: 'INFO', isRead: false, createdAt: '2026-05-01T10:00:00Z', referenceType: 'PROVIDER_DOCUMENT', referenceId: 3},
                {id: '32', title: 'Gian hàng đã duyệt', message: 'OK', type: 'INFO', isRead: true, createdAt: '2026-05-01T09:00:00Z', referenceType: 'LISTING', referenceId: 9},
                {id: '33', title: 'Hồ sơ đã xác minh', message: 'OK', type: 'INFO', isRead: true, createdAt: '2026-05-01T08:00:00Z', referenceType: 'PROVIDER', referenceId: 3},
            ],
            unreadCount: 1,
            loading: false,
            busy: false,
            error: null,
            reload: reloadMock,
            markAllRead: markAllReadMock,
            markOneRead: markOneReadMock,
        } as never);

        render(<OperationsNotificationsPanel/>);
        expect(screen.getByRole('link', {name: 'Giấy tờ bị từ chối'}).getAttribute('href')).toBe('/operations/provider/onboarding');
        expect(screen.getByRole('link', {name: 'Gian hàng đã duyệt'}).getAttribute('href')).toBe('/operations/provider/listings');
        fireEvent.click(screen.getByRole('link', {name: 'Giấy tờ bị từ chối'}));
        expect(markOneReadMock).toHaveBeenCalledWith('31');
        cleanup();

        render(<NotificationBell/>);
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.notifications.title'}));
        fireEvent.click(screen.getByText('Hồ sơ đã xác minh'));
        expect(pushMock).toHaveBeenLastCalledWith('/operations/provider/onboarding');
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.notifications.title'}));
        fireEvent.keyDown(screen.getByText('Gian hàng đã duyệt').closest('[role="button"]')!, {key: 'Enter'});
        expect(pushMock).toHaveBeenLastCalledWith('/operations/provider/listings');
    });

    it('exercises OperationsSupportQuickDock and SupportMessageStatusRow across thread list, chat, quick replies, typing, and sending', async () => {
        render(
            <div>
                <OperationsSupportQuickDock/>
                <SupportMessageStatusRow receipt={{status: 'sending', label: 'Đang gửi'}}/>
                <SupportMessageStatusRow receipt={{status: 'sent', label: 'Đã gửi'}}/>
                <SupportMessageStatusRow receipt={{status: 'delivered', label: 'Đã nhận'}}/>
                <SupportMessageStatusRow receipt={{status: 'seen', label: 'Đã xem', seenByLabel: 'KH'}}/>
                <SupportMessageStatusRow receipt={{status: 'failed', label: 'Lỗi'}} onRetry={vi.fn()}/>
            </div>,
        );

        // Open via launcher
        fireEvent.click(screen.getByRole('button', {name: 'Hỗ trợ khách hàng trực tuyến'}));
        expect(screen.getByRole('dialog')).toBeTruthy();

        // Click thread 101
        fireEvent.click(screen.getByText('Khách hàng A'));
        expect(screen.getByText('Tôi nghe đây')).toBeTruthy();

        // Quick reply fill & instant send
        fireEvent.click(screen.getByRole('button', {name: 'Chào hỏi'}));
        fireEvent.click(screen.getByRole('button', {name: '⚡'}));
        await waitFor(() => expect(replyMutateAsync).toHaveBeenCalled());

        // Type in composer & press Enter
        const input = screen.getByPlaceholderText('Nhập phản hồi nhanh...');
        fireEvent.change(input, {target: {value: 'Đã tiếp nhận yêu cầu'}});
        expect(notifyAdminTypingMock).toHaveBeenCalledWith(101, true);
        fireEvent.keyDown(input, {key: 'Enter'});
        await waitFor(() => expect(replyMutateAsync).toHaveBeenCalledTimes(2));

        // Back to thread list & close via Escape & reopen via custom event
        fireEvent.click(screen.getByRole('button', {name: /Danh sách/}));
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(screen.queryByRole('dialog')).toBeNull();

        act(() => {
            window.dispatchEvent(new CustomEvent(OPEN_OPS_SUPPORT_DOCK_EVENT));
        });
        expect(screen.getByRole('dialog')).toBeTruthy();
    });
});
