import React from 'react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {Vibration} from 'react-native';
import {NotificationsScreen} from '@/components/notification/NotificationsScreen';
import {LiveNotificationBanner} from '@/components/notification/LiveNotificationBanner';
import {NotificationModulePrefsCard} from '@/components/notification/NotificationModulePrefsCard';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, q} from '../_setup/query';
import {authUser} from '../_setup/fixtures';
import {router} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';
import type {MobileIncomingNotificationEvent} from '@/hooks/useNotifications';
import type {NotificationRecord, UserNotificationModulePreference} from '@/shared/types/notification.types';

const h = vi.hoisted(() => ({
    list: {} as Record<string, unknown>,
    unreadCount: 2,
    markOne: {} as ReturnType<typeof m>,
    markAll: {} as ReturnType<typeof m>,
    prefs: {} as Record<string, unknown>,
    updatePreference: {} as ReturnType<typeof m>,
    onIncoming: null as null | ((e: MobileIncomingNotificationEvent) => void),
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useNotifications', () => ({
    useNotifications: () => ({
        list: h.list,
        unreadCount: h.unreadCount,
        markOne: h.markOne,
        markAll: h.markAll,
    }),
    useRealtimeMobileNotifications: (cb?: (e: MobileIncomingNotificationEvent) => void) => {
        if (cb) h.onIncoming = cb;
    },
    useUserNotificationPreferences: () => h.prefs,
    useUserNotificationPreferenceActions: () => ({
        updatePreference: h.updatePreference,
    }),
}));

const makeNotif = (over: Partial<NotificationRecord> = {}): NotificationRecord => ({
    id: 1,
    userId: 1,
    title: 'Thông báo mới',
    content: 'Nội dung chi tiết',
    type: 'SYSTEM',
    moduleCode: 'MISSION',
    severity: 'INFO',
    referenceType: null,
    referenceId: null,
    isRead: false,
    createdAt: '2026-12-06T10:00:00Z',
    ...over,
});

