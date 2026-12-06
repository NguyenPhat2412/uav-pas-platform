// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';

const mm = vi.hoisted(() => ({
    routerPush: vi.fn(),
    searchQuery: '',
    abVariant: 'treatment' as 'control' | 'treatment',
    toastSuccess: vi.fn(),
    projectsQuery: {isLoading: false, data: {content: [] as unknown[]}},
    createProject: {isPending: false, mutateAsync: vi.fn()},
    createSubscription: {isPending: false, mutateAsync: vi.fn()},
    publicListings: {isLoading: false, isError: false, isFetching: false, isPlaceholderData: false, data: null as unknown, refetch: vi.fn()},
    invoices: {data: {content: [] as unknown[]}, refetch: vi.fn()},
    transferStatus: {data: {enabled: true} as {enabled: boolean} | undefined},
    downloadReceipt: {isPending: false, mutate: vi.fn()},
    bidsQuery: {isLoading: false, data: [] as unknown[]},
    acceptBid: {isPending: false, isError: false, error: null as Error | null, mutate: vi.fn()},
    siteInfo: {invoiceDueDays: 7, requireEscrowBeforeStart: true},
}));

vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: mm.routerPush, replace: vi.fn()}),
    useSearchParams: () => new URLSearchParams(mm.searchQuery),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatNumber: (n: number) => String(n),
        formatCurrency: (n: number) => `${n} ₫`,
        formatDate: (v: Date | string) => String(v).slice(0, 10),
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {success: (...a: unknown[]) => mm.toastSuccess(...a)},
}));
vi.mock('@/hooks/useDialogFocusTrap', () => ({useDialogFocusTrap: vi.fn()}));
vi.mock('@/hooks/useCustomerProjects', () => ({
    useCustomerProjects: () => mm.projectsQuery,
    useProjectActions: () => ({createProject: mm.createProject, createSubscription: mm.createSubscription}),
}));
vi.mock('@/hooks/useMarketplace', () => ({
    usePublicListings: () => mm.publicListings,
    useMissionBids: () => mm.bidsQuery,
    useAcceptMissionBid: () => mm.acceptBid,
}));
vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: () => mm.siteInfo,
}));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useBilling: () => ({invoices: mm.invoices}),
    useBankTransferStatus: () => mm.transferStatus,
    useDownloadInvoiceReceipt: () => mm.downloadReceipt,
}));
vi.mock('@/lib/experiments/ab-experiments', () => ({
    useAbExperiment: () => mm.abVariant,
}));
vi.mock('@/components/marketplace/booking/ProjectSubscriptionStepPanels', () => ({
    ProjectStepPanel: ({
        onModeChange,
        onNewNameChange,
        onNewProvinceChange,
        onNewNoteChange,
    }: {
        onModeChange: (m: 'existing' | 'new') => void;
        onNewNameChange: (v: string) => void;
        onNewProvinceChange: (v: string) => void;
        onNewNoteChange: (v: string) => void;
    }) => (
        <div data-testid="wiz-step1">
            <button type="button" data-testid="wiz-mode-new" onClick={() => onModeChange('new')}>new</button>
            <button type="button" data-testid="wiz-fill-proj" onClick={() => {
                onNewNameChange('Dự án X');
                onNewProvinceChange('Đồng Nai');
                onNewNoteChange('Ghi chú');
            }}>fill</button>
            <button type="button" data-testid="wiz-bad-proj" onClick={() => {
                onNewNameChange('A');
                onNewProvinceChange('');
            }}>bad</button>
        </div>
    ),
    AreaStepPanel: ({onFlightPlanChange}: {onFlightPlanChange: (fp: unknown) => void}) => (
        <div data-testid="wiz-step2">
            <button type="button" data-testid="wiz-set-area" onClick={() => onFlightPlanChange({
                areaType: 'POLYGON',
                vertices: [[10.9, 106.8], [10.91, 106.8], [10.91, 106.81]],
                altitudeAglMeters: 90,
                permitSupport: true,
            })}>set-area</button>
            <button type="button" data-testid="wiz-clear-area" onClick={() => onFlightPlanChange({
                areaType: 'POLYGON',
                vertices: [],
                altitudeAglMeters: 90,
                permitSupport: true,
            })}>clear-area</button>
        </div>
    ),
    ScheduleStepPanel: ({onStartDateChange}: {onStartDateChange: (v: string) => void}) => (
        <div data-testid="wiz-step3">
            <button type="button" data-testid="wiz-bad-date" onClick={() => onStartDateChange('')}>bad-date</button>
            <button type="button" data-testid="wiz-good-date" onClick={() => onStartDateChange('2026-06-01')}>good-date</button>
        </div>
    ),
}));
vi.mock('@/components/marketplace/catalog/MarketplaceFilterBar', () => ({
    MarketplaceFilterBar: (props: {
        onKeywordChange: (v: string) => void;
        onListingTypeChange: (v: string) => void;
        onMissionTypeChange: (v: string) => void;
        onPricingModelChange: (v: string) => void;
        onProvinceChange: (v: string) => void;
        onSortByChange: (v: string) => void;
    }) => (
        <div data-testid="filter-bar">
            <button type="button" data-testid="fb-kw" onClick={() => props.onKeywordChange('drone')}>kw</button>
            <button type="button" data-testid="fb-lt" onClick={() => props.onListingTypeChange('UAV_RENTAL')}>lt</button>
            <button type="button" data-testid="fb-lt-clear" onClick={() => props.onListingTypeChange('')}>lt0</button>
            <button type="button" data-testid="fb-mt" onClick={() => props.onMissionTypeChange('MAPPING')}>mt</button>
            <button type="button" data-testid="fb-mt-clear" onClick={() => props.onMissionTypeChange('')}>mt0</button>
            <button type="button" data-testid="fb-pm" onClick={() => props.onPricingModelChange('PER_HECTARE')}>pm</button>
            <button type="button" data-testid="fb-prov" onClick={() => props.onProvinceChange('Hà Nội')}>prov</button>
            <button type="button" data-testid="fb-sort" onClick={() => props.onSortByChange('rating')}>sort</button>
        </div>
    ),
}));
vi.mock('@/components/marketplace/catalog/MarketplaceListingCard', () => ({
    MarketplaceListingCard: ({item}: {item: {id: number; title: string}}) => <div data-testid={`card-${item.id}`}>{item.title}</div>,
}));
vi.mock('@/components/marketplace/shop/CustomerShopCategoryStrip', () => ({
    CustomerShopCategoryStrip: ({onSelect}: {onSelect: (c: {key: string; missionType?: string; listingType?: string}) => void}) => (
        <button type="button" data-testid="cat-strip-btn" onClick={() => onSelect({key: 'mapping', missionType: 'MAPPING'})}>cat</button>
    ),
}));
vi.mock('@/components/marketplace/shop/CustomerShopHeroBanner', () => ({
    CustomerShopHeroBanner: () => <div data-testid="shop-hero" />,
}));
vi.mock('@/components/marketplace/escrow/CustomerMissionRfqBids', () => ({
    CustomerMissionRfqBids: ({onAcceptBid}: {onAcceptBid: (id: number) => void}) => (
        <button type="button" data-testid="accept-bid-btn" onClick={() => onAcceptBid(88)}>accept</button>
    ),
}));
vi.mock('@/components/billing/BankTransferDialog', () => ({
    BankTransferDialog: ({onClose}: {onClose: () => void}) => (
        <div data-testid="escrow-bank-dialog">
            <button type="button" data-testid="escrow-bank-close" onClick={onClose}>close</button>
        </div>
    ),
}));

