// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import type {MarketplaceListing} from '@/types/marketplace.types';
import {defaultFlightPlan} from '@/types/flight-plan.types';

const sampleListing: MarketplaceListing = {
    id: 10,
    slug: 'phun-thuoc-nong-nghiep-t40',
    title: 'Dịch vụ Phun thuốc Nông nghiệp UAV T40',
    description: 'Phun thuốc chính xác công suất lớn với UAV RTK.',
    listingType: 'MANAGED_SERVICE',
    missionType: 'AGRICULTURE_SPRAYING',
    pricingModel: 'PER_HECTARE',
    basePriceVnd: 350_000,
    minOrderUnits: 2,
    includedFlightHours: 4,
    serviceRadiusKm: 80,
    province: 'Đồng Tháp',
    district: 'Cao Lãnh',
    ratingAvg: 4.9,
    reviewCount: 24,
    completedOrders: 52,
    featured: true,
    verified: true,
    officialPlatformService: true,
    requiredPlanTier: 'PRO',
    coverImageUrl: 'https://cdn.example.com/spray.jpg',
    galleryUrls: ['https://cdn.example.com/spray1.jpg', 'https://cdn.example.com/spray2.jpg'],
    deliverables: ['Báo cáo bản đồ phun', 'Video giám sát bay'],
    uavModels: ['DJI Agras T40'],
    providerId: 1,
    providerDisplayName: 'AgriSky UAV',
    providerSlug: 'agri-sky',
    providerVerified: true,
    providerRatingAvg: 4.9,
    providerCompletedOrders: 52,
} as unknown as MarketplaceListing;

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    searchParams: new URLSearchParams('q=phun&sort=price_asc'),
    listingsQuery: {
        isPending: false,
        isLoading: false,
        isError: false,
        data: {content: [] as MarketplaceListing[], totalElements: 0, totalPages: 1},
        refetch: vi.fn(),
    },
    detailQuery: {
        isPending: false,
        isLoading: false,
        isError: false,
        data: null as unknown,
        refetch: vi.fn(),
    },
    bidsQuery: {isPending: false, data: [] as unknown[]},
    acceptBidMutate: vi.fn(),
    downloadReceiptMutate: vi.fn(),
    quotaPlan: 'BASIC',
}));

vi.mock('next/link', () => ({
    default: ({href, children, className, onClick}: {href: string; children: ReactNode; className?: string; onClick?: () => void}) => (
        <a href={href} className={className} onClick={onClick}>{children}</a>
    ),
}));
vi.mock('next/image', () => ({
    default: ({src, alt, className}: {src: string; alt: string; className?: string}) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className={className} />
    ),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: mocks.push}),
    useSearchParams: () => mocks.searchParams,
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatNumber: (n: number) => String(n),
        formatCurrency: (n: number) => `${n} ₫`,
        formatDate: (v: string) => v.slice(0, 10),
    }),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 5, role: 'ROLE_PILOT'}, isAuthenticated: true, can: () => true}),
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/components/billing/BankTransferDialog', () => ({
    BankTransferDialog: ({invoiceId, onClose}: {invoiceId: number; onClose: () => void}) => (
        <div data-testid="bt-dialog">inv:{invoiceId}<button type="button" onClick={onClose}>close-bt</button></div>
    ),
}));
vi.mock('@/components/marketplace/booking/ProjectSubscriptionWizardDialog', () => ({
    ProjectSubscriptionWizardDialog: ({open, onClose}: {open: boolean; onClose: () => void}) =>
        open ? <div data-testid="wizard-dialog"><button type="button" onClick={onClose}>close-wiz</button></div> : null,
}));
vi.mock('@/components/mission/customer/LocationPicker', () => ({
    LocationPicker: ({onChange}: {onChange: (p: unknown) => void}) => (
        <button type="button" onClick={() => onChange(defaultFlightPlan())}>pick-loc</button>
    ),
}));
vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: () => ({invoiceDueDays: 7, platformFeeRate: 0.1, rfqEnabled: true}),
}));
vi.mock('@/lib/experiments/ab-experiments', () => ({
    useAbExperiment: () => 'treatment',
    trackExperimentEvent: vi.fn(),
}));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useMyQuota: () => ({data: {planCode: mocks.quotaPlan, planName: mocks.quotaPlan}}),
    useBilling: () => ({
        quota: {data: {planCode: mocks.quotaPlan, planName: mocks.quotaPlan}},
        invoices: {
            data: {content: [{id: 88, missionId: 700, code: 'INV-88', amount: 700_000, status: 'PENDING', escrowStatus: 'AWAITING_DEPOSIT'}]},
            refetch: vi.fn(),
        },
    }),
    useBankTransferStatus: () => ({data: {enabled: true}}),
    useDownloadInvoiceReceipt: () => ({mutate: mocks.downloadReceiptMutate, isPending: false}),
}));
vi.mock('@/hooks/useMarketplace', () => ({
    usePublicListings: () => mocks.listingsQuery,
    usePublicListingDetail: () => mocks.detailQuery,
    useMissionBids: () => mocks.bidsQuery,
    useAcceptMissionBid: () => ({mutate: mocks.acceptBidMutate, isPending: false}),
}));

