import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen} from '@testing-library/react';
import {Alert} from 'react-native';
import {AdminQuickActionsScreen} from '@/components/admin/AdminQuickActionsScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, q} from '../_setup/query';
import {authUser} from '../_setup/fixtures';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    users: {} as Record<string, unknown>,
    invoices: {} as Record<string, unknown>,
    airspace: {} as Record<string, unknown>,
    sla: {} as Record<string, unknown>,
    mutations: {} as Record<string, ReturnType<typeof m>>,
    onTabChange: null as null | ((tab: string) => void),
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useAdminQuickActions', () => ({
    useAdminUsers: () => h.users,
    useAdminPendingInvoices: () => h.invoices,
    useAdminAirspaceZones: () => h.airspace,
    useAdminSlaIntelligence: () => h.sla,
    useAdminQuickMutations: () => h.mutations,
}));
vi.mock('@/components/admin/AdminQuickMarketplaceCards', () => ({
    AdminMarketplaceTabContent: () => React.createElement('div', {'data-testid': 'mkt-tab'}),
}));
vi.mock('@/components/admin/AdminQuickSettingsCard', () => ({
    AdminSettingsTabContent: () => React.createElement('div', {'data-testid': 'settings-tab'}),
}));
vi.mock('@/components/admin/AdminQuickAirspaceAndSlaCards', () => ({
    AdminAirspaceTabContent: ({onRetry, onToggleZone}: { onRetry: () => void; onToggleZone: (z: unknown) => void }) =>
        React.createElement(
            'div',
            {'data-testid': 'airspace-tab'},
            React.createElement('button', {type: 'button', onClick: onRetry}, 'Retry Airspace'),
            React.createElement('button', {type: 'button', onClick: () => onToggleZone({id: 1, code: 'Z-1', active: true})}, 'Toggle Zone'),
        ),
    AdminSlaTabContent: ({
        onRetry,
        onCreatePreventiveOrder,
    }: {
        onRetry: () => void;
        onCreatePreventiveOrder: (uavId: number, serial: string, fields: unknown) => void;
    }) =>
        React.createElement(
            'div',
            {'data-testid': 'sla-tab'},
            React.createElement('button', {type: 'button', onClick: onRetry}, 'Retry SLA'),
            React.createElement(
                'button',
                {type: 'button', onClick: () => onCreatePreventiveOrder(9, 'UAV-009', {technician: 'Tech'})},
                'Create PM',
            ),
        ),
}));
vi.mock('@/components/ui/GlassSelect', () => ({
    GlassSelectField: ({options, onChange}: { options: Array<{ value: string; label: string }>; onChange: (v: string) => void }) => {
        h.onTabChange = onChange;
        return React.createElement(
            'div',
            null,
            options.map(opt =>
                React.createElement('button', {key: opt.value, type: 'button', onClick: () => onChange(opt.value)}, `tab:${opt.value}`),
            ),
        );
    },
}));

function makeMutBoth() {
    return {
        ...m(),
        mutate: vi.fn((_v: unknown, opts?: { onSuccess?: () => void; onError?: (e: unknown) => void }) => {
            opts?.onSuccess?.();
            opts?.onError?.(new Error('admin err'));
        }),
    };
}