import {ProviderDocumentsSection} from '@/components/marketplace/provider/ProviderDocumentsSection';
import {ProjectSubscriptionWizardDialog} from '@/components/marketplace/booking/ProjectSubscriptionWizardDialog';
import {PublicMarketplaceCatalog} from '@/components/marketplace/catalog/PublicMarketplaceCatalog';
import {CustomerShopCatalogView} from '@/components/marketplace/shop/CustomerShopCatalogView';
import {CustomerMissionMarketplaceCard} from '@/components/marketplace/escrow/CustomerMissionMarketplaceCard';

const sampleListing = {
    id: 10,
    title: 'Bay khảo sát 3D',
    province: 'Đồng Nai',
    pricingModel: 'PER_HECTARE',
    basePriceVnd: 500_000,
    minBookingUnits: 2,
};

describe('ProviderDocumentsSection branch coverage', () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('covers file validation, upload/replace/discard/error, submit validation, openDocument, retryThumbOnce, delete, and null/empty profiles', async () => {
        const onUpload = vi.fn();
        const onDiscard = vi.fn();
        const onDownloadUrl = vi.fn();
        const onAdd = vi.fn();
        const onDelete = vi.fn();
        const onError = vi.fn();
        const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
        const origCreateObj = URL.createObjectURL;
        const origRevokeObj = URL.revokeObjectURL;
        URL.createObjectURL = vi.fn(() => 'blob:preview');
        URL.revokeObjectURL = vi.fn();

        try {
            // 1. Null profile
            const rNull = render(
                <ProviderDocumentsSection
                    profile={null}
                    providerType="INDIVIDUAL"
                    isAdding={false}
                    onUploadFile={onUpload}
                    onGetDocumentDownloadUrl={onDownloadUrl}
                    onAddDocument={onAdd}
                    onDeleteDocument={onDelete}
                    onError={onError}
                />,
            );
            expect(screen.getByText(/Hãy lưu thông tin đối tác/)).toBeTruthy();
            rNull.unmount();

            // 2. Populated COMPANY profile with APPROVED, REJECTED (with reviewerNote), and PENDING docs (with & without mediaAssetId, image thumb)
            const profile = {
                id: 1,
                documents: [
                    {id: 1, documentType: 'PILOT_CERTIFICATE', title: 'Bằng bay', status: 'APPROVED', mediaAssetId: 50, downloadUrl: 'https://cdn.uav.vn/a.png', documentNumber: 'NB-1'},
                    {id: 2, documentType: 'BUSINESS_LICENSE', title: 'GPKD', status: 'REJECTED', reviewerNote: 'Mờ ảnh', mediaAssetId: null, fileUrl: 'https://cdn.uav.vn/gpkd.pdf'},
                    {id: 3, documentType: 'FLIGHT_PERMIT', title: 'Phép bay', status: 'PENDING', mediaAssetId: 51, fileUrl: 'https://cdn.uav.vn/fb.jpg'},
                    {id: 4, documentType: 'OTHER', title: 'Khác', status: 'PENDING', mediaAssetId: null, fileUrl: 'invalid-url'},
                ],
            };

            const {unmount} = render(
                <ProviderDocumentsSection
                    profile={profile as never}
                    providerType="COMPANY"
                    isAdding={false}
                    onUploadFile={onUpload}
                    onDiscardUpload={onDiscard}
                    onGetDocumentDownloadUrl={onDownloadUrl}
                    onAddDocument={onAdd}
                    onDeleteDocument={onDelete}
                    onError={onError}
                />,
            );

            // openDocument: no mediaAssetId -> opens fallbackHref directly
            fireEvent.click(screen.getByRole('button', {name: /GPKD/}));
            expect(openSpy).toHaveBeenCalledWith('https://cdn.uav.vn/gpkd.pdf', '_blank', 'noopener,noreferrer');

            // openDocument: with mediaAssetId -> success fresh url (via thumb button), error -> onError, non-http fallback
            onDownloadUrl.mockResolvedValueOnce({mediaId: 50, url: 'https://cdn.uav.vn/fresh.png'});
            fireEvent.click(screen.getAllByRole('button', {name: 'Bằng bay'})[0]);
            await waitFor(() => expect(openSpy).toHaveBeenCalledWith('https://cdn.uav.vn/fresh.png', '_blank', 'noopener,noreferrer'));

            onDownloadUrl.mockRejectedValueOnce(new Error('link expired'));
            fireEvent.click(screen.getAllByRole('button', {name: /Phép bay/})[0]);
            await waitFor(() => expect(onError).toHaveBeenCalledWith('link expired'));

            onDownloadUrl.mockResolvedValueOnce({mediaId: 51, url: ''});
            fireEvent.click(screen.getAllByRole('button', {name: /Phép bay/})[1]);
            await waitFor(() => expect(openSpy).toHaveBeenCalledWith('https://cdn.uav.vn/fb.jpg', '_blank', 'noopener,noreferrer'));

            // retryThumbOnce on img onError (success then second call skipped via retriedThumbsRef)
            const thumb = screen.getByAltText('Phép bay');
            onDownloadUrl.mockResolvedValueOnce({mediaId: 51, url: 'https://cdn.uav.vn/retried.jpg'});
            fireEvent.error(thumb);
            await waitFor(() => expect(onDownloadUrl).toHaveBeenCalledTimes(4));
            fireEvent.error(thumb); // ignored second time

            // Click delete on non-approved doc
            const deleteBtns = screen.getAllByLabelText('Xoá tài liệu');
            fireEvent.click(deleteBtns[1]);
            expect(onDelete).toHaveBeenCalledWith(2);

            // Click quick "Chọn tải lên" rule button
            const quickBtns = screen.getAllByText('Chọn tải lên');
            fireEvent.click(quickBtns[0]);

            // Form inputs + submit validation errors (invalid url, missing file/url, add failure)
            fireEvent.change(screen.getByLabelText('Loại tài liệu pháp lý'), {target: {value: 'BUSINESS_LICENSE'}});
            fireEvent.change(screen.getByLabelText('Tên chứng chỉ hoặc giấy phép'), {target: {value: 'Giấy phép mới'}});
            fireEvent.change(screen.getByLabelText('Số hiệu hồ sơ'), {target: {value: 'SH-99'}});
            fireEvent.change(screen.getByLabelText('Liên kết tài liệu minh chứng'), {target: {value: 'ftp://bad'}});
            fireEvent.click(screen.getByText('Thêm hồ sơ'));
            expect(onError).toHaveBeenCalledWith(expect.stringContaining('http://'));

            fireEvent.change(screen.getByLabelText('Liên kết tài liệu minh chứng'), {target: {value: ''}});
            fireEvent.click(screen.getByText('Thêm hồ sơ'));
            expect(onError).toHaveBeenCalledWith(expect.stringContaining('Vui lòng chọn tải tệp'));

            // File input: click trigger button, bad mime type, oversized >25MB, upload error, image upload, replace with pdf (discards previous!), clear, re-upload & submit success
            fireEvent.click(screen.getByText('Tải ảnh / PDF hồ sơ'));
            const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;

            fireEvent.change(fileInput, {target: {files: [new File(['x'], 'bad.exe', {type: 'application/octet-stream'})]}});
            expect(onError).toHaveBeenCalledWith(expect.stringContaining('Chỉ chấp nhận'));

            const bigFile = new File(['x'], 'big.pdf', {type: 'application/pdf'});
            Object.defineProperty(bigFile, 'size', {value: 30_000_000});
            fireEvent.change(fileInput, {target: {files: [bigFile]}});
            expect(onError).toHaveBeenCalledWith(expect.stringContaining('vượt quá 25 MB'));

            onUpload.mockRejectedValueOnce(new Error('Upload fail'));
            fireEvent.change(fileInput, {target: {files: [new File(['x'], 'a.png', {type: 'image/png'})]}});
            await waitFor(() => expect(onError).toHaveBeenCalledWith('Upload fail'));

            onUpload.mockResolvedValueOnce({mediaId: 700});
            fireEvent.change(fileInput, {target: {files: [new File(['x'], 'a.png', {type: 'image/png'})]}});
            await waitFor(() => expect(screen.getByText('a.png')).toBeTruthy());

            // Clear uploaded file discards 700
            fireEvent.click(screen.getByLabelText('Gỡ tệp đã chọn'));
            expect(onDiscard).toHaveBeenCalledWith(700);

            // Upload PDF then submit -> fails then succeeds
            onUpload.mockResolvedValueOnce({mediaId: 701});
            fireEvent.change(fileInput, {target: {files: [new File(['%PDF'], 'b.pdf', {type: 'application/pdf'})]}});
            await waitFor(() => expect(screen.getByText('b.pdf')).toBeTruthy());

            onAdd.mockRejectedValueOnce(new Error('Add err')).mockResolvedValueOnce({});
            fireEvent.click(screen.getByText('Thêm hồ sơ'));
            await waitFor(() => expect(onError).toHaveBeenCalledWith('Add err'));

            fireEvent.click(screen.getByText('Thêm hồ sơ'));
            await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(2));

            // Upload one more and unmount to trigger orphan discard cleanup
            onUpload.mockResolvedValueOnce({mediaId: 702});
            fireEvent.change(fileInput, {target: {files: [new File(['x'], 'c.png', {type: 'image/png'})]}});
            await waitFor(() => expect(screen.getByText('c.png')).toBeTruthy());
            unmount();
            expect(onDiscard).toHaveBeenCalledWith(702);
        } finally {
            URL.createObjectURL = origCreateObj;
            URL.revokeObjectURL = origRevokeObj;
        }
    });
});

