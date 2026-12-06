// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const pm = vi.hoisted(() => ({
    profileQuery: {isLoading: false, data: null as unknown},
    listingsQuery: {data: [] as unknown[]},
    createListing: {isPending: false, mutateAsync: vi.fn()},
    updateListing: {isPending: false, mutateAsync: vi.fn()},
    togglePause: {isError: false, error: null as Error | null, mutate: vi.fn()},
    upsertProfile: {isPending: false, mutateAsync: vi.fn()},
    addDocument: {isPending: false, mutateAsync: vi.fn()},
    deleteDocument: {mutate: vi.fn()},
    uploadDocumentFile: {mutateAsync: vi.fn(async () => ({mediaId: 10}))},
    discardDocumentUpload: {mutateAsync: vi.fn(async () => undefined)},
    getDocumentDownloadUrl: {mutateAsync: vi.fn(async () => ({mediaId: 10, url: 'https://cdn/doc.pdf'}))},
    ordersQuery: {data: [] as unknown[]},
    rfqQuery: {data: [] as unknown[]},
    bidsQuery: {data: [] as unknown[]},
    fleetQuery: {data: {uavs: [] as unknown[]}},
    respondToOrder: {isPending: false, mutateAsync: vi.fn()},
    startOrder: {isPending: false, mutateAsync: vi.fn()},
    completeOrder: {isPending: false, mutateAsync: vi.fn()},
    submitBid: {isPending: false, mutateAsync: vi.fn()},
    walletQuery: {isLoading: false, data: null as unknown},
    requestPayout: {isPending: false, mutateAsync: vi.fn()},
}));

vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: () => ({
        defaultServiceRadiusKm: 50,
        platformFeeRate: 0.1,
        rfqEnabled: true,
        requireEscrowBeforeStart: true,
        minPayoutVnd: 100_000,
        maxPayoutVnd: 5_000_000,
    }),
}));
vi.mock('@/hooks/useMarketplace', () => ({
    useMyProviderProfile: () => pm.profileQuery,
    useMyProviderListings: () => pm.listingsQuery,
    useProviderListingActions: () => ({
        createListing: pm.createListing,
        updateListing: pm.updateListing,
        togglePause: pm.togglePause,
    }),
    useProviderOnboardingActions: () => ({
        upsertProfile: pm.upsertProfile,
        addDocument: pm.addDocument,
        deleteDocument: pm.deleteDocument,
        uploadDocumentFile: pm.uploadDocumentFile,
        discardDocumentUpload: pm.discardDocumentUpload,
        getDocumentDownloadUrl: pm.getDocumentDownloadUrl,
    }),
    useProviderOrders: () => pm.ordersQuery,
    useOpenRfqMissions: () => pm.rfqQuery,
    useMySubmittedBids: () => pm.bidsQuery,
    useMyProviderFleet: () => pm.fleetQuery,
    useProviderOrderActions: () => ({
        respondToOrder: pm.respondToOrder,
        startOrder: pm.startOrder,
        completeOrder: pm.completeOrder,
        submitBid: pm.submitBid,
    }),
    useMyProviderWallet: () => pm.walletQuery,
    useRequestPayout: () => pm.requestPayout,
}));
vi.mock('@/components/marketplace/provider/ProviderStudioShell', () => ({
    ProviderStudioShell: ({children}: {children: ReactNode}) => <div data-testid="studio-shell">{children}</div>,
}));
vi.mock('@/components/marketplace/provider/ProviderListingForm', () => ({
    ProviderListingForm: ({
        setForm,
        onSave,
        onClose,
    }: {
        setForm: (fn: (prev: Record<string, unknown>) => Record<string, unknown>) => void;
        onSave: (submit: boolean) => void;
        onClose: () => void;
    }) => (
        <div data-testid="listing-form">
            <button type="button" data-testid="lf-empty" onClick={() => setForm(p => ({...p, title: '', province: ''}))}>empty</button>
            <button type="button" data-testid="lf-bad-cover" onClick={() => setForm(p => ({...p, title: 'Gói 1', province: 'HN', coverImageUrl: 'ftp://bad'}))}>bad-cover</button>
            <button type="button" data-testid="lf-valid" onClick={() => setForm(p => ({...p, title: 'Gói 1', province: 'HN', coverImageUrl: 'https://cdn/a.jpg'}))}>valid</button>
            <button type="button" data-testid="lf-save" onClick={() => onSave(true)}>save</button>
            <button type="button" data-testid="lf-close" onClick={onClose}>close</button>
        </div>
    ),
}));
vi.mock('@/components/marketplace/provider/ProviderKycReadinessCard', () => ({
    ProviderKycReadinessCard: () => <div data-testid="kyc-card" />,
}));
vi.mock('@/components/marketplace/provider/ProviderDocumentsSection', () => ({
    ProviderDocumentsSection: (props: {
        onUploadFile: (f: File) => Promise<unknown>;
        onDiscardUpload?: (id: number) => void;
        onGetDocumentDownloadUrl: (id: number) => Promise<unknown>;
        onAddDocument: (d: unknown) => Promise<unknown>;
        onDeleteDocument: (id: number) => void;
        onError: (m: string) => void;
    }) => (
        <div data-testid="doc-section">
            <button type="button" data-testid="doc-up" onClick={() => void props.onUploadFile(new File(['a'], 'a.pdf'))}>up</button>
            <button type="button" data-testid="doc-disc" onClick={() => props.onDiscardUpload?.(10)}>disc</button>
            <button type="button" data-testid="doc-url" onClick={() => void props.onGetDocumentDownloadUrl(10)}>url</button>
            <button type="button" data-testid="doc-add" onClick={() => void props.onAddDocument({title: 'T'})}>add</button>
            <button type="button" data-testid="doc-del" onClick={() => props.onDeleteDocument(10)}>del</button>
            <button type="button" data-testid="doc-err" onClick={() => props.onError('Doc error')}>err</button>
        </div>
    ),
}));
vi.mock('@/components/marketplace/escrow/ProviderDirectOrderCard', () => ({
    ProviderDirectOrderCard: (props: {
        mission: {id: number};
        onSelectUav: (id: number) => void;
        onChangeHandoverNote: (v: string) => void;
        onRespond: (accept: boolean) => void;
        onStart: () => void;
        onComplete: () => void;
    }) => (
        <div data-testid={`order-${props.mission.id}`}>
            <button type="button" data-testid="ord-uav" onClick={() => props.onSelectUav(9)}>uav</button>
            <button type="button" data-testid="ord-note" onClick={() => props.onChangeHandoverNote('Đã bàn giao')}>note</button>
            <button type="button" data-testid="ord-accept" onClick={() => props.onRespond(true)}>accept</button>
            <button type="button" data-testid="ord-reject" onClick={() => props.onRespond(false)}>reject</button>
            <button type="button" data-testid="ord-start" onClick={props.onStart}>start</button>
            <button type="button" data-testid="ord-complete" onClick={props.onComplete}>complete</button>
        </div>
    ),
}));
vi.mock('@/components/marketplace/provider/ProviderRfqSection', () => ({
    ProviderRfqSection: ({onSubmitBid}: {onSubmitBid: (id: number, p: unknown) => Promise<unknown>}) => (
        <div data-testid="rfq-section">
            <button type="button" data-testid="rfq-bid" onClick={() => void onSubmitBid(50, {amountVnd: 500_000})}>bid</button>
        </div>
    ),
}));
vi.mock('@/components/marketplace/escrow/ProviderWalletLedger', () => ({
    ProviderWalletLedger: () => <div data-testid="wallet-ledger" />,
}));

import ProviderListingsView from '@/components/marketplace/provider/ProviderListingsView';
import ProviderOnboardingView from '@/components/marketplace/provider/ProviderOnboardingView';
import ProviderOrdersView from '@/components/marketplace/provider/ProviderOrdersView';
import ProviderWalletView from '@/components/marketplace/escrow/ProviderWalletView';

