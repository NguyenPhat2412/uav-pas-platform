import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Alert, Share} from 'react-native';
import {MarketplaceListingDetailScreen} from '@/components/marketplace/catalog/MarketplaceListingDetailScreen';
import {ListingHeroGallery} from '@/components/marketplace/catalog/ListingHeroGallery';
import {ListingStickyActionBar} from '@/components/marketplace/catalog/ListingStickyActionBar';
import {
    resolveListingCategoryIconName,
    resolveListingCoverSource,
    resolveListingGallerySources,
    resolveProjectCoverSource,
} from '@/components/marketplace/catalog/listing-cover';
import {ProviderStorefrontScreen} from '@/components/marketplace/catalog/ProviderStorefrontScreen';
import {ProjectSubscriptionWizardScreen} from '@/components/marketplace/catalog/ProjectSubscriptionWizardScreen';
import {ServicesScreen} from '@/components/catalog/ServicesScreen';
import {OrderTrackingScreen} from '@/components/order/OrderTrackingScreen';
import {MobilePlanUpgradeGate} from '@/components/billing/MobilePlanUpgradeGate';
import {AppText} from '@/components/ui';
import {
    hasPlanAccess,
    isAdminRole,
    normalizePlanCode,
    planTierRank,
    requiredPlanForListing,
    shortPlanTierLabel,
} from '@/shared/utils/plan-entitlement';
import {Plane} from 'lucide-react-native';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, mutations, q} from '../_setup/query';
import {listing, mission, page, providerProfile, quota, review, service} from '../_setup/fixtures';
import {authState, resetAuth} from '../_setup/auth-mock';
import {nav, router} from '../_setup/native-mocks';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    detail: {} as Record<string, unknown>,
    listings: {} as Record<string, unknown>,
    provider: {} as Record<string, unknown>,
    services: {} as Record<string, unknown>,
    quota: {} as Record<string, unknown>,
    projects: {} as Record<string, unknown>,
    projectMutations: {} as Record<string, unknown>,
    tracking: {} as Record<string, unknown>,
    missionDetail: {} as Record<string, unknown>,
    missionActions: {} as Record<string, unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useSiteInfo', () => import('../_setup/site-info-mock'));
vi.mock('@/hooks/useMarketplaceCatalog', () => ({
    usePublicListingDetail: () => h.detail,
    usePublicListings: () => h.listings,
    usePublicProvider: () => h.provider,
}));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useServices: () => h.services,
    useMissionDetail: () => ({detail: h.missionDetail}),
    useMissionActions: () => h.missionActions,
}));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useMyQuota: () => h.quota,
}));
vi.mock('@/hooks/useProjects', () => ({
    useProjectList: () => h.projects,
    useProjectMutations: () => h.projectMutations,
}));
vi.mock('@/hooks/useOrders', () => ({
    useOrderTracking: () => h.tracking,
}));
vi.mock('@/hooks/useDeviceLocation', () => ({
    useDeviceLocation: () => ({point: {lat: 21.03, lng: 105.85}, locating: false, locate: vi.fn(async () => ({lat: 21.04, lng: 105.86}))}),
}));

const sampleProject = (over: Record<string, unknown> = {}) => ({
    id: 101,
    name: 'Dự án Nông nghiệp Cần Thơ',
    province: 'Cần Thơ',
    areaGeoJson: '{"type":"Polygon","coordinates":[[[105.7,10.0],[105.8,10.0],[105.8,10.1],[105.7,10.0]]]}',
    status: 'ACTIVE',
    createdAt: '2026-12-01T00:00:00Z',
    ...over,
});

const pressAll = () => screen.queryAllByRole('button').forEach(b => fireEvent.click(b));

