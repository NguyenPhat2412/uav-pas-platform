import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen} from '@testing-library/react';
import {Alert} from 'react-native';
import {AdminQuickActionsScreen} from '@/components/admin/AdminQuickActionsScreen';
import {AdminMarketplaceTabContent} from '@/components/admin/AdminQuickMarketplaceCards';
import {AdminAirspaceTabContent, AdminSlaTabContent} from '@/components/admin/AdminQuickAirspaceAndSlaCards';
import {AdminSettingsTabContent} from '@/components/admin/AdminQuickSettingsCard';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, mutations, q} from '../_setup/query';
import {invoice, listing, page, providerProfile, zones} from '../_setup/fixtures';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    users: {} as Record<string, unknown>,
    invoices: {} as Record<string, unknown>,
    airspace: {} as Record<string, unknown>,
    sla: {} as Record<string, unknown>,
    quickMutations: {} as Record<string, unknown>,
    mpProviders: {} as Record<string, unknown>,
    mpListings: {} as Record<string, unknown>,
    mpPayouts: {} as Record<string, unknown>,
    mpSettings: {} as Record<string, unknown>,
    mpMutations: {} as Record<string, unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useAdminQuickActions', () => ({
    useAdminUsers: () => h.users,
    useAdminPendingInvoices: () => h.invoices,
    useAdminAirspaceZones: () => h.airspace,
    useAdminSlaIntelligence: () => h.sla,
    useAdminQuickMutations: () => h.quickMutations,
}));
vi.mock('@/hooks/useAdminMarketplaceMobile', () => ({
    useAdminMarketplaceProviders: () => h.mpProviders,
    useAdminMarketplaceListings: () => h.mpListings,
    useAdminMarketplacePayouts: () => h.mpPayouts,
    useAdminPlatformSettings: () => h.mpSettings,
    useAdminMarketplaceMutations: () => h.mpMutations,
}));

const sampleSla = () => ({
    avgConfirmationMinutes: 18,
    onTimeCompletionRate: 94.5,
    preflightComplianceRate: 98.0,
    avgCustomerRating: 4.8,
    overdueUavCount: 1,
    dueSoonUavCount: 1,
    fleetMaintenanceRisks: [
        {uavId: 9, serialNumber: 'UAV-009', model: 'Matrice 350', riskLevel: 'OVERDUE', riskScore: 95, recommendation: 'Thay motor ngay', hasOpenRepairOrder: false},
        {uavId: 10, serialNumber: 'UAV-010', model: 'Mavic 3E', riskLevel: 'DUE_SOON', riskScore: 68, recommendation: 'Kiểm tra pin', hasOpenRepairOrder: true},
        {uavId: 11, serialNumber: 'UAV-011', model: 'T50', riskLevel: 'NORMAL', riskScore: 12, recommendation: 'Bình thường', hasOpenRepairOrder: false},
    ],
});