describe('AdminQuickActionsScreen branch coverage', () => {
    beforeEach(() => {
        resetAuth();
        authState.user = {...authUser, id: 1, fullName: '', username: 'superadmin'};
        h.users = q({
            content: [
                {id: 1, username: 'superadmin', fullName: '', email: 'a@uav.vn', role: 'ROLE_ADMIN', locked: false, status: 'ACTIVE'},
                {id: 2, username: 'pilot2', fullName: 'Pilot Hai', email: 'p2@uav.vn', role: 'ROLE_PILOT', locked: false, status: 'ACTIVE'},
                {id: 3, username: 'pilot3', fullName: '', email: 'p3@uav.vn', role: 'ROLE_PILOT', locked: true, status: 'SUSPENDED'},
            ],
        });
        h.invoices = q({
            content: [
                {id: 20, code: 'INV-20', amount: 2_000_000, username: 'cust1', planName: 'Pro', missionTitle: 'Khảo sát', createdAt: '2026-12-06T09:00:00Z'},
                {id: 21, code: 'INV-21', amount: 1_000_000, username: 'cust2', planName: null, missionTitle: null, createdAt: '2026-12-06T09:30:00Z'},
            ],
        });
        h.airspace = q([]);
        h.sla = q({});
        h.mutations = {
            lockUser: makeMutBoth(),
            unlockUser: makeMutBoth(),
            confirmPayment: makeMutBoth(),
            toggleZone: makeMutBoth(),
            createPreventiveOrder: makeMutBoth(),
        };
        toast.show.mockClear();
        vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
            buttons?.[1]?.onPress?.();
        });
    });

    test('covers forbidden view, initial tab permission fallbacks, and all 6 tabs with loading/error/empty/action branches', () => {
        // 1) Forbidden when all permissions denied
        authState.denied = new Set([
            'MARKETPLACE_MODERATE', 'PAYOUT_APPROVE', 'USER_MANAGE',
            'SETTINGS_UPDATE', 'SETTINGS_VIEW', 'USER_VIEW', 'DASHBOARD_VIEW',
        ]);
        renderWithProviders(<AdminQuickActionsScreen/>).unmount();

        // 2) Only DASHBOARD_VIEW + MISSION_VIEW_ALL -> defaults to 'sla' tab (line 65)
        authState.denied = new Set([
            'MARKETPLACE_MODERATE', 'PAYOUT_APPROVE', 'USER_MANAGE',
            'SETTINGS_UPDATE', 'SETTINGS_VIEW', 'USER_VIEW',
        ]);
        renderWithProviders(<AdminQuickActionsScreen/>).unmount();

        // 3) Only USER_VIEW -> defaults to 'users' tab
        authState.denied = new Set([
            'MARKETPLACE_MODERATE', 'PAYOUT_APPROVE', 'USER_MANAGE',
            'SETTINGS_UPDATE', 'SETTINGS_VIEW', 'DASHBOARD_VIEW',
        ]);
        renderWithProviders(<AdminQuickActionsScreen/>).unmount();

        // 4) Full permissions -> iterate all tabs
        authState.denied = new Set();
        const {unmount} = renderWithProviders(<AdminQuickActionsScreen/>);

        // Settings tab
        fireEvent.click(screen.getByText('tab:settings'));
        expect(screen.getByTestId('settings-tab')).toBeTruthy();

        // Users tab: search, lock active user, unlock suspended user (lines 97-128, 170-213)
        fireEvent.click(screen.getByText('tab:users'));
        fireEvent.change(screen.getByRole('textbox'), {target: {value: 'pilot'}});
        const lockBtns = screen.getAllByRole('button').filter(b => /khóa|mở khóa/i.test(b.textContent ?? ''));
        lockBtns.forEach(b => fireEvent.click(b));
        expect(h.mutations.lockUser.mutate).toHaveBeenCalled();
        expect(h.mutations.unlockUser.mutate).toHaveBeenCalled();

        // Invoices tab: fill bank ref & confirm payment (lines 240-270)
        fireEvent.click(screen.getByText('tab:invoices'));
        const refBoxes = screen.getAllByRole('textbox');
        fireEvent.change(refBoxes[0], {target: {value: 'FT261206001'}});
        const confirmBtn = screen.getAllByRole('button').find(b => /xác nhận/i.test(b.textContent ?? ''))!;
        fireEvent.click(confirmBtn);
        expect(h.mutations.confirmPayment.mutate).toHaveBeenCalled();

        // Airspace tab: retry & toggleZone (lines 130-138, 285-286)
        fireEvent.click(screen.getByText('tab:airspace'));
        fireEvent.click(screen.getByText('Retry Airspace'));
        fireEvent.click(screen.getByText('Toggle Zone'));
        expect(h.mutations.toggleZone.mutate).toHaveBeenCalled();

        // SLA tab: retry & createPreventiveOrder (lines 299-308)
        fireEvent.click(screen.getByText('tab:sla'));
        fireEvent.click(screen.getByText('Retry SLA'));
        fireEvent.click(screen.getByText('Create PM'));
        expect(h.mutations.createPreventiveOrder.mutate).toHaveBeenCalled();
        unmount();

        // 5) Loading, Error, and Empty states on users & invoices tabs
        h.users = loading();
        h.invoices = loading();
        const rLoad = renderWithProviders(<AdminQuickActionsScreen/>);
        fireEvent.click(screen.getByText('tab:users'));
        fireEvent.click(screen.getByText('tab:invoices'));
        rLoad.unmount();

        h.users = failed();
        h.invoices = failed();
        const rErr = renderWithProviders(<AdminQuickActionsScreen/>);
        fireEvent.click(screen.getByText('tab:users'));
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        fireEvent.click(screen.getByText('tab:invoices'));
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        rErr.unmount();

        h.users = q({content: []});
        h.invoices = q({content: []});
        const rEmpty = renderWithProviders(<AdminQuickActionsScreen/>);
        fireEvent.click(screen.getByText('tab:users'));
        fireEvent.click(screen.getByText('tab:invoices'));
        rEmpty.unmount();
    });
});