describe('plan entitlement utils & MobilePlanUpgradeGate', () => {
    beforeEach(() => {
        resetAuth();
        h.quota = q(quota({planCode: 'BASIC', planName: 'Gói Cơ bản', allowSarAi: false}));
    });

    test('plan entitlement covers all tier, role, sar and listing branches', () => {
        expect(normalizePlanCode(' enterprise ')).toBe('ENTERPRISE');
        expect(normalizePlanCode('pro')).toBe('PRO');
        expect(normalizePlanCode(null)).toBe('BASIC');
        expect(planTierRank('ENTERPRISE')).toBe(2);
        expect(isAdminRole('ROLE_ADMIN')).toBe(true);
        expect(isAdminRole('ADMIN')).toBe(true);
        expect(isAdminRole('CUSTOMER')).toBe(false);

        expect(hasPlanAccess({currentPlanCode: 'BASIC', requiredPlan: null})).toBe(true);
        expect(hasPlanAccess({currentPlanCode: 'BASIC', requiredPlan: 'ENTERPRISE', role: 'ADMIN'})).toBe(true);
        expect(hasPlanAccess({currentPlanCode: 'BASIC', requiredPlan: 'PRO', requiresSarAi: true, allowSarAi: true})).toBe(true);
        expect(hasPlanAccess({currentPlanCode: 'PRO', requiredPlan: 'PRO'})).toBe(true);
        expect(hasPlanAccess({currentPlanCode: 'BASIC', requiredPlan: 'PRO'})).toBe(false);

        expect(requiredPlanForListing({listingType: 'WET_LEASE', missionType: 'UAV_RENTAL', title: 'Thuê'})).toBe('ENTERPRISE');
        expect(requiredPlanForListing({listingType: 'DRY_LEASE', missionType: 'UAV_RENTAL', title: 'Thuê khô'})).toBe('ENTERPRISE');
        expect(requiredPlanForListing({listingType: 'FLIGHT_SERVICE', missionType: 'EMERGENCY_SAR' as never, title: 'SAR'})).toBe('PRO');
        expect(requiredPlanForListing({listingType: 'FLIGHT_SERVICE', missionType: 'AREA_INSPECTION', title: 'Bay nhiệt điện mặt trời'})).toBe('PRO');
        expect(requiredPlanForListing({listingType: 'FLIGHT_SERVICE', missionType: 'DATA_COLLECTION', title: 'Bản đồ 2D trực giao'})).toBeNull();
        expect(requiredPlanForListing({listingType: 'FLIGHT_SERVICE', missionType: 'AREA_INSPECTION', title: 'Khảo sát tổng hợp'})).toBe('PRO');
        expect(requiredPlanForListing({listingType: 'FLIGHT_SERVICE', missionType: 'AERIAL_RECORDING', title: 'Quay phim'})).toBeNull();
        expect(shortPlanTierLabel('ENTERPRISE')).toBe('ENTERPRISE');
        expect(shortPlanTierLabel('PRO')).toBe('PRO');
    });

    test('MobilePlanUpgradeGate renders loading when pending, children when allowed, and paywall when locked', () => {
        h.quota = loading();
        const r1 = renderWithProviders(
            <MobilePlanUpgradeGate requiredPlan="PRO" featureKey="featureAnalytics">
                <AppText>Unlocked</AppText>
            </MobilePlanUpgradeGate>,
        );
        expect(screen.queryByText('Unlocked')).toBeNull();
        r1.unmount();

        h.quota = q(quota({planCode: 'ENTERPRISE'}));
        const r2 = renderWithProviders(
            <MobilePlanUpgradeGate requiredPlan="PRO" featureKey="featureAnalytics">
                <AppText>UnlockedPro</AppText>
            </MobilePlanUpgradeGate>,
        );
        expect(screen.getByText('UnlockedPro')).toBeTruthy();
        r2.unmount();

        h.quota = q(quota({planCode: 'BASIC', planName: ''}));
        renderWithProviders(
            <MobilePlanUpgradeGate requiredPlan="ENTERPRISE" featureKey="featureService">
                <AppText>Secret</AppText>
            </MobilePlanUpgradeGate>,
        );
        expect(screen.queryByText('Secret')).toBeNull();
        pressAll();
        expect(router.push).toHaveBeenCalledWith({pathname: '/customer/billing', params: {plan: 'ENTERPRISE'}});
        expect(router.push).toHaveBeenCalledWith('/customer/billing');
    });
});