describe('Notifications, LiveNotificationBanner & NotificationModulePrefsCard branch coverage', () => {
    beforeEach(() => {
        resetAuth();
        authState.user = {...authUser, role: 'ROLE_ADMIN'};
        authState.activePortal = 'customer';
        h.list = q([]);
        h.unreadCount = 2;
        h.markOne = m();
        h.markAll = m();
        h.prefs = q([]);
        h.updatePreference = m();
        h.onIncoming = null;
        toast.show.mockClear();
        router.push.mockClear();
        vi.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('NotificationsScreen covers guest prompt, loading, error retry, unread filter, and all notification target routes', async () => {
        // 1) Guest on customer portal (lines 31-41)
        authState.user = null;
        renderWithProviders(<NotificationsScreen portal="customer"/>).unmount();

        // 2) Loading & Error retry (lines 87-88)
        authState.user = {...authUser, role: 'ROLE_ADMIN'};
        h.list = loading();
        renderWithProviders(<NotificationsScreen portal="operations"/>).unmount();

        h.list = failed();
        const err = renderWithProviders(<NotificationsScreen portal="operations"/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        err.unmount();

        // 3) Populated list with every target type: invoice, SAR, support, ops mission, customer mission, no-target, alert icon, read & unread
        h.list = q([
            makeNotif({id: 1, title: 'Hóa đơn', type: 'INVOICE_ISSUED' as never, referenceType: 'INVOICE', referenceId: 11, isRead: false}),
            makeNotif({id: 2, title: 'SAR Found', type: 'SAR_TARGET_FOUND', referenceType: 'SAR_MISSION', referenceId: 22, isRead: false}),
            makeNotif({id: 3, title: 'Hỗ trợ mới', type: 'SUPPORT_MESSAGE' as never, referenceType: 'SUPPORT_THREAD', referenceId: 33, isRead: true}),
            makeNotif({id: 4, title: 'Nhiệm vụ bay', type: 'MISSION_ASSIGNED' as never, referenceType: 'MISSION', referenceId: 44, isRead: false}),
            makeNotif({id: 5, title: 'Hạn mức', type: 'QUOTA_WARNING', referenceType: null, referenceId: null, isRead: true}),
        ]);

        // Customer portal with ROLE_ADMIN -> clicks switch portal for SAR & support, opens invoice & customer mission
        const {unmount: uCust} = renderWithProviders(<NotificationsScreen portal="customer"/>);
        fireEvent.click(screen.getByLabelText(/Hóa đơn/));
        fireEvent.click(screen.getByLabelText(/SAR Found/));
        fireEvent.click(screen.getByLabelText(/Hỗ trợ mới/));
        fireEvent.click(screen.getByLabelText(/Nhiệm vụ bay/));
        fireEvent.click(screen.getByLabelText(/Hạn mức/));
        await waitFor(() => {
            expect(router.push).toHaveBeenCalledWith({pathname: '/customer/invoices/[id]', params: {id: '11'}});
            expect(router.push).toHaveBeenCalledWith({pathname: '/operations/sar/[missionId]', params: {missionId: '22'}});
            expect(router.push).toHaveBeenCalledWith({pathname: '/operations/support', params: {threadId: '33'}});
            expect(router.push).toHaveBeenCalledWith({pathname: '/customer/mission/[id]', params: {id: '44'}});
        });

        // Toggle filter to 'unread' (line 47)
        const filterBtns = screen.getAllByRole('button');
        const unreadChip = filterBtns.find(b => /chưa đọc/i.test(b.textContent ?? ''));
        if (unreadChip) fireEvent.click(unreadChip);
        uCust();

        // Operations portal -> opens invoice (switches to customer) & ops mission (line 72-74)
        router.push.mockClear();
        const {unmount: uOps} = renderWithProviders(<NotificationsScreen portal="operations"/>);
        fireEvent.click(screen.getByLabelText(/Hóa đơn/));
        fireEvent.click(screen.getByLabelText(/Nhiệm vụ bay/));
        await waitFor(() => {
            expect(router.push).toHaveBeenCalledWith({pathname: '/customer/invoices/[id]', params: {id: '11'}});
            expect(router.push).toHaveBeenCalledWith({pathname: '/operations/mission/[id]', params: {id: '44'}});
        });
        uOps();
    });

    test('LiveNotificationBanner covers dedupe, CRITICAL & INFO popups, vibration error, dismiss timer, and all target routes', async () => {
        vi.useFakeTimers();
        authState.activePortal = 'customer';
        authState.user = {...authUser, role: 'ROLE_ADMIN'};
        vi.spyOn(Vibration, 'vibrate').mockImplementationOnce(() => {
            throw new Error('no haptics');
        });

        const {unmount} = renderWithProviders(<LiveNotificationBanner/>);
        expect(h.onIncoming).toBeTruthy();

        // Ignored events: screenPopup=false, invalid id
        act(() => {
            h.onIncoming?.({screenPopup: false, notification: {id: 99, title: 'Skip'} as never});
            h.onIncoming?.({screenPopup: true, notification: {id: 'bad', title: 'Skip'} as never});
        });

        // 1) CRITICAL popup with SAR target -> click body -> routes to /operations/sar/[missionId]
        act(() => {
            h.onIncoming?.({
                screenPopup: true,
                notification: {
                    id: 101,
                    title: 'Cảnh báo SAR',
                    content: 'Phát hiện mục tiêu',
                    type: 'SAR_TARGET_FOUND',
                    moduleCode: 'SAR',
                    severity: 'CRITICAL',
                    referenceType: 'SAR_MISSION',
                    referenceId: 55,
                },
            });
            // Duplicate id 101 ignored (line 59)
            h.onIncoming?.({
                screenPopup: true,
                notification: {id: 101, title: 'Dup', severity: 'CRITICAL'} as never,
            });
        });
        expect(screen.getByText('Cảnh báo SAR')).toBeTruthy();
        fireEvent.click(screen.getAllByRole('button')[0]);
        await act(async () => { await Promise.resolve(); });
        expect(router.push).toHaveBeenCalledWith({pathname: '/operations/sar/[missionId]', params: {missionId: '55'}});

        // 2) Invoice target on operations portal -> switches to customer
        authState.activePortal = 'operations';
        act(() => {
            h.onIncoming?.({
                screenPopup: true,
                notification: {
                    id: 102,
                    title: 'Hóa đơn #12',
                    content: '',
                    type: 'INVOICE_ISSUED',
                    moduleCode: 'BILLING',
                    severity: 'INFO',
                    referenceType: 'INVOICE',
                    referenceId: 12,
                },
            });
        });
        fireEvent.click(screen.getAllByRole('button')[0]);
        await act(async () => { await Promise.resolve(); });
        expect(router.push).toHaveBeenCalledWith({pathname: '/customer/invoices/[id]', params: {id: '12'}});

        // 3) Support thread target on customer portal
        authState.activePortal = 'customer';
        act(() => {
            h.onIncoming?.({
                screenPopup: true,
                notification: {
                    id: 103,
                    title: 'Tin hỗ trợ',
                    content: 'Khách hỏi',
                    type: 'SUPPORT_MESSAGE',
                    moduleCode: 'SUPPORT',
                    severity: 'ACTION',
                    referenceType: 'SUPPORT_THREAD',
                    referenceId: 77,
                },
            });
        });
        fireEvent.click(screen.getAllByRole('button')[0]);
        await act(async () => { await Promise.resolve(); });
        expect(router.push).toHaveBeenCalledWith({pathname: '/operations/support', params: {threadId: '77'}});

        // 4) Mission target on customer portal
        act(() => {
            h.onIncoming?.({
                screenPopup: true,
                notification: {
                    id: 104,
                    title: 'Nhiệm vụ 88',
                    content: 'Đã xác nhận',
                    type: 'MISSION_CONFIRMED',
                    moduleCode: 'MISSION',
                    severity: 'INFO',
                    referenceType: 'MISSION',
                    referenceId: 88,
                },
            });
        });
        fireEvent.click(screen.getAllByRole('button')[0]);
        expect(router.push).toHaveBeenCalledWith({pathname: '/customer/mission/[id]', params: {id: '88'}});

        // 5) No-target system notification on operations portal -> fallback /operations/notifications
        authState.activePortal = 'operations';
        act(() => {
            h.onIncoming?.({
                screenPopup: true,
                notification: {
                    id: 105,
                    title: 'Hệ thống',
                    content: 'Bảo trì',
                    severity: 'INFO',
                } as never,
            });
        });
        fireEvent.click(screen.getAllByRole('button')[0]);
        expect(router.push).toHaveBeenCalledWith('/operations/notifications');

        // 6) Operations mission target + dismiss button + auto-dismiss timer
        act(() => {
            h.onIncoming?.({
                screenPopup: true,
                notification: {
                    id: 106,
                    title: 'Mission Ops',
                    content: 'Go',
                    type: 'MISSION_ASSIGNED',
                    referenceType: 'MISSION',
                    referenceId: 66,
                    severity: 'INFO',
                } as never,
            });
        });
        fireEvent.click(screen.getAllByRole('button')[0]);
        expect(router.push).toHaveBeenCalledWith({pathname: '/operations/mission/[id]', params: {id: '66'}});

        // 7) Explicit dismiss button & timer cleanup on unmount
        act(() => {
            h.onIncoming?.({
                screenPopup: true,
                notification: {id: 107, title: 'Dismiss me', severity: 'INFO'} as never,
            });
        });
        fireEvent.click(screen.getAllByRole('button')[1]);
        act(() => {
            vi.advanceTimersByTime(10_000);
        });
        unmount();
    });

    test('NotificationModulePrefsCard expands, renders mandatory/muted/active rows, and toggles all 4 switches', () => {
        const rows: UserNotificationModulePreference[] = [
            {
                moduleCode: 'MISSION',
                nameVi: 'Nhiệm vụ bay',
                nameEn: 'Missions',
                descriptionVi: 'Cập nhật nhiệm vụ',
                descriptionEn: 'Mission updates',
                moduleEnabled: true,
                mandatory: false,
                muted: false,
                screenPopupEnabled: true,
                adminScreenPopupEnabled: true,
                mobilePushEnabled: true,
                adminMobilePushEnabled: true,
                emailEnabled: false,
                adminEmailEnabled: true,
            } as never,
            {
                moduleCode: 'SAR',
                nameVi: 'Cứu hộ SAR',
                nameEn: 'SAR',
                descriptionVi: 'Bắt buộc',
                descriptionEn: 'Mandatory',
                moduleEnabled: true,
                mandatory: true,
                muted: false,
                screenPopupEnabled: true,
                adminScreenPopupEnabled: true,
                mobilePushEnabled: true,
                adminMobilePushEnabled: true,
                emailEnabled: true,
                adminEmailEnabled: true,
            } as never,
            {
                moduleCode: 'BILLING',
                nameVi: 'Hóa đơn',
                nameEn: 'Billing',
                descriptionVi: 'Đang tắt',
                descriptionEn: 'Muted',
                moduleEnabled: true,
                mandatory: false,
                muted: true,
                screenPopupEnabled: false,
                adminScreenPopupEnabled: false,
                mobilePushEnabled: false,
                adminMobilePushEnabled: false,
                emailEnabled: false,
                adminEmailEnabled: false,
            } as never,
        ];
        h.prefs = q(rows);

        renderWithProviders(<NotificationModulePrefsCard/>);
        // Renders one clean ON/OFF switch per row (label left, toggle right — no channel jargon)
        const switches = screen.getAllByRole('switch');
        expect(switches.length).toBeGreaterThanOrEqual(1);
        switches.forEach(sw => fireEvent.click(sw));
        expect(h.updatePreference.mutate).toHaveBeenCalled();
        expect(toast.show).toHaveBeenCalled();
    });
});
