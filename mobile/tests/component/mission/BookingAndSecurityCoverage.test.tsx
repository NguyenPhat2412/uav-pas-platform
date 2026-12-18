import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Alert, Platform, Share} from 'react-native';
import {MissionBookingOptionsCard} from '@/components/mission/MissionBookingOptionsCard';
import {MobileMissionMarketplaceCard} from '@/components/mission/MobileMissionMarketplaceCard';
import {SecurityScreen} from '@/components/profile/SecurityScreen';
import {renderWithProviders} from '../_setup/render';
import {loading, m, q} from '../_setup/query';
import {invoice, listing, mission, page, service} from '../_setup/fixtures';
import {router} from '../_setup/native-mocks';
import {resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    listings: {} as Record<string, unknown>,
    bids: {} as Record<string, unknown>,
    acceptBid: {} as Record<string, unknown>,
    invoices: {} as Record<string, unknown>,
    downloadReceipt: {} as Record<string, unknown>,
    sendEmail: {} as Record<string, unknown>,
    twoFactor: {} as Record<string, unknown>,
    changePassword: {} as Record<string, unknown>,
    deletionPolicy: {} as Record<string, unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useSiteInfo', () => import('../_setup/site-info-mock'));
vi.mock('@/hooks/useMarketplaceCatalog', () => ({
    usePublicListings: () => h.listings,
    useMissionBids: () => h.bids,
    useAcceptMissionBid: () => h.acceptBid,
}));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useBilling: () => ({invoices: h.invoices}),
    useBillingActions: () => ({downloadReceipt: h.downloadReceipt, sendEmail: h.sendEmail}),
}));
vi.mock('@/hooks/useProfile', () => ({
    useProfile: () => ({twoFactor: h.twoFactor, changePassword: h.changePassword}),
    useAccountDeletionPolicy: () => h.deletionPolicy,
    useDeleteOwnAccount: () => m({}),
}));

describe('MissionBookingOptionsCard', () => {
    beforeEach(() => {
        h.listings = q(page([listing(), listing({id: 12, slug: 'b', title: 'Quay 4K', missionType: 'AERIAL_RECORDING'})]));
    });

    test('switches between STANDARD and MARKETPLACE modes, updates units, service & mission type', () => {
        const onChange = vi.fn((updater: (prev: Record<string, unknown>) => Record<string, unknown>) =>
            updater({title: '', missionType: 'AREA_INSPECTION', openRfq: false}),
        );
        const r = renderWithProviders(
            <MissionBookingOptionsCard
                form={{title: '', missionType: 'AREA_INSPECTION', openRfq: false} as never}
                errors={{}}
                services={[service() as never]}
                servicesLoading={false}
                initialListing={listing({id: 99, title: 'Gói riêng'})}
                isEditing={false}
                onChange={onChange as never}
            />,
        );
        // Click mode card to switch to MARKETPLACE
        const radios = screen.getAllByRole('radio');
        fireEvent.click(radios[1]);
        expect(onChange).toHaveBeenCalled();

        // Click service select field and choose service
        fireEvent.click(screen.getAllByRole('button')[0]);
        const srv = screen.getByText(/Khảo sát hạ tầng/);
        fireEvent.click(srv);
        r.unmount();

        // Render in MARKETPLACE mode with listing selected & edit units
        const rMp = renderWithProviders(
            <MissionBookingOptionsCard
                form={{title: 'Test', missionType: 'AREA_INSPECTION', openRfq: false, listingId: 11, bookingUnits: 5} as never}
                errors={{}}
                services={[service() as never]}
                servicesLoading={false}
                isEditing={false}
                onChange={onChange as never}
            />,
        );
        fireEvent.change(screen.getByRole('textbox'), {target: {value: '8,5'}});
        // Switch back to STANDARD mode
        fireEvent.click(screen.getAllByRole('radio')[0]);
        // Pick a mission type radio
        fireEvent.click(screen.getAllByRole('radio')[2]);
        rMp.unmount();

        // Loading services & editing state
        renderWithProviders(
            <MissionBookingOptionsCard
                form={{title: 'Edit', missionType: 'AREA_INSPECTION', openRfq: true} as never}
                errors={{}}
                services={[]}
                servicesLoading
                isEditing
                onChange={onChange as never}
            />,
        );
    });
});