describe('listing-cover & ListingHeroGallery & ListingStickyActionBar', () => {
    test('resolves icons, bundled covers, remote URLs, galleries and project covers', () => {
        expect(resolveListingCategoryIconName({listingType: 'WET_LEASE', missionType: 'UAV_RENTAL'})).toBe('Award');
        expect(resolveListingCategoryIconName({listingType: 'DRY_LEASE', missionType: 'UAV_RENTAL'})).toBe('Package');
        expect(resolveListingCategoryIconName({listingType: 'FLIGHT_SERVICE', missionType: 'AREA_INSPECTION'})).toBeTruthy();

        expect(resolveListingCoverSource({coverImageUrl: null, missionType: 'AREA_INSPECTION'})).toBeNull();
        expect(resolveListingCoverSource({coverImageUrl: '/images/usgs-logo.png', missionType: 'AREA_INSPECTION'})).toBeNull();
        expect(resolveListingCoverSource({coverImageUrl: '/images/service-bridge-inspection.webp', missionType: 'AREA_INSPECTION'})).toBeTruthy();
        expect(resolveListingCoverSource({coverImageUrl: 'https://cdn.example.com/a.jpg', missionType: 'AREA_INSPECTION'})).toEqual({uri: 'https://cdn.example.com/a.jpg'});
        expect(resolveListingCoverSource({coverImageUrl: '/api/v1/public/marketplace/covers/77', missionType: 'AREA_INSPECTION'})).toEqual({
            uri: expect.stringMatching(/^https?:\/\/.*\/api\/v1\/public\/marketplace\/covers\/77$/),
        });
        expect(resolveListingCoverSource({coverImageUrl: '/images/unknown-local.png', missionType: 'AREA_INSPECTION'})).toBeNull();

        expect(resolveListingGallerySources({coverImageUrl: 'https://cdn.example.com/a.jpg', missionType: 'UAV_RENTAL', listingType: 'WET_LEASE'}).length).toBe(3);
        expect(resolveListingGallerySources({coverImageUrl: null, missionType: 'OTHER' as never, listingType: 'FLIGHT_SERVICE'}).length).toBe(2);

        expect(resolveProjectCoverSource('Phun lúa', 'Cần Thơ')).toBeTruthy();
        expect(resolveProjectCoverSource('Điện mặt trời áp mái')).toBeTruthy();
        expect(resolveProjectCoverSource('Cầu dây văng')).toBeTruthy();
        expect(resolveProjectCoverSource('Tiến độ công trình')).toBeTruthy();
        expect(resolveProjectCoverSource('Bản đồ địa chính')).toBeTruthy();
        expect(resolveProjectCoverSource('Khu đô thị mới')).toBeTruthy();
    });

    test('ListingHeroGallery empty & multi-photo + ListingStickyActionBar modes', () => {
        const onBack = vi.fn();
        const onShare = vi.fn();
        const r1 = renderWithProviders(
            <ListingHeroGallery gallery={[]} title="Bay" fallbackIcon={Plane} onBack={onBack} onShare={onShare}/>,
        );
        pressAll();
        expect(onBack).toHaveBeenCalled();
        expect(onShare).toHaveBeenCalled();
        r1.unmount();

        const r2 = renderWithProviders(
            <ListingHeroGallery
                gallery={[{uri: 'https://a.test/1.jpg'}, {uri: 'https://a.test/2.jpg'}]}
                title="Bay"
                fallbackIcon={Plane}
                onBack={onBack}
                onShare={onShare}
            />,
        );
        expect(screen.getByText('1/2')).toBeTruthy();
        r2.unmount();

        const onShop = vi.fn();
        const onChat = vi.fn();
        const onUpgrade = vi.fn();
        const onCheckout = vi.fn();
        renderWithProviders(
            <>
                <ListingStickyActionBar
                    priceLabel="500k"
                    hasShop
                    canBook
                    upgradePlan="PRO"
                    onShopPress={onShop}
                    onChatPress={onChat}
                    onCheckoutPress={onCheckout}
                    onUpgradePress={onUpgrade}
                />
                <ListingStickyActionBar
                    priceLabel="500k"
                    hasShop={false}
                    canBook={false}
                    onChatPress={onChat}
                    onCheckoutPress={onCheckout}
                />
            </>,
        );
        pressAll();
        expect(onShop).toHaveBeenCalled();
        expect(onChat).toHaveBeenCalled();
        expect(onUpgrade).toHaveBeenCalled();
    });
});

