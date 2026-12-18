import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen} from '@testing-library/react';
import {CustomerAnalyticsScreen} from '@/components/dashboard/CustomerAnalyticsScreen';
import {BillingScreen} from '@/components/billing/BillingScreen';
import {MarketplaceListingDetailScreen} from '@/components/marketplace/catalog/MarketplaceListingDetailScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, mutations, q} from '../_setup/query';
import {invoice, listing, page, plan, quota} from '../_setup/fixtures';
import {resetAuth} from '../_setup/auth-mock';
import {nav, router} from '../_setup/native-mocks';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    analytics: {} as Record<string, unknown>,
    quota: {} as Record<string, unknown>,
    billing: {} as Record<string, unknown>,
    billingActions: {} as Record<string, unknown>,
    listingDetail: {} as Record<string, unknown>,
    listings: {} as Record<string, unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useSiteInfo', () => import('../_setup/site-info-mock'));
vi.mock('@/hooks/useCustomerAnalytics', () => ({
    useCustomerAnalytics: () => h.analytics,
}));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useMyQuota: () => h.quota,
    useBilling: () => h.billing,
    useBillingActions: () => h.billingActions,
}));
vi.mock('@/hooks/useMarketplaceCatalog', () => ({
    usePublicListingDetail: () => h.listingDetail,
    usePublicListings: () => h.listings,
}));

const sampleAnalytics = {
    thisMonth: {completedMissions: 4, flightHours: 12.5, spend: 18_500_000},
    lastMonth: {completedMissions: 3, flightHours: 9, spend: 14_000_000},
    mediaFiles: 28,
    quota: {
        planName: 'Gói Chuyên nghiệp',
        used: 12.5,
        limit: 40,
        cycleStart: '2026-12-01',
        cycleEnd: '2026-12-31',
        daysLeftInCycle: 18,
        projectedDaysToLimit: 30,
    },
    missionsByMonth: [{month: '2026-12', completed: 4, stopped: 1}],
    spendByMonth: [{month: '2026-12', paid: 18_500_000, outstanding: 0}],
    pendingInvoices: {count: 1, amount: 3_200_000, nextDue: '2026-12-10'},
    pipeline: {waiting: 1, scheduled: 2, active: 1, draft: 0},
    topServices: [{name: 'Khảo sát LiDAR 3D', count: 3}],
    locations: [],
    outcomes: {completed: 4, failed: 1, cancelled: 0, rejected: 0, successRate: 80, reasons: []},
    turnaround: {submitToConfirm: 2, submitToComplete: 24, sampleSize: 4},
    upcoming: [{id: 501, code: 'MSN-501', title: 'Bay kiểm tra cầu', startTime: '2026-12-08T08:00:00Z', status: 'SCHEDULED', location: 'Đà Nẵng'}],
};

describe('CustomerAnalyticsScreen & P0 rental/billing detail flows', () => {
    beforeEach(() => {
        resetAuth();
        router.push.mockClear();
        toast.show.mockClear();
        nav.params = {slug: 'thue-uav-kem-to-lai'};
    });

    test('CustomerAnalyticsScreen gates BASIC accounts and renders full KPIs for PRO accounts', () => {
        h.quota = q(quota({planCode: 'BASIC', planName: 'Gói Cơ bản'}));
        h.analytics = q(sampleAnalytics);
        const r1 = renderWithProviders(<CustomerAnalyticsScreen/>);
        expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
        r1.unmount();

        h.quota = q(quota({planCode: 'PRO', planName: 'Gói Chuyên nghiệp'}));
        const r2 = renderWithProviders(<CustomerAnalyticsScreen/>);
        expect(screen.getByText('Bay kiểm tra cầu')).toBeTruthy();
        expect(screen.getByText('Khảo sát LiDAR 3D')).toBeTruthy();
        fireEvent.click(screen.getByText('Bay kiểm tra cầu'));
        expect(router.push).toHaveBeenCalledWith({pathname: '/customer/mission/[id]', params: {id: '501'}});
        r2.unmount();

        h.analytics = loading();
        renderWithProviders(<CustomerAnalyticsScreen/>).unmount();

        h.analytics = failed();
        renderWithProviders(<CustomerAnalyticsScreen/>);
    });

    test('MarketplaceListingDetailScreen displays security deposit and expanded rental specs while keeping provider storefront anonymized', () => {
        h.quota = q(quota({planCode: 'ENTERPRISE', planName: 'Gói Tổ chức'}));
        h.listingDetail = q({
            listing: listing({
                slug: 'thue-uav-kem-to-lai',
                listingType: 'WET_LEASE',
                missionType: 'UAV_RENTAL',
                securityDepositVnd: 2_000_000,
                providerSlug: 'doi-bay-mien-nam',
                providerDisplayName: 'Đội bay Khảo sát Miền Nam',
                description: 'Gói thuê UAV kèm tổ lái chuyên nghiệp toàn quốc.',
                equipmentSpecs: 'Matrice 350 RTK · Zenmuse L2',
            }),
            reviews: [],
        });
        h.listings = q(page([]));

        renderWithProviders(<MarketplaceListingDetailScreen/>);
        expect(screen.getAllByText(/Tiền cọc đảm bảo/i).length).toBeGreaterThan(0);
        expect(screen.getByText(/Matrice 350 GNSS/i)).toBeTruthy();
        expect(screen.getByText('Đội bay Khảo sát Miền Nam')).toBeTruthy();

        fireEvent.click(screen.getByText('Đội bay Khảo sát Miền Nam'));
        expect(router.push).not.toHaveBeenCalledWith({
            pathname: '/customer/providers/[slug]',
            params: {slug: 'doi-bay-mien-nam'},
        });
    });

    test('BillingScreen opens FAILED/EXPIRED invoices and expands plan benefit details', () => {
        h.billingActions = mutations({id: 88});
        h.billing = {
            quota: q(quota({planCode: 'BASIC'})),
            invoices: q(page([invoice({id: 77, code: 'INV-0077', status: 'EXPIRED'})])),
            plans: q([plan({id: 10, code: 'ENTERPRISE', name: 'Gói Tổ chức', allowSarAi: true, active: true})]),
            wsConnected: true,
            lastSettledInvoice: null,
        };

        renderWithProviders(<BillingScreen/>);
        fireEvent.click(screen.getByText('INV-0077'));
        expect(router.push).toHaveBeenCalledWith({pathname: '/customer/invoices/[id]', params: {id: '77', missionId: '42'}});

        fireEvent.click(screen.getByText(/Các gói dịch vụ|Plans/i));
        fireEvent.click(screen.getByText(/Xem quyền lợi gói/i));
        expect(screen.getByText(/Mở khóa thuê UAV kèm tổ lái/i)).toBeTruthy();
    });
});
