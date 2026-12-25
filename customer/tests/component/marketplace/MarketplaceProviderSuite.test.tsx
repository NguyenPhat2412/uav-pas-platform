// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';

const sampleProvider = {
    id: 1,
    slug: 'agri-sky',
    displayName: 'AgriSky UAV',
    providerType: 'ENTERPRISE' as const,
    taxOrIdNumber: '0312345678',
    flightLicenseNumber: 'FL-2026',
    province: 'TP.HCM',
    district: 'Quận 7',
    serviceRadiusKm: 100,
    bio: 'Đội bay nông nghiệp',
    bankName: 'Vietcombank',
    bankAccountNumber: '0071001234567',
    bankAccountHolder: 'AGRI SKY',
    verificationStatus: 'VERIFIED' as const,
    commissionRateOverride: 0.08,
    documents: [
        {id: 1, documentType: 'BUSINESS_LICENSE', fileName: 'gpkd.pdf', verificationStatus: 'APPROVED', uploadedAt: '2026-04-01T00:00:00Z'},
        {id: 2, documentType: 'PILOT_LICENSE', fileName: 'pilot.pdf', verificationStatus: 'PENDING', uploadedAt: '2026-04-02T00:00:00Z'},
    ],
};

const mocks = vi.hoisted(() => ({
    createPilot: vi.fn(),
    updatePilot: vi.fn(),
    updateUav: vi.fn(),
    pathname: '/customer/provider/onboarding',
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    profileQuery: {isPending: false, data: null as unknown},
    fleetQuery: {
        isPending: false,
        data: {
            uavs: [{id: 1, name: 'Agras T40', serialNumber: 'DJI-001', model: 'Agras T40', status: 'AVAILABLE', maxPayloadKg: 40, maxFlightTimeMinutes: 35}],
            equipment: [{id: 2, name: 'Pin T40', serialNumber: 'BAT-01', type: 'BATTERY', quantity: 2, status: 'AVAILABLE'}],
        },
    },
    listingsQuery: {
        isPending: false,
        data: [
            {
                id: 10,
                slug: 'spray-t40',
                title: 'Phun thuốc T40',
                description: 'Phun thuốc chuẩn xác',
                listingType: 'MANAGED_SERVICE',
                missionType: 'AGRICULTURE_SPRAYING',
                pricingModel: 'PER_HECTARE',
                basePriceVnd: 350_000,
                minOrderUnits: 2,
                includedFlightHours: 4,
                serviceRadiusKm: 80,
                province: 'TP.HCM',
                active: true,
                moderationStatus: 'APPROVED',
            },
        ],
    },
    ordersQuery: {
        isPending: false,
        data: [
            {
                id: 501,
                code: 'MSN-501',
                title: 'Phun 10ha lúa',
                missionType: 'AGRICULTURE_SPRAYING',
                status: 'PENDING_CONFIRMATION',
                providerResponseStatus: 'PENDING_PROVIDER',
                quotedSubtotalVnd: 3_500_000,
                quotedUnits: 10,
                pricingModel: 'PER_HECTARE',
                locationName: 'Đồng Tháp',
                startTime: '2026-05-10T07:00:00Z',
            },
            {
                id: 502,
                code: 'MSN-502',
                title: 'Khảo sát khu CN',
                missionType: 'MAPPING',
                status: 'CONFIRMED',
                providerResponseStatus: 'ACCEPTED',
                quotedSubtotalVnd: 5_000_000,
                locationName: 'Bình Dương',
            },
            {
                id: 503,
                code: 'MSN-503',
                title: 'Đang bay giám sát',
                missionType: 'INSPECTION',
                status: 'IN_PROGRESS',
                providerResponseStatus: 'ACCEPTED',
                quotedSubtotalVnd: 4_000_000,
                locationName: 'Long An',
            },
        ],
    },
    rfqQuery: {
        isPending: false,
        data: [
            {
                id: 601,
                code: 'MSN-601',
                title: 'Cần phun 20ha sầu riêng',
                missionType: 'AGRICULTURE_SPRAYING',
                locationName: 'Tiền Giang',
                requestedDate: '2026-05-15',
                quotedUnits: 20,
                pricingModel: 'PER_HECTARE',
            },
        ],
    },
    bidsQuery: {
        isPending: false,
        data: [
            {id: 701, missionId: 602, missionCode: 'MSN-602', quotedTotalVnd: 2_000_000, status: 'PENDING', note: 'Sẵn sàng'},
        ],
    },
    walletQuery: {
        isPending: false,
        data: {
            availableBalanceVnd: 12_000_000,
            escrowHeldVnd: 5_000_000,
            pendingPayoutVnd: 1_000_000,
            totalEarnedVnd: 45_000_000,
            totalWithdrawnVnd: 32_000_000,
            platformFeeRate: 0.08,
            bankName: 'Vietcombank',
            bankAccountNumber: '0071001234567',
            bankAccountHolder: 'AGRI SKY',
            recentTransactions: [
                {id: 1, transactionType: 'ESCROW_RELEASE', netAmountVnd: 3_150_000, feeAmountVnd: 350_000, description: 'Giải ngân MSN-500', createdAt: '2026-05-01T10:00:00Z'},
                {id: 2, transactionType: 'PAYOUT_REQUEST', netAmountVnd: -1_000_000, feeAmountVnd: 0, description: 'Rút tiền', createdAt: '2026-05-02T10:00:00Z'},
            ],
            payouts: [
                {id: 11, code: 'PO-11', amountVnd: 1_000_000, bankName: 'Vietcombank', bankAccountNumber: '0071001234567', bankTransferRef: 'UNC-11', status: 'PENDING', requestedAt: '2026-05-02T10:00:00Z'},
            ],
        },
    },
    mutateAsync: vi.fn(async () => ({})),
    mutate: vi.fn(),
}));

vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('next/navigation', () => ({
    usePathname: () => mocks.pathname,
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string) => k,
        formatCurrency: (n: number) => `${n} ₫`,
        formatDate: (v: string) => v.slice(0, 10),
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {success: mocks.toastSuccess, error: mocks.toastError, info: vi.fn()},
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 9, fullName: 'Chủ đội', email: 'owner@fleet.vn'}, can: () => true, permissionsReady: true}),
}));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useMissionActions: () => ({upsertPermit: {mutateAsync: vi.fn(), isPending: false}}),
}));
vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: () => ({platformFeeRate: 0.1, minPayoutVnd: 100_000, maxPayoutVnd: 500_000_000, defaultServiceRadiusKm: 100, rfqEnabled: true}),
}));
vi.mock('@/hooks/useMarketplace', () => ({
    useMyProviderProfile: () => mocks.profileQuery,
    useProviderOnboardingActions: () => ({
        upsertProfile: {mutateAsync: mocks.mutateAsync, isPending: false},
        addDocument: {mutateAsync: mocks.mutateAsync, isPending: false},
        deleteDocument: {mutateAsync: mocks.mutateAsync, isPending: false},
        uploadDocumentFile: {mutateAsync: mocks.mutateAsync, isPending: false},
        discardDocumentUpload: {mutateAsync: mocks.mutateAsync, isPending: false},
        getDocumentDownloadUrl: {mutateAsync: mocks.mutateAsync, isPending: false},
    }),
    useMyProviderFleet: () => mocks.fleetQuery,
    useProviderPilots: () => ({data: [{id: 4, fullName: 'Trần Quân', licenseNumber: 'CC-1', status: 'AVAILABLE'}]}),
    useProviderPilotActions: () => ({
        createPilot: {mutateAsync: mocks.createPilot, isPending: false},
        updatePilot: {mutateAsync: mocks.updatePilot, isPending: false},
    }),
    useProviderFleetActions: () => ({
        registerUav: {mutateAsync: mocks.mutateAsync, isPending: false},
        updateUav: {mutateAsync: mocks.updateUav, isPending: false},
        registerEquipment: {mutateAsync: mocks.mutateAsync, isPending: false},
    }),
    useMyProviderListings: () => mocks.listingsQuery,
    useProviderListingActions: () => ({
        createListing: {mutateAsync: mocks.mutateAsync, isPending: false},
        updateListing: {mutateAsync: mocks.mutateAsync, isPending: false},
        togglePause: {mutateAsync: mocks.mutateAsync, mutate: mocks.mutate, isPending: false},
    }),
    useUploadListingCover: () => ({mutateAsync: mocks.mutateAsync, isPending: false}),
    useProviderOrders: () => mocks.ordersQuery,
    useOpenRfqMissions: () => mocks.rfqQuery,
    useMySubmittedBids: () => mocks.bidsQuery,
    useProviderOrderActions: () => ({
        respondToOrder: {mutateAsync: mocks.mutateAsync, mutate: mocks.mutate, isPending: false},
        startOrder: {mutateAsync: mocks.mutateAsync, mutate: mocks.mutate, isPending: false},
        completeOrder: {mutateAsync: mocks.mutateAsync, mutate: mocks.mutate, isPending: false},
        submitBid: {mutateAsync: mocks.mutateAsync, mutate: mocks.mutate, isPending: false},
    }),
    useMyProviderWallet: () => mocks.walletQuery,
    useRequestPayout: () => ({mutateAsync: mocks.mutateAsync, mutate: mocks.mutate, isPending: false}),
}));