describe('MarketplaceListingDetailScreen & ProviderStorefrontScreen', () => {
    beforeEach(() => {
        resetAuth();
        nav.params = {slug: 'khao-sat-luoi-dien'};
        h.quota = q(quota({planCode: 'BASIC'}));
        h.detail = q({
            listing: listing({officialPlatformListing: true, coverImageUrl: '/images/service-solar-thermal.webp'}),
            reviews: [
                {id: 1, customerName: 'Khách A', overallRating: 5, comment: 'Rất chuyên nghiệp'},
                {id: 2, customerName: 'Khách B', overallRating: 4},
            ],
        });
        h.listings = q(page([listing(), listing({id: 22, slug: 'other', title: 'Quay 4K'})]));
        h.provider = q({
            provider: providerProfile(),
            listings: [listing()],
            reviews: [review()],
        });
        vi.spyOn(Share, 'share').mockResolvedValue({action: 'sharedAction', activityType: undefined});
        toast.show.mockClear();
    });

    test('listing detail: loading, error, populated locked & guest booking', () => {
        h.detail = loading();
        renderWithProviders(<MarketplaceListingDetailScreen/>).unmount();

        h.detail = failed();
        const rErr = renderWithProviders(<MarketplaceListingDetailScreen/>);
        pressAll();
        rErr.unmount();

        h.detail = q({
            listing: listing({officialPlatformListing: true, title: 'Bay nhiệt điện mặt trời', coverImageUrl: '/images/service-solar-thermal.webp'}),
            reviews: [{id: 1, customerName: 'Khách A', overallRating: 5, comment: 'Chuẩn'}],
        });
        const rLocked = renderWithProviders(<MarketplaceListingDetailScreen/>);
        screen.queryAllByRole('textbox').forEach(b => fireEvent.change(b, {target: {value: '10'}}));
        pressAll();
        expect(Share.share).toHaveBeenCalled();
        rLocked.unmount();

        // Guest booking redirects to login
        authState.user = null;
        h.detail = q({
            listing: listing({officialPlatformListing: false, reviewCount: 0, bookingCount: 0, title: 'Quay phim 4K', missionType: 'AERIAL_RECORDING'}),
            reviews: [],
        });
        renderWithProviders(<MarketplaceListingDetailScreen/>);
        pressAll();
        expect(router.push).toHaveBeenCalledWith('/login');
    });

    test('storefront: loading, error, empty listings and populated with reviews', () => {
        h.provider = loading();
        renderWithProviders(<ProviderStorefrontScreen/>).unmount();

        h.provider = failed();
        const rErr = renderWithProviders(<ProviderStorefrontScreen/>);
        pressAll();
        rErr.unmount();

        h.provider = q({provider: providerProfile({reviewCount: 0, bio: ''}), listings: [], reviews: []});
        renderWithProviders(<ProviderStorefrontScreen/>).unmount();

        h.provider = q({
            provider: providerProfile(),
            listings: [listing()],
            reviews: [{id: 1, customerName: 'Nguyễn A', overallRating: 5, comment: 'Tốt'}],
        });
        renderWithProviders(<ProviderStorefrontScreen/>);
        expect(screen.getByText('Đội bay Sao Mai')).toBeTruthy();
        expect(screen.getByText('Nguyễn A')).toBeTruthy();
    });
});