describe('MobileMissionMarketplaceCard', () => {
    beforeEach(() => {
        h.invoices = q(page([invoice({id: 31, missionId: 42, status: 'PENDING', escrowStatus: 'NONE'})]));
        h.downloadReceipt = m('data:application/pdf;base64,AAA');
        h.sendEmail = m({invoiceId: 31, invoiceCode: 'INV-0031', recipientEmail: 'khach@example.com', sentAt: '2026-12-01T08:00:00Z'});
        h.bids = q([
            {
                id: 50, missionId: 42, providerId: 3, providerDisplayName: 'Đội bay Sao Mai',
                proposedPriceVnd: 11_000_000, providerRatingAvg: 4.9, providerCompletedMissionsCount: 25,
                proposedUavModel: 'Matrice 350', proposalNote: 'Bay sáng mai', status: 'PENDING', createdAt: '2026-12-01',
            },
        ]);
        h.acceptBid = m({});
        vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.[buttons.length - 1]?.onPress?.());
        vi.spyOn(Share, 'share').mockResolvedValue({action: 'sharedAction', activityType: undefined});
        toast.show.mockClear();
    });

    test('renders null for non-marketplace, PENDING VietQR, PAID receipt share, DISPUTED/RELEASED & RFQ bid accept', async () => {
        // Non-marketplace returns null
        const rNull = renderWithProviders(
            <MobileMissionMarketplaceCard
                mission={mission({listingId: undefined, providerId: undefined, providerResponseStatus: undefined, quotedSubtotalVnd: undefined})}
                owned
            />,
        );
        expect(rNull.container.firstChild).toBeNull();
        rNull.unmount();

        // Owned + PENDING invoice + OPEN_RFQ with bids -> navigate to VietQR and accept bid
        const rPending = renderWithProviders(
            <MobileMissionMarketplaceCard
                mission={mission({id: 42, listingId: 11, providerResponseStatus: 'OPEN_RFQ', bookingUnits: 5})}
                owned
            />,
        );
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        expect(router.push).toHaveBeenCalledWith({pathname: '/customer/invoices/[id]', params: {id: '31', missionId: '42'}});
        expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'success');
        rPending.unmount();

        // PAID + RELEASED -> share receipt PDF (non-Android uses Share.share; Android sends email instead)
        h.invoices = q(page([invoice({id: 31, missionId: 42, status: 'PAID', escrowStatus: 'RELEASED'})]));
        const rPaid = renderWithProviders(
            <MobileMissionMarketplaceCard mission={mission({id: 42, listingId: 11, status: 'COMPLETED'})} owned/>,
        );
        fireEvent.click(screen.getByRole('button'));
        await waitFor(() => expect(Share.share).toHaveBeenCalled());
        rPaid.unmount();

        const origOs = Platform.OS;
        Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
        try {
            vi.mocked(Share.share).mockClear();
            const rAndroid = renderWithProviders(
                <MobileMissionMarketplaceCard mission={mission({id: 42, listingId: 11, status: 'COMPLETED'})} owned/>,
            );
            fireEvent.click(screen.getByRole('button'));
            await waitFor(() => expect((h.sendEmail as {mutateAsync: ReturnType<typeof vi.fn>}).mutateAsync).toHaveBeenCalledWith(31));
            expect(Share.share).not.toHaveBeenCalled();
            rAndroid.unmount();
        } finally {
            Object.defineProperty(Platform, 'OS', {value: origOs, configurable: true});
        }

        // DISPUTED + non-owned + loading/empty bids
        h.invoices = q(page([invoice({id: 31, missionId: 42, status: 'PAID', escrowStatus: 'DISPUTED'})]));
        renderWithProviders(
            <MobileMissionMarketplaceCard mission={mission({id: 42, listingId: 11})} owned={false}/>,
        ).unmount();

        h.bids = loading();
        renderWithProviders(
            <MobileMissionMarketplaceCard mission={mission({id: 42, providerResponseStatus: 'OPEN_RFQ'})} owned/>,
        ).unmount();

        h.bids = q([]);
        renderWithProviders(
            <MobileMissionMarketplaceCard mission={mission({id: 42, providerResponseStatus: 'OPEN_RFQ'})} owned/>,
        );
    });
});

describe('SecurityScreen', () => {
    beforeEach(() => {
        resetAuth();
        h.twoFactor = q({enabled: true, method: 'TOTP', maskedEmail: 'p**@example.com'});
        h.changePassword = m({});
        h.deletionPolicy = q({enabled: true, eligible: true, hasPassword: true, requirePassword: true, requireReason: false, confirmationPhrase: 'XOA', noticeMessage: 'Lưu ý xóa'});
        toast.show.mockClear();
    });

    test('renders 2FA TOTP/EMAIL/off, submits password change success/fieldError/genericError & opens deletion modal', () => {
        const r = renderWithProviders(<SecurityScreen/>);
        const inputs = document.querySelectorAll('input');
        fireEvent.change(inputs[0], {target: {value: 'OldPass123!'}});
        fireEvent.change(inputs[1], {target: {value: 'NewPass123!'}});
        fireEvent.change(inputs[2], {target: {value: 'NewPass123!'}});

        // Submit password change -> success
        const saveBtn = screen.getByRole('button', {name: /lưu mật khẩu|cập nhật|đổi mật khẩu/i});
        fireEvent.click(saveBtn);
        expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'success');

        // Open account deletion modal
        const deleteBtn = screen.getByRole('button', {name: /xóa tài khoản|xoá tài khoản/i});
        fireEvent.click(deleteBtn);

        // Field error branch
        h.twoFactor = q({enabled: true, method: 'EMAIL', maskedEmail: 'p**@example.com'});
        h.changePassword = {
            ...m({}),
            mutate: vi.fn((_v: unknown, opts?: {onError?: (e: unknown) => void}) =>
                opts?.onError?.({status: 400, fieldErrors: {currentPassword: 'Sai mật khẩu cũ'}})),
        };
        r.rerender(<SecurityScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /lưu mật khẩu|cập nhật|đổi mật khẩu/i}));

        // Generic error branch + 2FA off
        h.twoFactor = q({enabled: false, method: 'EMAIL'});
        h.changePassword = {
            ...m({}),
            mutate: vi.fn((_v: unknown, opts?: {onError?: (e: unknown) => void}) =>
                opts?.onError?.(new Error('Server error'))),
        };
        r.rerender(<SecurityScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /lưu mật khẩu|cập nhật|đổi mật khẩu/i}));
        expect(screen.getByText('Server error')).toBeTruthy();
    });
});