describe('ProjectSubscriptionWizardDialog branch coverage', () => {
    beforeEach(() => {
        mm.routerPush.mockReset();
        mm.toastSuccess.mockReset();
        mm.projectsQuery = {isLoading: false, data: {content: []}};
        mm.createProject = {isPending: false, mutateAsync: vi.fn()};
        mm.createSubscription = {isPending: false, mutateAsync: vi.fn()};
    });
    afterEach(cleanup);

    it('covers closed state, new project validation/404/generic error/success, step navigation, area missing, subscription validation/error/success', async () => {
        const onClose = vi.fn();

        // Closed -> null
        const rClosed = render(<ProjectSubscriptionWizardDialog open={false} listing={sampleListing as never} onClose={onClose} />);
        expect(rClosed.container.firstChild).toBeNull();
        rClosed.unmount();

        // Open with empty projects -> forces 'new' mode
        const r1 = render(<ProjectSubscriptionWizardDialog open listing={sampleListing as never} onClose={onClose} />);
        // Step 1 cancel closes dialog
        fireEvent.click(screen.getByText('common.cancel'));
        expect(onClose).toHaveBeenCalledTimes(1);

        // Bad project -> validation error
        fireEvent.click(screen.getByTestId('wiz-bad-proj'));
        fireEvent.click(screen.getByText('marketplaceShop.nextStep'));
        expect(screen.getByText('missionForm.checkErrors')).toBeTruthy();

        // Valid project -> 404 API error, then generic error, then success -> Step 2
        fireEvent.click(screen.getByTestId('wiz-fill-proj'));
        mm.createProject.mutateAsync
            .mockRejectedValueOnce(new ApiError(404, 'NF', 'nf'))
            .mockRejectedValueOnce(new Error('DB fail'))
            .mockResolvedValueOnce({id: 33});
        fireEvent.click(screen.getByText('marketplaceShop.nextStep'));
        await waitFor(() => expect(screen.getByText('marketplaceShop.bookingApiUnavailable')).toBeTruthy());
        fireEvent.click(screen.getByText('marketplaceShop.nextStep'));
        await waitFor(() => expect(screen.getByText('DB fail')).toBeTruthy());
        fireEvent.click(screen.getByText('marketplaceShop.nextStep'));
        await waitFor(() => expect(screen.getByTestId('wiz-step2')).toBeTruthy());

        // Step 2 without area -> areaMissing error
        fireEvent.click(screen.getByText('marketplaceShop.nextStep'));
        expect(screen.getByText('marketplaceShop.areaMissing')).toBeTruthy();

        // Set area -> Step 3 -> go back to Step 2 -> back to Step 1 -> forward to Step 3
        fireEvent.click(screen.getByTestId('wiz-set-area'));
        fireEvent.click(screen.getByText('marketplaceShop.nextStep'));
        expect(screen.getByTestId('wiz-step3')).toBeTruthy();
        fireEvent.click(screen.getByText('marketplaceShop.prevStep'));
        expect(screen.getByTestId('wiz-step2')).toBeTruthy();
        fireEvent.click(screen.getByText('marketplaceShop.prevStep'));
        expect(screen.getByTestId('wiz-step1')).toBeTruthy();
        r1.unmount();

        // Existing project with areaGeoJson pre-populated -> step 1 -> 2 -> 3 -> confirm validation/404/success (with & without firstMissionId)
        mm.projectsQuery.data = {
            content: [{
                id: 44,
                name: 'Dự án Có sẵn',
                province: 'Hà Nội',
                areaGeoJson: JSON.stringify({type: 'Polygon', coordinates: [[[105.8, 21.0], [105.9, 21.0], [105.9, 21.1], [105.8, 21.0]]]}),
            }],
        };
        render(<ProjectSubscriptionWizardDialog open listing={sampleListing as never} initialUnits={3} onClose={onClose} />);
        fireEvent.click(screen.getByText('marketplaceShop.nextStep'));
        expect(screen.getByTestId('wiz-step2')).toBeTruthy();
        fireEvent.click(screen.getByText('marketplaceShop.nextStep'));
        expect(screen.getByTestId('wiz-step3')).toBeTruthy();

        // Invalid startDate -> checkErrors
        fireEvent.click(screen.getByTestId('wiz-bad-date'));
        fireEvent.click(screen.getByText('marketplaceShop.confirmBooking'));
        expect(screen.getByText('missionForm.checkErrors')).toBeTruthy();

        // Valid date -> 404 error, generic error, success with firstMissionId, success without firstMissionId
        fireEvent.click(screen.getByTestId('wiz-good-date'));
        mm.createSubscription.mutateAsync
            .mockRejectedValueOnce(new ApiError(404, 'NF', 'nf'))
            .mockRejectedValueOnce(new Error('Sub fail'))
            .mockResolvedValueOnce({firstMissionId: 900})
            .mockResolvedValueOnce({});
        fireEvent.click(screen.getByText('marketplaceShop.confirmBooking'));
        await waitFor(() => expect(screen.getByText('marketplaceShop.bookingApiUnavailable')).toBeTruthy());
        fireEvent.click(screen.getByText('marketplaceShop.confirmBooking'));
        await waitFor(() => expect(screen.getByText('Sub fail')).toBeTruthy());
        fireEvent.click(screen.getByText('marketplaceShop.confirmBooking'));
        await waitFor(() => expect(mm.routerPush).toHaveBeenCalledWith('/customer/missions/900'));
        fireEvent.click(screen.getByText('marketplaceShop.confirmBooking'));
        await waitFor(() => expect(mm.routerPush).toHaveBeenCalledWith('/customer/projects?project=44'));
    });
});