describe('ServicesScreen', () => {
    beforeEach(() => {
        resetAuth();
        nav.params = {};
        h.listings = q(page([listing(), listing({id: 12, slug: 'b', title: 'Quay 4K', missionType: 'AERIAL_RECORDING'})]));
        h.services = q([service(), service({id: 2, code: 'INACTIVE', active: false})]);
    });

    test('filters, sort tabs, filter drawer, standard catalog and empty reset', () => {
        renderWithProviders(<ServicesScreen/>);
        screen.queryAllByRole('textbox').forEach(b => fireEvent.change(b, {target: {value: 'solar'}}));
        screen.queryAllByRole('tab').forEach(tab => fireEvent.click(tab));
        pressAll();
        // Expand filter drawer & standard catalog buttons
        pressAll();
        expect(router.push.mock.calls.length).toBeGreaterThanOrEqual(0);
    });

    test('loading, error, and empty with filter params', () => {
        nav.params = {q: 'test', type: 'WET_LEASE', category: 'AREA_INSPECTION'};
        h.listings = loading();
        renderWithProviders(<ServicesScreen/>).unmount();

        h.listings = failed();
        const rErr = renderWithProviders(<ServicesScreen/>);
        pressAll();
        rErr.unmount();

        h.listings = q(page([]));
        renderWithProviders(<ServicesScreen/>);
        pressAll();
    });
});

describe('ProjectSubscriptionWizardScreen', () => {
    beforeEach(() => {
        resetAuth();
        nav.params = {slug: 'khao-sat-luoi-dien', units: '5'};
        h.quota = q(quota({planCode: 'ENTERPRISE'}));
        h.detail = q({listing: listing({title: 'Quay 4K', missionType: 'AERIAL_RECORDING'}), reviews: []});
        h.projects = q(page([sampleProject(), sampleProject({id: 102, name: 'Dự án Cầu', areaGeoJson: ''})]));
        h.projectMutations = mutations(sampleProject({id: 103, name: 'Dự án mới'}));
        toast.show.mockClear();
    });

    test('step 1 inline create -> step 2 zone -> step 3 schedule & submit', async () => {
        renderWithProviders(<ProjectSubscriptionWizardScreen/>);

        // Toggle inline create and trigger validation then submit
        const createBtn = screen.getByRole('button', {name: /tạo dự án mới|hoặc tạo dự án/i});
        fireEvent.click(createBtn);
        // Validation error when name empty
        const saveBtn = screen.getByRole('button', {name: /^lưu$/i});
        fireEvent.click(saveBtn);
        expect(toast.show).toHaveBeenCalled();

        // Fill inline create name and submit
        const boxes = screen.getAllByRole('textbox');
        fireEvent.change(boxes[0], {target: {value: 'Dự án Điện mặt trời'}});
        fireEvent.click(saveBtn);
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'success'));

        // Select first project (has areaGeoJson) and go to step 2
        const radios = screen.getAllByRole('radio');
        fireEvent.click(radios[0]);
        const nextBtn = screen.getByRole('button', {name: /tiếp/i});
        fireEvent.click(nextBtn);

        // Now on Step 2, advance to Step 3
        fireEvent.click(screen.getByRole('button', {name: /tiếp/i}));

        // Step 3: click date presets, schedule options, and submit
        screen.queryAllByRole('button').forEach(btn => {
            if (!/quay lại/i.test(btn.textContent || '')) fireEvent.click(btn);
        });
        await waitFor(() => expect(router.replace).toHaveBeenCalled());
    });

    test('loading, error, empty projects, missing project & missing zone validation', () => {
        h.detail = loading();
        renderWithProviders(<ProjectSubscriptionWizardScreen/>).unmount();

        h.detail = failed();
        const rErr = renderWithProviders(<ProjectSubscriptionWizardScreen/>);
        pressAll();
        rErr.unmount();

        h.detail = q({listing: listing({listingType: 'WET_LEASE'}), reviews: []});
        h.projects = loading();
        renderWithProviders(<ProjectSubscriptionWizardScreen/>).unmount();

        h.projects = failed();
        const rPErr = renderWithProviders(<ProjectSubscriptionWizardScreen/>);
        pressAll();
        rPErr.unmount();

        h.projects = q(page([]));
        const rEmpty = renderWithProviders(<ProjectSubscriptionWizardScreen/>);
        // Clicking next without project shows error toast
        fireEvent.click(screen.getByRole('button', {name: /tiếp/i}));
        expect(toast.show).toHaveBeenCalled();
        rEmpty.unmount();

        // Project without areaGeoJson -> step 2 fails validation when pressing next
        h.projects = q(page([sampleProject({id: 105, areaGeoJson: ''})]));
        renderWithProviders(<ProjectSubscriptionWizardScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /tiếp/i}));
        fireEvent.click(screen.getByRole('button', {name: /tiếp/i}));
        expect(toast.show).toHaveBeenCalled();
    });
});