describe('Provider views branch coverage', () => {
    beforeEach(() => {
        pm.profileQuery = {isLoading: false, data: {id: 1, displayName: 'Sky', province: 'Hà Nội', serviceRadiusKm: 60, documents: []}};
        pm.listingsQuery = {data: []};
        pm.createListing = {isPending: false, mutateAsync: vi.fn(async () => ({}))};
        pm.updateListing = {isPending: false, mutateAsync: vi.fn(async () => ({}))};
        pm.togglePause = {isError: false, error: null, mutate: vi.fn()};
        pm.upsertProfile = {isPending: false, mutateAsync: vi.fn(async () => ({}))};
        pm.addDocument = {isPending: false, mutateAsync: vi.fn(async () => ({}))};
        pm.deleteDocument = {mutate: vi.fn()};
        pm.ordersQuery = {data: []};
        pm.rfqQuery = {data: []};
        pm.bidsQuery = {data: []};
        pm.fleetQuery = {data: {uavs: []}};
        pm.respondToOrder = {isPending: false, mutateAsync: vi.fn(async () => ({}))};
        pm.startOrder = {isPending: false, mutateAsync: vi.fn(async () => ({}))};
        pm.completeOrder = {isPending: false, mutateAsync: vi.fn(async () => ({}))};
        pm.submitBid = {isPending: false, mutateAsync: vi.fn(async () => ({}))};
        pm.walletQuery = {isLoading: false, data: null};
        pm.requestPayout = {isPending: false, mutateAsync: vi.fn(async () => ({}))};
    });
    afterEach(cleanup);

    it('covers ProviderListingsView (no profile, empty, create validation/error/success, edit, togglePause error, all moderation statuses)', async () => {
        // No profile
        pm.profileQuery.data = null;
        const r0 = render(<ProviderListingsView />);
        expect(screen.getByText(/chưa khởi tạo Hồ sơ/)).toBeTruthy();
        r0.unmount();

        // Empty listings + create flow (empty title, bad cover, create error, create success, close)
        pm.profileQuery.data = {id: 1, province: 'Hà Nội', serviceRadiusKm: 60};
        const r1 = render(<ProviderListingsView />);
        expect(screen.getByText(/Bạn chưa có tin đăng/)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: /Tạo tin đăng dịch vụ/}));
        fireEvent.click(screen.getByTestId('lf-empty'));
        fireEvent.click(screen.getByTestId('lf-save'));
        expect(screen.getByRole('alert').textContent).toContain('Tiêu đề');

        fireEvent.click(screen.getByTestId('lf-bad-cover'));
        fireEvent.click(screen.getByTestId('lf-save'));
        expect(screen.getByRole('alert').textContent).toContain('http://');

        pm.createListing.mutateAsync.mockRejectedValueOnce(new Error('Create boom')).mockResolvedValueOnce({});
        fireEvent.click(screen.getByTestId('lf-valid'));
        fireEvent.click(screen.getByTestId('lf-save'));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Create boom'));

        fireEvent.click(screen.getByTestId('lf-save'));
        await waitFor(() => expect(screen.queryByTestId('listing-form')).toBeNull());
        r1.unmount();

        // Populated with PUBLISHED, PAUSED, PENDING_REVIEW, REJECTED + togglePause error + edit + close
        pm.togglePause.isError = true;
        pm.togglePause.error = new Error('Pause fail');
        pm.listingsQuery.data = [
            {id: 1, slug: 's1', title: 'L1', province: 'HN', serviceRadiusKm: 30, bookingCount: 2, listingType: 'FLIGHT_SERVICE', missionType: 'MAPPING', pricingModel: 'PER_HECTARE', basePriceVnd: 500_000, moderationStatus: 'PUBLISHED', moderationNote: 'OK'},
            {id: 2, slug: 's2', title: 'L2', province: 'HN', serviceRadiusKm: 30, bookingCount: 0, listingType: 'WET_LEASE', missionType: 'MAPPING', pricingModel: 'PER_DAY', basePriceVnd: 1_000_000, moderationStatus: 'PAUSED'},
            {id: 3, slug: 's3', title: 'L3', province: 'HN', serviceRadiusKm: 30, bookingCount: 0, listingType: 'DRY_LEASE', missionType: 'MAPPING', pricingModel: 'PER_HOUR', basePriceVnd: 300_000, moderationStatus: 'PENDING_REVIEW'},
            {id: 4, slug: 's4', title: 'L4', province: 'HN', serviceRadiusKm: 30, bookingCount: 0, listingType: 'FLIGHT_SERVICE', missionType: 'MAPPING', pricingModel: 'PER_PACKAGE', basePriceVnd: 900_000, moderationStatus: 'REJECTED'},
        ];
        render(<ProviderListingsView />);
        expect(screen.getByText('Pause fail')).toBeTruthy();
        fireEvent.click(screen.getByText('Tạm ẩn'));
        fireEvent.click(screen.getByText('Mở lại'));
        expect(pm.togglePause.mutate).toHaveBeenCalledTimes(2);
        fireEvent.click(screen.getAllByText('Sửa')[0]);
        fireEvent.click(screen.getByTestId('lf-close'));
        expect(screen.queryByTestId('listing-form')).toBeNull();
    });

    it('covers ProviderOnboardingView loading, validation, draft/submit save, error, all form inputs, and document callbacks', async () => {
        // Loading
        pm.profileQuery = {isLoading: true, data: null};
        const rLoad = render(<ProviderOnboardingView />);
        expect(screen.getByLabelText('Đang tải hồ sơ đối tác')).toBeTruthy();
        rLoad.unmount();

        // New profile form
        pm.profileQuery = {isLoading: false, data: null};
        render(<ProviderOnboardingView />);
        // Save with empty displayName/province -> validation error
        fireEvent.click(screen.getByText('Lưu bản nháp'));
        expect(screen.getByRole('alert').textContent).toContain('Tên thương hiệu');

        // Fill all inputs
        fireEvent.change(screen.getByPlaceholderText('VD: SkySurvey Miền Bắc JSC'), {target: {value: 'Sky UAV'}});
        fireEvent.change(document.querySelector('select')!, {target: {value: 'INDIVIDUAL'}});
        fireEvent.change(screen.getByPlaceholderText('0109xxxxxx'), {target: {value: '0123456789'}});
        fireEvent.change(screen.getByPlaceholderText('VN-UAV-CERT-2026'), {target: {value: 'CERT-1'}});
        fireEvent.change(screen.getByPlaceholderText('Hà Nội, Đà Nẵng, TP. Hồ Chí Minh...'), {target: {value: 'Hà Nội'}});
        fireEvent.change(document.querySelector('input[type="number"]')!, {target: {value: '100'}});
        fireEvent.change(screen.getByPlaceholderText('09xx xxx xxx'), {target: {value: '0901234567'}});
        fireEvent.change(document.querySelector('textarea')!, {target: {value: 'Kinh nghiệm 5 năm'}});
        fireEvent.change(screen.getByPlaceholderText('Vietcombank, Techcombank, MB...'), {target: {value: 'MB'}});
        fireEvent.change(screen.getByPlaceholderText('1903xxxxxxxx'), {target: {value: '99998888'}});
        fireEvent.change(screen.getByPlaceholderText('CONG TY CP SKYSURVEY'), {target: {value: 'NGUYEN VAN A'}});

        // Save draft error -> Save draft success -> Submit for review success
        pm.upsertProfile.mutateAsync.mockRejectedValueOnce(new Error('Save KYC fail')).mockResolvedValue({});
        fireEvent.click(screen.getByText('Lưu bản nháp'));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Save KYC fail'));

        fireEvent.click(screen.getByText('Lưu bản nháp'));
        await waitFor(() => expect(screen.getByRole('status').textContent).toContain('bản nháp'));

        fireEvent.click(screen.getByText(/Lưu & Gửi duyệt KYC/));
        await waitFor(() => expect(screen.getByRole('status').textContent).toContain('xét duyệt'));

        // Trigger all ProviderDocumentsSection callbacks
        fireEvent.click(screen.getByTestId('doc-up'));
        fireEvent.click(screen.getByTestId('doc-disc'));
        fireEvent.click(screen.getByTestId('doc-url'));
        fireEvent.click(screen.getByTestId('doc-add'));
        fireEvent.click(screen.getByTestId('doc-del'));
        fireEvent.click(screen.getByTestId('doc-err'));
        expect(screen.getByRole('alert').textContent).toBe('Doc error');
    });

    it('covers ProviderOrdersView (no profile, empty orders, respond accept/reject/error, start error, complete validation/success/error, RFQ tab)', async () => {
        // No profile
        pm.profileQuery.data = null;
        const r0 = render(<ProviderOrdersView />);
        expect(screen.getByText(/hoàn tất Hồ sơ Đối tác/)).toBeTruthy();
        r0.unmount();

        // Empty orders
        pm.profileQuery.data = {id: 1};
        pm.ordersQuery.data = [];
        const r1 = render(<ProviderOrdersView />);
        expect(screen.getByText(/Chưa có đơn đặt dịch vụ/)).toBeTruthy();
        r1.unmount();

        // Populated orders + RFQ tab switch
        pm.ordersQuery.data = [{id: 50}];
        pm.respondToOrder.mutateAsync.mockRejectedValueOnce(new Error('Resp err')).mockResolvedValue({});
        pm.startOrder.mutateAsync.mockRejectedValueOnce(new Error('Start err')).mockResolvedValue({});
        pm.completeOrder.mutateAsync.mockRejectedValueOnce(new Error('Comp err')).mockResolvedValue({});
        render(<ProviderOrdersView />);

        fireEvent.click(screen.getByTestId('ord-uav'));
        fireEvent.click(screen.getByTestId('ord-accept'));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Resp err'));
        fireEvent.click(screen.getByTestId('ord-reject'));
        await waitFor(() => expect(pm.respondToOrder.mutateAsync).toHaveBeenCalledTimes(2));

        fireEvent.click(screen.getByTestId('ord-start'));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Start err'));

        // Complete without note -> validation error
        fireEvent.click(screen.getByTestId('ord-complete'));
        expect(screen.getByRole('alert').textContent).toContain('biên bản');

        // Fill note -> complete error -> complete success
        fireEvent.click(screen.getByTestId('ord-note'));
        fireEvent.click(screen.getByTestId('ord-complete'));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Comp err'));
        fireEvent.click(screen.getByTestId('ord-complete'));
        await waitFor(() => expect(pm.completeOrder.mutateAsync).toHaveBeenCalledTimes(2));

        // Switch to RFQ tab -> submit bid -> switch back to orders tab
        fireEvent.click(screen.getByRole('tab', {name: /Yêu cầu chờ điều phối/}));
        fireEvent.click(screen.getByTestId('rfq-bid'));
        expect(pm.submitBid.mutateAsync).toHaveBeenCalled();
        fireEvent.click(screen.getByRole('tab', {name: /Đơn đặt trực tiếp/}));
        expect(screen.getByTestId('order-50')).toBeTruthy();
    });

    it('covers ProviderWalletView (no profile, loading, missing bank, min/max/available validation, quick buttons, error & success payout)', async () => {
        // No profile
        pm.profileQuery.data = null;
        const r0 = render(<ProviderWalletView />);
        expect(screen.getByText(/khởi tạo Hồ sơ Đối tác/)).toBeTruthy();
        r0.unmount();

        // Loading wallet
        pm.profileQuery.data = {id: 1};
        pm.walletQuery = {isLoading: true, data: null};
        const r1 = render(<ProviderWalletView />);
        expect(screen.getByLabelText('Đang tải dữ liệu ví ký quỹ')).toBeTruthy();
        r1.unmount();

        // Missing bank details -> validation error on submit
        pm.walletQuery = {
            isLoading: false,
            data: {availableBalanceVnd: 1_000_000, escrowHeldVnd: 0, pendingPayoutVnd: 0, totalWithdrawnVnd: 0, totalEarnedVnd: 1_000_000, platformFeeRate: 0.1, bankName: '', bankAccountNumber: ''},
        };
        const r2 = render(<ProviderWalletView />);
        fireEvent.submit(document.querySelector('form')!);
        expect(screen.getByRole('alert').textContent).toContain('tài khoản ngân hàng');
        r2.unmount();

        // Complete bank details -> min/max/available validation, quick preset buttons, note input, error & success
        pm.walletQuery = {
            isLoading: false,
            data: {availableBalanceVnd: 2_000_000, escrowHeldVnd: 500_000, pendingPayoutVnd: 0, totalWithdrawnVnd: 0, totalEarnedVnd: 2_500_000, platformFeeRate: 0.1, bankName: 'MB', bankAccountNumber: '123456', bankAccountHolder: 'SKY'},
        };
        render(<ProviderWalletView />);
        const amtInput = screen.getByLabelText('Số tiền rút (VNĐ)');
        const noteInput = screen.getByLabelText('Ghi chú đối soát');
        const form = document.querySelector('form')!;

        // Below min
        fireEvent.change(amtInput, {target: {value: '50000'}});
        fireEvent.submit(form);
        expect(screen.getByRole('alert').textContent).toContain('tối thiểu');

        // Above max
        fireEvent.change(amtInput, {target: {value: '9000000'}});
        fireEvent.submit(form);
        expect(screen.getByRole('alert').textContent).toContain('tối đa');

        // Above available
        fireEvent.change(amtInput, {target: {value: '3000000'}});
        fireEvent.submit(form);
        expect(screen.getByRole('alert').textContent).toContain('số dư khả dụng');

        // Quick preset buttons + note + payout error + payout success
        fireEvent.click(screen.getByText('Tối thiểu'));
        fireEvent.click(screen.getByText('50% khả dụng'));
        fireEvent.click(screen.getByText('Rút tối đa khả dụng'));
        fireEvent.change(noteInput, {target: {value: 'Đợt 1'}});

        pm.requestPayout.mutateAsync.mockRejectedValueOnce(new Error('Payout err')).mockResolvedValueOnce({});
        fireEvent.submit(form);
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Payout err'));
        fireEvent.submit(form);
        await waitFor(() => expect(screen.getByRole('status').textContent).toContain('thành công'));
    });
});