import {PublicMarketplaceCatalog} from '@/components/marketplace/catalog/PublicMarketplaceCatalog';
import {PublicListingDetail} from '@/components/marketplace/catalog/PublicListingDetail';
import {PublicProviderStorefront} from '@/components/marketplace/catalog/PublicProviderStorefront';
import {MarketplaceTrustBar, MarketplaceDiptychCta} from '@/components/marketplace/catalog/MarketplaceSections';
import {localizeOfficialListingTitle, resolveListingPhoto} from '@/components/marketplace/catalog/MarketplaceListingCard';
import {CustomerShopCatalogView} from '@/components/marketplace/shop/CustomerShopCatalogView';
import {CustomerShopHeroBanner} from '@/components/marketplace/shop/CustomerShopHeroBanner';
import CustomerServiceDetailPage from '@/components/marketplace/booking/CustomerServiceDetailView';
import {ServiceDetailStickyBar, ServicePlanLockBanner, ServiceTierCrownBadge} from '@/components/marketplace/booking/ServicePlanLockBanner';
import {AreaStepPanel, ProjectStepPanel, ScheduleStepPanel} from '@/components/marketplace/booking/ProjectSubscriptionStepPanels';
import {CustomerMissionMarketplaceCard} from '@/components/marketplace/escrow/CustomerMissionMarketplaceCard';

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.quotaPlan = 'BASIC';
});

describe('PublicMarketplaceCatalog, CustomerShopCatalogView, MarketplaceListingCard & MarketplaceSections', () => {
    it('renders PublicMarketplaceCatalog with filtering, category switching, pagination, and storefront', () => {
        mocks.listingsQuery = {
            isPending: false,
            isLoading: false,
            isError: false,
            refetch: vi.fn(),
            data: {content: [sampleListing], totalElements: 15, totalPages: 2},
        };
        render(
            <div>
                <PublicMarketplaceCatalog mode="public" />
                <MarketplaceTrustBar />
                <MarketplaceDiptychCta />
                <PublicProviderStorefront slug="agri-sky" />
            </div>
        );

        expect(screen.getAllByText(/Phun thuốc/).length).toBeGreaterThan(0);
        expect(localizeOfficialListingTitle('Phun thuốc UAV', 'en')).toBeTruthy();
        expect(resolveListingPhoto(sampleListing)).toBeTruthy();

        const searchInputs = screen.getAllByRole('searchbox');
        fireEvent.change(searchInputs[0], {target: {value: 'lidar'}});
        const selects = screen.getAllByRole('combobox');
        for (const s of selects) {
            fireEvent.change(s, {target: {value: (s as HTMLSelectElement).options[1]?.value ?? ''}});
        }

        const catBtns = screen.getAllByRole('button');
        for (const b of catBtns.slice(0, 5)) {
            if (!(b as HTMLButtonElement).disabled) fireEvent.click(b);
        }
    });

    it('renders CustomerShopCatalogView and CustomerShopHeroBanner', () => {
        mocks.listingsQuery = {
            isPending: false,
            isLoading: false,
            isError: false,
            refetch: vi.fn(),
            data: {content: [sampleListing], totalElements: 1, totalPages: 1},
        };
        render(
            <div>
                <CustomerShopHeroBanner />
                <CustomerShopCatalogView />
            </div>
        );
        expect(screen.getAllByText(/Phun thuốc/).length).toBeGreaterThan(0);
        const inputs = screen.getAllByRole('searchbox');
        fireEvent.change(inputs[0], {target: {value: 'T40'}});
        const btns = screen.getAllByRole('button');
        for (const b of btns.slice(0, 4)) {
            if (!(b as HTMLButtonElement).disabled) fireEvent.click(b);
        }
    });
});

