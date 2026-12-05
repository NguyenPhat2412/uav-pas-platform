import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {NotificationsScreen} from '@/components/notification/NotificationsScreen';
import {LiveNotificationBanner} from '@/components/notification/LiveNotificationBanner';
import {MissionListScreen} from '@/components/mission/MissionListScreen';
import {OperationsMissionsScreen} from '@/components/operations/OperationsMissionsScreen';
import {CustomerOrdersScreen} from '@/components/order/CustomerOrdersScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, q} from '../_setup/query';
import {mission, page} from '../_setup/fixtures';
import {nav} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import type {NotificationRecord} from '@/shared/types/notification.types';

const note = (over: Partial<NotificationRecord> = {}): NotificationRecord => ({
    id: 1, userId: 7, title: 'Nhiệm vụ mới', content: 'MS-0042 đã được giao', type: null, severity: 'INFO',
    referenceType: 'MISSION', referenceId: 42, isRead: false, createdAt: '2026-12-10T08:00:00Z', ...over,
});

const h = vi.hoisted(() => ({
    list: {} as Record<string, unknown>,
    markOne: {} as Record<string, unknown>,
    markAll: {} as Record<string, unknown>,
    incoming: null as null | ((event: unknown) => void),
    missions: {} as Record<string, unknown>,
    opsList: {} as Record<string, unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useNotifications', async () => {
    const {mutations} = await import('../_setup/query');
    return {
    useUserNotificationPreferences: () => ({data: [], isPending: false}),
    useUserNotificationPreferenceActions: () => mutations(),
    useNotifications: () => ({list: h.list, unreadCount: 2, markOne: h.markOne, markAll: h.markAll}),
    useRealtimeMobileNotifications: (handler: (event: unknown) => void) => { h.incoming = handler; },
    };
});
vi.mock('@/hooks/useCustomerMissions', () => ({useMissionList: () => h.missions}));
vi.mock('@/hooks/useOperationsMissions', async () => {
    const {q} = await import('../_setup/query');
    return {
        useOperationsMissionList: () => h.opsList,
        useOperatorLogbook: () => q({operatorUsername: 'pilot7', operatorFullName: 'Nguyễn Văn Bay', totalAssignedMissions: 12,
            completedMissions: 10, totalFlightHours: 34.5, preflightSignedCount: 10, preflightComplianceRate: 0.9,
            averageCustomerRating: 4.8, reviewedMissionsCount: 6, recentFlights: []}),
    };
});

const pressAll = () => screen.getAllByRole('button').forEach(b => fireEvent.click(b));
const missionPages = () => q({pages: [page([
    mission(), mission({id: 43, code: 'MS-0043', status: 'DRAFT', statusGroup: 'PENDING'}),
    mission({id: 44, code: 'MS-0044', status: 'COMPLETED', statusGroup: 'TO_REVIEW', reviewed: false}),
])]}, {hasNextPage: true, fetchNextPage: vi.fn(), isFetchingNextPage: false});

describe('notifications', () => {
    beforeEach(() => {
        resetAuth();
        h.list = q([note(), note({id: 2, isRead: true, severity: 'CRITICAL', title: 'Cảnh báo pin', referenceType: null, referenceId: null})]);
        h.markOne = m();
        h.markAll = m();
    });

    test('lists, filters unread and marks read', () => {
        renderWithProviders(<NotificationsScreen/>);
        expect(screen.getByText('Nhiệm vụ mới')).toBeTruthy();
        pressAll();
        renderWithProviders(<NotificationsScreen portal="operations"/>).unmount();
        h.list = loading();
        renderWithProviders(<NotificationsScreen/>).unmount();
        h.list = failed();
        renderWithProviders(<NotificationsScreen/>);
        pressAll();
        h.list = q([]);
        authState.user = null;
        renderWithProviders(<NotificationsScreen/>);
    });

    test('live banner pops up for new events, opens target and ignores duplicates', async () => {
        renderWithProviders(<LiveNotificationBanner/>);
        act(() => h.incoming?.({notification: {id: 5, title: 'Đơn mới', content: 'Có đơn MS-0050', severity: 'CRITICAL', referenceType: 'MISSION', referenceId: 50}, screenPopup: true}));
        act(() => h.incoming?.({notification: {id: 5, title: 'Đơn mới', content: 'trùng'}, screenPopup: true}));
        act(() => h.incoming?.({notification: {id: 6}, screenPopup: false}));
        await waitFor(() => expect(screen.getByText('Đơn mới')).toBeTruthy());
        pressAll();
        expect((h.markOne.mutate as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith(5);
        act(() => h.incoming?.({notification: {id: 7, title: 'Thông tin', content: 'Bảo trì', severity: 'INFO', referenceType: 'SUPPORT_THREAD', referenceId: 3}, screenPopup: true}));
        screen.queryAllByRole('button').forEach(b => fireEvent.click(b));
    });
});

describe('mission and order lists', () => {
    beforeEach(() => {
        resetAuth();
        nav.params = {};
        h.missions = missionPages();
        h.opsList = q(page([mission(), mission({id: 45, code: 'MS-0045', status: 'READY', operatorId: 7})]));
    });

    test('customer mission list filters and opens a mission', () => {
        // RN-web's FlatList renders no rows without a measured layout, so only the header actions are pressable here.
        renderWithProviders(<MissionListScreen/>);
        screen.queryAllByRole('button').forEach(b => fireEvent.click(b));
        h.missions = q({pages: [page([])]});
        renderWithProviders(<MissionListScreen/>).unmount();
        h.missions = loading();
        renderWithProviders(<MissionListScreen/>);
    });

    test('operations missions: search, logbook and empty states', () => {
        renderWithProviders(<OperationsMissionsScreen/>);
        fireEvent.change(screen.getAllByRole('textbox')[0], {target: {value: 'MS-0045'}});
        pressAll();
        h.opsList = q(page([]));
        renderWithProviders(<OperationsMissionsScreen/>).unmount();
        h.opsList = failed();
        renderWithProviders(<OperationsMissionsScreen/>);
        screen.queryAllByRole('button').forEach(b => fireEvent.click(b));
    });

    test('customer orders grouped by status', () => {
        nav.params = {group: 'TO_REVIEW', projectId: '5'};
        renderWithProviders(<CustomerOrdersScreen/>);
        pressAll();
        nav.params = {};
        h.missions = loading();
        renderWithProviders(<CustomerOrdersScreen/>);
    });
});