describe('AdminQuickActionsScreen & tab cards', () => {
    beforeEach(() => {
        resetAuth();
        h.users = q(page([
            {id: 7, username: 'pilot7', fullName: 'Nguyễn Văn Bay', email: 'pilot@example.com', role: 'ADMIN', status: 'ACTIVE', locked: false},
            {id: 8, username: 'cust1', fullName: 'Trần Khách', email: 'c@example.com', role: 'CUSTOMER', status: 'ACTIVE', locked: false},
            {id: 9, username: 'locked1', fullName: 'Bị Khóa', email: 'l@example.com', role: 'CUSTOMER', status: 'SUSPENDED', locked: true},
        ]));
        h.invoices = q(page([invoice()]));
        h.airspace = q([
            ...zones(),
            {
                id: 3, code: 'T-01', name: 'NOTAM tạm thời', zoneType: 'TEMPORARY', geometryType: 'CIRCLE',
                centerLat: 21.0, centerLng: 105.8, radiusMeters: 1000, authority: 'CAAV', active: false,
                maxAltitudeAglM: 120, effectiveFrom: '2026-12-01T00:00:00Z', effectiveUntil: '2026-12-31T00:00:00Z',
                description: 'Khu vực diễn tập',
            },
        ]);
        h.sla = q(sampleSla());
        h.quickMutations = mutations({});
        h.mpProviders = q(page([providerProfile({id: 20, verificationStatus: 'PENDING_REVIEW'})]));
        h.mpListings = q(page([listing({id: 30, moderationStatus: 'PENDING_REVIEW'})]));
        h.mpPayouts = q(page([{
            id: 40, code: 'PAY-0040', providerId: 3, providerDisplayName: 'Đội bay Sao Mai',
            amountVnd: 5_000_000, bankName: 'Vietcombank', bankAccountNumber: '0123456789', status: 'PENDING', createdAt: '2026-12-01',
        }]));
        h.mpSettings = q([
            {configKey: 'marketplace.auto_approve', configValue: 'true', valueType: 'BOOLEAN', category: 'MARKETPLACE', description: 'Tự duyệt'},
            {configKey: 'billing.vat_rate', configValue: '0.1', valueType: 'DECIMAL', category: 'BILLING', description: 'Thuế VAT'},
            {configKey: 'system.ignored', configValue: 'x', valueType: 'STRING', category: 'SYSTEM'},
        ]);
        h.mpMutations = mutations({});
        vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.[buttons.length - 1]?.onPress?.());
        toast.show.mockClear();
    });

    test('forbidden when user has no admin permissions', () => {
        authState.denied = new Set(['MARKETPLACE_MODERATE', 'PAYOUT_APPROVE', 'PAYOUT_MANAGE', 'USER_MANAGE', 'SETTINGS_UPDATE', 'SETTINGS_VIEW', 'USER_VIEW', 'DASHBOARD_VIEW']);
        renderWithProviders(<AdminQuickActionsScreen/>);
        expect(screen.queryByRole('textbox')).toBeNull();
    });

    test('users tab: search, lock & unlock users, loading/error/empty', () => {
        authState.denied = new Set(['MARKETPLACE_MODERATE', 'PAYOUT_APPROVE', 'PAYOUT_MANAGE', 'USER_MANAGE', 'SETTINGS_UPDATE', 'SETTINGS_VIEW', 'DASHBOARD_VIEW']);
        const r = renderWithProviders(<AdminQuickActionsScreen/>);
        const search = screen.getByRole('textbox');
        fireEvent.change(search, {target: {value: 'cust'}});
        // Click Lock and Unlock buttons (triggers Alert -> mutate)
        screen.getAllByRole('button').forEach(btn => fireEvent.click(btn));
        expect(toast.show).toHaveBeenCalled();
        r.unmount();

        h.users = loading();
        renderWithProviders(<AdminQuickActionsScreen/>).unmount();
        h.users = failed();
        renderWithProviders(<AdminQuickActionsScreen/>).unmount();
        h.users = q(page([]));
        renderWithProviders(<AdminQuickActionsScreen/>);
    });

    test('invoices tab: fill bank ref and confirm payment + loading/error/empty', () => {
        // Only USER_MANAGE + no marketplace/settings/users? Actually set activeTab via GlassSelectField
        renderWithProviders(<AdminQuickActionsScreen/>);
        // Open GlassSelectField modal and select invoices tab
        fireEvent.click(screen.getAllByRole('button')[0]);
        const invBtn = screen.getByText(/hóa đơn|hoá đơn/i);
        fireEvent.click(invBtn);

        const box = screen.getByRole('textbox');
        fireEvent.change(box, {target: {value: 'FT26120001'}});
        screen.getAllByRole('button').forEach(btn => fireEvent.click(btn));
        expect(toast.show).toHaveBeenCalled();

        // Also switch to settings, airspace, sla tabs via GlassSelectField
        fireEvent.click(screen.getAllByRole('button')[0]);
        fireEvent.click(screen.getByText(/cấu hình hệ thống/i));
        fireEvent.click(screen.getAllByRole('button')[0]);
        fireEvent.click(screen.getByText(/vùng trời/i));
        screen.getAllByRole('button').slice(1).forEach(btn => fireEvent.click(btn));
        fireEvent.click(screen.getAllByRole('button')[0]);
        fireEvent.click(screen.getByText(/hiệu suất/i));
        screen.getAllByRole('button').slice(1).forEach(btn => fireEvent.click(btn));
    });

    test('AdminMarketplaceTabContent: moderate providers, listings, payouts + loading/empty', () => {
        const r = renderWithProviders(<AdminMarketplaceTabContent/>);
        // Providers queue
        screen.queryAllByRole('textbox').forEach(b => fireEvent.change(b, {target: {value: 'OK note'}}));
        screen.getAllByRole('button').forEach(btn => {
            if (!/danh sách|tin đăng|rút tiền/i.test(btn.textContent || '')) fireEvent.click(btn);
        });
        // Switch to LISTINGS queue
        const listTab = screen.getByRole('radio', {name: /dịch vụ|tin đăng/i}) || screen.getAllByRole('radio')[1];
        fireEvent.click(listTab);
        screen.queryAllByRole('textbox').forEach(b => fireEvent.change(b, {target: {value: 'Duyệt'}}));
        screen.getAllByRole('button').forEach(btn => fireEvent.click(btn));

        // Switch to PAYOUTS queue
        fireEvent.click(screen.getAllByRole('radio')[2]);
        const boxes = screen.queryAllByRole('textbox');
        boxes.forEach(b => fireEvent.change(b, {target: {value: 'REF-888'}}));
        screen.getAllByRole('button').forEach(btn => fireEvent.click(btn));
        r.unmount();

        // Loading and empty branches
        h.mpProviders = loading();
        h.mpListings = loading();
        h.mpPayouts = loading();
        renderWithProviders(<AdminMarketplaceTabContent/>).unmount();

        h.mpProviders = q(page([]));
        h.mpListings = q(page([]));
        h.mpPayouts = q(page([]));
        renderWithProviders(<AdminMarketplaceTabContent/>);
        fireEvent.click(screen.getAllByRole('radio')[1]);
        fireEvent.click(screen.getAllByRole('radio')[2]);
    });

    test('AdminMarketplaceTabContent defaults to PAYOUTS and avoids infinite spinner when only PAYOUT_MANAGE is granted', () => {
        authState.denied = new Set(['MARKETPLACE_MODERATE', 'USER_MANAGE']);
        h.mpProviders = q(undefined, {isLoading: false, isPending: true, isSuccess: false});
        h.mpListings = q(undefined, {isLoading: false, isPending: true, isSuccess: false});
        renderWithProviders(<AdminMarketplaceTabContent/>);
        expect(screen.getAllByRole('radio')).toHaveLength(1);
        expect(screen.getByText('PAY-0040')).toBeTruthy();
    });

    test('AdminSettingsTabContent: loading, empty, toggle boolean & save decimal', () => {
        h.mpSettings = loading();
        renderWithProviders(<AdminSettingsTabContent/>).unmount();

        h.mpSettings = q([]);
        renderWithProviders(<AdminSettingsTabContent/>).unmount();

        h.mpSettings = q([
            {configKey: 'marketplace.auto_approve', configValue: 'false', valueType: 'BOOLEAN', category: 'MARKETPLACE', description: 'Tự duyệt'},
            {configKey: 'billing.vat_rate', configValue: '0.1', valueType: 'DECIMAL', category: 'BILLING'},
        ]);
        renderWithProviders(<AdminSettingsTabContent/>);
        screen.queryAllByRole('textbox').forEach(b => fireEvent.change(b, {target: {value: '0.08'}}));
        screen.getAllByRole('button').forEach(btn => fireEvent.click(btn));
        expect(toast.show).toHaveBeenCalled();
    });

    test('AdminAirspaceTabContent & AdminSlaTabContent direct states', () => {
        const onRetry = vi.fn();
        const onToggle = vi.fn();
        const onCreate = vi.fn();

        renderWithProviders(<AdminAirspaceTabContent isPending isError={false} error={null} onRetry={onRetry} onToggleZone={onToggle}/>).unmount();
        renderWithProviders(<AdminAirspaceTabContent isPending={false} isError error={new Error('err')} onRetry={onRetry} onToggleZone={onToggle}/>).unmount();
        renderWithProviders(<AdminAirspaceTabContent isPending={false} isError={false} error={null} zones={[]} onRetry={onRetry} onToggleZone={onToggle}/>).unmount();

        renderWithProviders(<AdminSlaTabContent isPending isError={false} error={null} canCreateMaintenance defaultTechnicianName="Tech" onRetry={onRetry} onCreatePreventiveOrder={onCreate}/>).unmount();
        renderWithProviders(<AdminSlaTabContent isPending={false} isError error={new Error('err')} canCreateMaintenance defaultTechnicianName="Tech" onRetry={onRetry} onCreatePreventiveOrder={onCreate}/>).unmount();
        renderWithProviders(
            <AdminSlaTabContent
                isPending={false}
                isError={false}
                error={null}
                data={{...sampleSla(), avgCustomerRating: null} as never}
                canCreateMaintenance
                defaultTechnicianName="Tech"
                onRetry={onRetry}
                onCreatePreventiveOrder={onCreate}
            />,
        );
        screen.getAllByRole('button').forEach(btn => fireEvent.click(btn));
        expect(onCreate).toHaveBeenCalled();
    });
});