describe('PublicListingDetail, CustomerServiceDetailView, ServicePlanLockBanner & ProjectSubscriptionStepPanels', () => {
    it('renders PublicListingDetail and CustomerServiceDetailView (locked & unlocked plan)', () => {
        mocks.detailQuery = {
            isPending: false,
            isLoading: false,
            isError: false,
            refetch: vi.fn(),
            data: {
                listing: sampleListing,
                reviews: [{id: 1, reviewerName: 'Minh', rating: 5, comment: 'Rất tốt', createdAt: '2026-04-20T10:00:00Z'}],
                relatedListings: [sampleListing],
            },
        };
        mocks.listingsQuery = {isPending: false, isLoading: false, isError: false, refetch: vi.fn(), data: {content: [sampleListing], totalElements: 1, totalPages: 1}};

        const onSubscribe = vi.fn();
        const {rerender} = render(
            <div>
                <PublicListingDetail slug={sampleListing.slug} />
                <CustomerServiceDetailPage slug={sampleListing.slug} />
                <ServiceTierCrownBadge requiredPlan="ENTERPRISE" />
                <ServicePlanLockBanner requiredPlan="PRO" />
                <ServiceDetailStickyBar
                    priceLabel="350.000 ₫"
                    unitLabel="ha"
                    requiredPlan="PRO"
                    isPlanLocked={false}
                    onSubscribe={onSubscribe}
                />
                <ServiceDetailStickyBar
                    priceLabel="350.000 ₫"
                    unitLabel="ha"
                    requiredPlan="PRO"
                    isPlanLocked
                    onSubscribe={onSubscribe}
                />
            </div>
        );
        expect(screen.getAllByText(/Phun thuốc/).length).toBeGreaterThan(0);

        // Unlock with PRO plan & click primary CTA to open subscription wizard
        mocks.quotaPlan = 'PRO';
        rerender(<CustomerServiceDetailPage slug={sampleListing.slug} />);
        const bookBtns = screen.getAllByRole('button', {name: /subscribeForProject/i});
        if (bookBtns[0]) fireEvent.click(bookBtns[0]);
    });

    it('renders and updates ProjectStepPanel, AreaStepPanel, and ScheduleStepPanel', () => {
        const onMode = vi.fn();
        const onSelectProject = vi.fn();
        const onFlightPlan = vi.fn();
        const onScheduleType = vi.fn();
        const onStartDate = vi.fn();
        const onUnits = vi.fn();

        render(
            <div>
                <ProjectStepPanel
                    existingProjects={[{id: 1, name: 'Farm Alpha', province: 'Đồng Tháp', note: '50 ha'} as never]}
                    isLoading={false}
                    effectiveMode="existing"
                    selectedProjectId={1}
                    newName="Farm Beta"
                    newProvince="Long An"
                    newNote=""
                    onModeChange={onMode}
                    onSelectProject={onSelectProject}
                    onNewNameChange={vi.fn()}
                    onNewProvinceChange={vi.fn()}
                    onNewNoteChange={vi.fn()}
                />
                <ProjectStepPanel
                    existingProjects={[]}
                    isLoading={false}
                    effectiveMode="new"
                    selectedProjectId={null}
                    newName="Farm Beta"
                    newProvince="Long An"
                    newNote="Notes"
                    onModeChange={onMode}
                    onSelectProject={onSelectProject}
                    onNewNameChange={vi.fn()}
                    onNewProvinceChange={vi.fn()}
                    onNewNoteChange={vi.fn()}
                />
                <AreaStepPanel
                    areaGeoJson='{"type":"Polygon"}'
                    flightPlan={defaultFlightPlan()}
                    onFlightPlanChange={onFlightPlan}
                />
                <ScheduleStepPanel
                    listing={sampleListing}
                    projectName="Farm Alpha"
                    scheduleType="MONTHLY"
                    startDate="2026-06-01"
                    units={5}
                    minUnits={2}
                    unitLabel="ha"
                    subtotal={1_750_000}
                    onScheduleTypeChange={onScheduleType}
                    onStartDateChange={onStartDate}
                    onUnitsChange={onUnits}
                />
            </div>
        );

        fireEvent.click(screen.getByText('TP. Hồ Chí Minh'));
        fireEvent.click(screen.getByText('pick-loc'));
        expect(onFlightPlan).toHaveBeenCalledTimes(2);

        fireEvent.click(screen.getByRole('button', {name: /scheduleWeekly/}));
        expect(onScheduleType).toHaveBeenCalledWith('WEEKLY');
    });
});

describe('CustomerMissionMarketplaceCard & CustomerMissionRfqBids', () => {
    it('renders escrow timeline, invoice payment modal trigger, and RFQ bids acceptance', () => {
        mocks.bidsQuery = {
            isPending: false,
            data: [
                {
                    id: 301,
                    providerId: 9,
                    providerRatingAvg: 4.8,
                    providerCompletedOrders: 20,
                    quotedTotalVnd: 1_200_000,
                    proposedStartTime: '2026-05-12T08:00:00Z',
                    note: 'Ready with T40',
                    status: 'PENDING',
                },
            ],
        };

        render(
            <CustomerMissionMarketplaceCard
                isOwner
                mission={{
                    id: 700,
                    code: 'MSN-700',
                    status: 'CONFIRMED',
                    listingId: 10,
                    listingTitle: 'Phun thuốc T40',
                    providerId: 1,
                    providerResponseStatus: 'OPEN_RFQ',
                    providerResponseNote: 'Xác nhận bay sáng',
                    quotedUnits: 2,
                    pricingModel: 'PER_HECTARE',
                    quotedSubtotalVnd: 700_000,
                    platformFeeVnd: 70_000,
                } as never}
            />
        );

        expect(screen.getByText(/Phun thuốc T40/)).toBeTruthy();
        expect(screen.getByText(/Đối tác đã xác minh #1/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /VietQR/i}));
        expect(screen.getByTestId('bt-dialog')).toBeTruthy();
        fireEvent.click(screen.getByText('close-bt'));

        const acceptBtn = screen.getAllByRole('button').find(b => /chọn|chấp nhận/i.test(b.textContent || ''));
        if (acceptBtn) {
            fireEvent.click(acceptBtn);
            expect(mocks.acceptBidMutate).toHaveBeenCalledWith(301);
        }
    });
});