import ProviderOnboardingView from '@/components/marketplace/provider/ProviderOnboardingView';
import ProviderFleetView from '@/components/marketplace/provider/ProviderFleetView';
import ProviderListingsView from '@/components/marketplace/provider/ProviderListingsView';
import ProviderOrdersView from '@/components/marketplace/provider/ProviderOrdersView';
import ProviderWalletView from '@/components/marketplace/escrow/ProviderWalletView';
import {ProviderKycReadinessCard} from '@/components/marketplace/provider/ProviderKycReadinessCard';
import {kycReadiness} from '@/forms/provider-kyc';

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('Provider Studio views', () => {
    it('renders ProviderOnboardingView & ProviderKycReadinessCard and submits profile update', async () => {
        mocks.profileQuery = {isPending: false, data: sampleProvider};
        expect(kycReadiness('INDIVIDUAL', []).total).toBe(5);

        render(
            <div>
                <ProviderOnboardingView />
                <ProviderKycReadinessCard
                    profile={null}
                    providerType="INDIVIDUAL"
                    platformFeeRate={0.1}
                />
            </div>
        );

        // A saved profile opens on a later step; jump back to step 1 through the stepper.
        fireEvent.click(screen.getByRole('button', {name: /Thông tin đối tác/}));
        expect(screen.getByDisplayValue('AgriSky UAV')).toBeTruthy();
        const form = screen.getByDisplayValue('AgriSky UAV').closest('form')!;
        fireEvent.submit(form);
        await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalled());
    });

    it('renders ProviderFleetView and registers UAV and equipment', async () => {
        mocks.profileQuery = {isPending: false, data: sampleProvider};
        mocks.pathname = '/customer/provider/fleet';
        render(<ProviderFleetView />);
        expect(screen.getByText(/Agras T40/)).toBeTruthy();
        expect(screen.getByText(/Pin T40/)).toBeTruthy();

        // Open UAV popup and submit
        fireEvent.click(screen.getByRole('button', {name: /Thêm tàu bay/}));
        const uavForm = document.querySelector('form')!;
        uavForm.querySelectorAll('input[type="text"], input:not([type])').forEach((inp, idx) =>
            fireEvent.change(inp, {target: {value: `UAV-${idx}`}}),
        );
        fireEvent.change(screen.getByLabelText('Trọng lượng cất cánh tối đa (kg)'), {target: {value: '1.05'}});
        fireEvent.submit(uavForm);
        await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({maxTakeoffWeightKg: 1.05})));

        // Open Equipment popup and submit
        fireEvent.click(screen.getByRole('button', {name: /Thêm thiết bị/}));
        const eqForm = document.querySelector('form')!;
        eqForm.querySelectorAll('input[type="text"], input:not([type])').forEach((inp, idx) =>
            fireEvent.change(inp, {target: {value: `EQ-${idx}`}}),
        );
        fireEvent.submit(eqForm);
        await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalledTimes(2));
    });

    it('lets the fleet owner complete old drones and pilots, and add themselves as a pilot', async () => {
        mocks.profileQuery = {isPending: false, data: sampleProvider};
        render(<ProviderFleetView />);
        // Rows saved before registration and licence data existed are flagged.
        expect(screen.getByText('Thiếu số đăng ký hoặc trọng lượng, chưa được bay')).toBeTruthy();
        expect(screen.getByText('Thiếu hạng hoặc ngày hết hạn, chưa được bay')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'Sửa DJI-001'}));
        fireEvent.change(screen.getByLabelText('Hãng sản xuất UAV'), {target: {value: 'DJI'}});
        fireEvent.change(screen.getByLabelText('Số đăng ký tàu bay UAV'), {target: {value: 'VN-1'}});
        fireEvent.change(screen.getByLabelText('Trọng lượng cất cánh tối đa (kg)'), {target: {value: '9.2'}});
        fireEvent.submit(document.querySelector('form')!);
        await waitFor(() => expect(mocks.updateUav).toHaveBeenCalledWith({
            id: 1, payload: expect.objectContaining({serialNumber: 'DJI-001', registrationNumber: 'VN-1', maxTakeoffWeightKg: 9.2}),
        }));

        fireEvent.click(screen.getByRole('button', {name: 'Sửa phi công Trần Quân'}));
        fireEvent.change(screen.getByLabelText(/Hạng giấy phép/), {target: {value: 'B'}});
        fireEvent.change(screen.getByLabelText(/Ngày hết hạn giấy phép/), {target: {value: '2035-01-31'}});
        fireEvent.submit(document.querySelector('form')!);
        await waitFor(() => expect(mocks.updatePilot).toHaveBeenCalledWith({
            id: 4, payload: expect.objectContaining({licenseClass: 'B', licenseExpiresOn: '2035-01-31'}),
        }));

        fireEvent.click(screen.getByRole('button', {name: 'Thêm phi công'}));
        fireEvent.click(screen.getByRole('button', {name: 'Dùng tài khoản của tôi'}));
        mocks.createPilot.mockRejectedValueOnce({status: 400, fields: {licenseExpiresOn: 'Giấy phép này đã hết hạn.'}});
        fireEvent.submit(document.querySelector('form')!);
        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Giấy phép này đã hết hạn.'));
        expect(mocks.createPilot).toHaveBeenCalledWith(expect.objectContaining({fullName: 'Chủ đội', email: 'owner@fleet.vn'}));
    });

    it('renders ProviderListingsView + ProviderListingForm, edits and toggles pause', async () => {
        mocks.profileQuery = {isPending: false, data: sampleProvider};
        mocks.pathname = '/customer/provider/listings';
        render(<ProviderListingsView />);
        expect(screen.getByText('Phun thuốc T40')).toBeTruthy();

        // Click pause then edit icon-only buttons via accessible labels
        const pauseBtn = screen.queryByRole('button', {name: /tạm ẩn|mở lại/i});
        if (pauseBtn) fireEvent.click(pauseBtn);

        const editBtn = screen.getAllByRole('button', {name: /chỉnh sửa|sửa/i})[0];
        if (editBtn) fireEvent.click(editBtn);
        const form = document.querySelector('form');
        if (form) fireEvent.submit(form);
        await waitFor(() => expect(mocks.mutateAsync.mock.calls.length + mocks.mutate.mock.calls.length).toBeGreaterThan(0));
    });

    it('renders ProviderOrdersView + ProviderDirectOrderCard + ProviderRfqSection and triggers actions', async () => {
        mocks.profileQuery = {isPending: false, data: sampleProvider};
        mocks.pathname = '/customer/provider/orders';
        render(<ProviderOrdersView />);

        expect(screen.getByText(/MSN-501/)).toBeTruthy();

        // Trigger accept, start, complete buttons on direct orders
        const buttons = screen.getAllByRole('button');
        for (const btn of buttons) {
            if (/chấp nhận|bắt đầu|hoàn tất/i.test(btn.textContent || '') && !(btn as HTMLButtonElement).disabled) {
                fireEvent.click(btn);
            }
        }
        // Switch to RFQ tab to exercise ProviderRfqSection
        const rfqTab = screen.getAllByRole('button').find(b => /RFQ|báo giá/i.test(b.textContent || ''));
        if (rfqTab) {
            fireEvent.click(rfqTab);
            expect(screen.getByText(/MSN-601/)).toBeTruthy();
        }
        expect(mocks.mutateAsync.mock.calls.length + mocks.mutate.mock.calls.length).toBeGreaterThan(0);
    });

    it('renders ProviderWalletView + ProviderWalletLedger and submits payout request', async () => {
        mocks.profileQuery = {isPending: false, data: sampleProvider};
        mocks.pathname = '/customer/provider/wallet';
        render(<ProviderWalletView />);

        expect(screen.getByText(/Giải ngân MSN-500/)).toBeTruthy();
        const amountInput = document.querySelector('input[type="number"]');
        if (amountInput) {
            fireEvent.change(amountInput, {target: {value: '500000'}});
            fireEvent.submit(amountInput.closest('form')!);
            await waitFor(() => expect(mocks.mutateAsync.mock.calls.length + mocks.mutate.mock.calls.length).toBeGreaterThan(0));
        }
    });
});