describe('PublicMarketplaceCatalog, CustomerShopCatalogView & CustomerMissionMarketplaceCard branch coverage', () => {
    beforeEach(() => {
        mm.searchQuery = '';
        mm.abVariant = 'treatment';
        mm.publicListings = {isLoading: false, isError: false, isFetching: false, isPlaceholderData: false, data: null, refetch: vi.fn()};
        mm.invoices = {data: {content: []}, refetch: vi.fn()};
        mm.transferStatus = {data: {enabled: true}};
        mm.downloadReceipt = {isPending: false, mutate: vi.fn()};
        mm.bidsQuery = {isLoading: false, data: []};
        mm.acceptBid = {isPending: false, isError: false, error: null, mutate: vi.fn()};
        mm.siteInfo = {invoiceDueDays: 7, requireEscrowBeforeStart: true};
    });
    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('covers PublicMarketplaceCatalog filter callbacks, reset, loading, error+retry, empty filtered/unfiltered, pagination, portal mode', () => {
        mm.searchQuery = 'q=uav&category=MAPPING&sort=rating';
        mm.publicListings = {isLoading: true, isError: false, isFetching: false, isPlaceholderData: false, data: null, refetch: vi.fn()};
        const r1 = render(<PublicMarketplaceCatalog mode="portal" />);
        expect(screen.getByLabelText('common.loading')).toBeTruthy();
        r1.unmount();

        mm.publicListings.isLoading = false;
        mm.publicListings.isError = true;
        const r2 = render(<PublicMarketplaceCatalog mode="public" />);
        fireEvent.click(screen.getByText('common.retry'));
        expect(mm.publicListings.refetch).toHaveBeenCalled();
        r2.unmount();

        mm.abVariant = 'control';
        mm.publicListings.isError = false;
        mm.publicListings.data = {content: [], totalElements: 0, totalPages: 0};
        const r3 = render(<PublicMarketplaceCatalog mode="public" />);
        expect(screen.getByText('publicSite.catalog.emptyFiltered')).toBeTruthy();
        // Reset filters switches to emptyDefault
        fireEvent.click(screen.getByText('publicSite.catalog.resetFilters'));
        expect(screen.getByText('publicSite.catalog.emptyDefault')).toBeTruthy();
        // Trigger all filter bar callbacks & category strip
        fireEvent.click(screen.getByTestId('fb-kw'));
        fireEvent.click(screen.getByTestId('fb-lt'));
        fireEvent.click(screen.getByTestId('fb-lt-clear'));
        fireEvent.click(screen.getByTestId('fb-mt'));
        fireEvent.click(screen.getByTestId('fb-mt-clear'));
        fireEvent.click(screen.getByTestId('fb-pm'));
        fireEvent.click(screen.getByTestId('fb-prov'));
        fireEvent.click(screen.getByTestId('fb-sort'));
        fireEvent.click(screen.getByTestId('cat-strip-btn'));
        r3.unmount();

        // Populated with pagination next/prev
        mm.searchQuery = '';
        mm.publicListings.data = {content: [{id: 1, title: 'Svc 1'}], totalElements: 20, totalPages: 3};
        render(<PublicMarketplaceCatalog mode="public" />);
        fireEvent.click(screen.getByText('publicSite.catalog.nextPage'));
        fireEvent.click(screen.getByText('publicSite.catalog.prevPage'));
    });

    it('covers CustomerShopCatalogView debounce, province/sort/category/reset, loading, error+retry, empty, placeholderData, pagination', () => {
        mm.searchQuery = 'q=bay&listingType=UAV_RENTAL';
        mm.publicListings.isLoading = true;
        const r1 = render(<CustomerShopCatalogView />);
        expect(screen.getByLabelText('common.loading')).toBeTruthy();
        r1.unmount();

        mm.publicListings.isLoading = false;
        mm.publicListings.isError = true;
        const r2 = render(<CustomerShopCatalogView />);
        fireEvent.click(screen.getByText('common.retry'));
        expect(mm.publicListings.refetch).toHaveBeenCalled();
        r2.unmount();

        vi.useFakeTimers();
        mm.publicListings.isError = false;
        mm.publicListings.data = {content: [], totalElements: 0, totalPages: 0};
        const r3 = render(<CustomerShopCatalogView />);
        expect(screen.getByText('publicSite.catalog.emptyFiltered')).toBeTruthy();
        fireEvent.change(screen.getByPlaceholderText('marketplaceShop.searchPlaceholder'), {target: {value: 'lidar'}});
        act(() => {
            vi.advanceTimersByTime(300);
        });
        fireEvent.change(screen.getByPlaceholderText('publicSite.catalog.provincePlaceholder'), {target: {value: 'Đà Nẵng'}});
        fireEvent.change(screen.getByLabelText('publicSite.catalog.sortBy'), {target: {value: 'price_asc'}});
        fireEvent.click(screen.getByTestId('cat-strip-btn'));
        fireEvent.click(screen.getAllByText('publicSite.catalog.resetFilters')[0]);
        expect(screen.getByText('publicSite.catalog.emptyDefault')).toBeTruthy();
        r3.unmount();
        vi.useRealTimers();

        mm.searchQuery = '';
        mm.publicListings.isPlaceholderData = true;
        mm.publicListings.data = {content: [{id: 5, title: 'Shop Item'}], totalElements: 24, totalPages: 2};
        render(<CustomerShopCatalogView />);
        fireEvent.click(screen.getByText('publicSite.catalog.nextPage'));
        fireEvent.click(screen.getByText('publicSite.catalog.prevPage'));
    });

    it('covers CustomerMissionMarketplaceCard null state, all escrow statuses, DRAFT hint, DISPUTED/REFUNDED alerts, PDF download, VietQR dialog, and RFQ bids', () => {
        // 1. No marketplace context & no bids -> null
        const r0 = render(<CustomerMissionMarketplaceCard mission={{id: 1, status: 'DRAFT'} as never} isOwner />);
        expect(r0.container.firstChild).toBeNull();
        r0.unmount();

        // 2. DRAFT with quotedSubtotalVnd & no invoice -> step 0 & DRAFT hint
        const r1 = render(
            <CustomerMissionMarketplaceCard
                mission={{id: 10, status: 'DRAFT', listingId: 1, listingTitle: 'Gói A', providerResponseNote: 'Sẵn sàng', quotedSubtotalVnd: 1_000_000, bookingUnits: 2, unitPriceSnapshotVnd: 500_000, pricingModelSnapshot: 'PER_HECTARE'} as never}
                isOwner
            />,
        );
        expect(screen.getByText(/Nhấn/)).toBeTruthy();
        r1.unmount();

        // 3. PENDING invoice -> VietQR button opens & closes dialog + requireEscrowBeforeStart notice
        mm.invoices.data = {content: [{id: 50, missionId: 11, code: 'INV-50', amount: 1_000_000, status: 'PENDING', escrowStatus: 'UNFUNDED'}]};
        const r2 = render(<CustomerMissionMarketplaceCard mission={{id: 11, status: 'PENDING_CONFIRMATION', listingId: 1} as never} isOwner />);
        expect(screen.getByText(/Cấu hình an toàn giao dịch/)).toBeTruthy();
        fireEvent.click(screen.getByText(/Quét VietQR/));
        expect(screen.getByTestId('escrow-bank-dialog')).toBeTruthy();
        fireEvent.click(screen.getByTestId('escrow-bank-close'));
        expect(mm.invoices.refetch).toHaveBeenCalled();
        r2.unmount();

        // 4. PAID + HELD (IN_PROGRESS -> step 3) + Biên lai PDF download click
        mm.invoices.data = {content: [{id: 51, missionId: 12, code: 'INV-51', amount: 2_000_000, status: 'PAID', escrowStatus: 'HELD'}]};
        const r3 = render(<CustomerMissionMarketplaceCard mission={{id: 12, status: 'IN_PROGRESS', listingId: 1} as never} isOwner />);
        fireEvent.click(screen.getByText(/Biên lai PDF/));
        expect(mm.downloadReceipt.mutate).toHaveBeenCalledWith({id: 51, code: 'INV-51'});
        r3.unmount();

        // 5. PAID + RELEASED -> step 4
        mm.invoices.data = {content: [{id: 52, missionId: 13, code: 'INV-52', amount: 2_000_000, status: 'PAID', escrowStatus: 'RELEASED'}]};
        const r4 = render(<CustomerMissionMarketplaceCard mission={{id: 13, status: 'COMPLETED', listingId: 1} as never} isOwner />);
        expect(screen.getByText(/Giao dịch Sàn UAV/)).toBeTruthy();
        r4.unmount();

        // 6. DISPUTED alert
        mm.invoices.data = {content: [{id: 53, missionId: 14, code: 'INV-53', amount: 2_000_000, status: 'PAID', escrowStatus: 'DISPUTED'}]};
        const r5 = render(<CustomerMissionMarketplaceCard mission={{id: 14, status: 'COMPLETED', listingId: 1} as never} isOwner />);
        expect(screen.getAllByText(/Đang khóa Ký quỹ/).length).toBeGreaterThanOrEqual(1);
        r5.unmount();

        // 7. REFUNDED alert + OPEN_RFQ with bids -> acceptBid click
        mm.invoices.data = {content: [{id: 54, missionId: 15, code: 'INV-54', amount: 2_000_000, status: 'REFUNDED', escrowStatus: 'REFUNDED'}]};
        mm.bidsQuery.data = [{id: 88}];
        mm.acceptBid.isError = true;
        mm.acceptBid.error = new Error('Bid err');
        render(<CustomerMissionMarketplaceCard mission={{id: 15, status: 'CANCELLED', providerResponseStatus: 'OPEN_RFQ'} as never} isOwner />);
        expect(screen.getByText(/hoàn trả vào sổ đối soát/)).toBeTruthy();
        fireEvent.click(screen.getByTestId('accept-bid-btn'));
        expect(mm.acceptBid.mutate).toHaveBeenCalledWith(88);
    });
});