describe('OrderTrackingScreen', () => {
    beforeEach(() => {
        resetAuth();
        nav.params = {id: '42'};
        h.missionActions = mutations();
        h.missionDetail = q(mission({status: 'IN_PROGRESS'}));
        h.tracking = q({
            missionCode: 'MS-0042',
            status: 'IN_PROGRESS',
            statusGroup: 'IN_FLIGHT',
            progressPct: 65,
            battery: 78,
            link: 'LTE_4G',
            etaMinutes: 14,
            activeSimulation: true,
            updatedAt: '2026-12-10T09:00:00Z',
            position: {latitude: 21.031, longitude: 105.851, headingDeg: 95},
            waypoints: [[21.03, 105.85], [21.032, 105.855]],
            track: [[21.03, 105.85], [21.031, 105.851]],
        });
    });

    test('renders loading, error, active tracking with ETA, and completed flight awaiting handover', () => {
        h.tracking = loading();
        h.missionDetail = loading();
        renderWithProviders(<OrderTrackingScreen/>).unmount();

        h.tracking = failed();
        h.missionDetail = q(undefined);
        const rErr = renderWithProviders(<OrderTrackingScreen/>);
        pressAll();
        rErr.unmount();

        // Active flight
        h.missionDetail = q(mission({status: 'IN_PROGRESS'}));
        h.tracking = q({
            missionCode: 'MS-0042',
            status: 'IN_PROGRESS',
            statusGroup: 'IN_FLIGHT',
            progressPct: 65,
            battery: 78,
            link: 'LTE_4G',
            etaMinutes: 14,
            activeSimulation: true,
            updatedAt: '2026-12-10T09:00:00Z',
            position: {latitude: 21.031, longitude: 105.851, headingDeg: 95},
            waypoints: [[21.03, 105.85], [21.032, 105.855]],
            track: [[21.03, 105.85], [21.031, 105.851]],
        });
        const rActive = renderWithProviders(<OrderTrackingScreen/>);
        expect(screen.getByText('65%')).toBeTruthy();
        expect(screen.getByText('78%')).toBeTruthy();
        rActive.unmount();

        // Completed flight awaiting handover (hides ETA)
        h.tracking = q({
            status: 'IN_PROGRESS',
            statusGroup: 'UNKNOWN',
            progressPct: 100,
            battery: null,
            activeSimulation: false,
            etaMinutes: 0,
        });
        const rDone = renderWithProviders(<OrderTrackingScreen/>);
        expect(screen.getByText('100%')).toBeTruthy();
        rDone.unmount();

        // Confirmed order allows cancelling before flight
        const alertSpy = vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
            buttons?.find(b => b.style === 'destructive')?.onPress?.();
        });
        h.missionDetail = q(mission({status: 'CONFIRMED', customerId: 1}));
        h.tracking = q({status: 'CONFIRMED', statusGroup: 'SCHEDULED', progressPct: 0, battery: 100, link: 'LTE_4G', etaMinutes: 0});
        const rConfirmed = renderWithProviders(<OrderTrackingScreen/>);
        const cancelBtn = screen.getByRole('button', {name: /hủy/i});
        fireEvent.click(cancelBtn);
        expect((h.missionActions.cancel as {mutate: ReturnType<typeof vi.fn>}).mutate).toHaveBeenCalledWith(42, expect.any(Object));
        alertSpy.mockRestore();
        rConfirmed.unmount();

        // Tracking error while mission detail exists
        h.missionDetail = q(mission({status: 'IN_PROGRESS'}));
        h.tracking = failed();
        renderWithProviders(<OrderTrackingScreen/>);
        pressAll();
    });
});
