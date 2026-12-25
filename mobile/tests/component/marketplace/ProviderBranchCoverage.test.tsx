import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Alert, Linking} from 'react-native';
import {ProviderListingsScreen} from '@/components/marketplace/provider/ProviderListingsScreen';
import {validateListingFormInput} from '@/components/marketplace/provider/ProviderListingDetailsFields';
import {ProviderFleetScreen} from '@/components/marketplace/provider/ProviderFleetScreen';
import {ProviderOrdersScreen} from '@/components/marketplace/provider/ProviderOrdersScreen';
import {ProviderOrderAssignBox} from '@/components/marketplace/provider/ProviderOrderAssignBox';
import {ProviderOrderRespondBox} from '@/components/marketplace/provider/ProviderOrderRespondBox';
import {ProviderPilotsScreen} from '@/components/marketplace/provider/ProviderPilotsScreen';
import {ProviderOnboardingScreen} from '@/components/marketplace/provider/ProviderOnboardingScreen';
import {ProviderWalletScreen} from '@/components/marketplace/provider/ProviderWalletScreen';
import {ProviderKycDocumentsCard} from '@/components/marketplace/provider/ProviderKycDocumentsCard';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, mutations, q} from '../_setup/query';
import {
    listing,
    mission,
    providerFleet,
    providerPilots,
    providerProfile,
    providerWallet,
} from '../_setup/fixtures';
import {nav, router} from '../_setup/native-mocks';
import {resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    profile: {} as Record<string, unknown>,
    listings: {} as Record<string, unknown>,
    fleet: {} as Record<string, unknown>,
    pilots: {} as Record<string, unknown>,
    orders: {} as Record<string, unknown>,
    wallet: {} as Record<string, unknown>,
    mutations: {} as Record<string, ReturnType<typeof m>>,
    pickKycPhoto: vi.fn(),
}));

vi.mock('@/components/marketplace/provider/kycFilePicker', () => ({
    pickKycPhoto: () => h.pickKycPhoto(),
    pickKycPdf: vi.fn(),
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useSiteInfo', () => import('../_setup/site-info-mock'));
vi.mock('@/hooks/useProviderStudio', () => ({
    useMyProviderProfile: () => h.profile,
    useMyProviderListings: () => h.listings,
    useMyProviderFleet: () => h.fleet,
    useMyProviderPilots: () => h.pilots,
    useProviderOrders: () => h.orders,
    useMyProviderWallet: () => h.wallet,
    useOpenRfqs: () => q([]),
    useMyProviderBids: () => q([]),
    useProviderStudioMutations: () => h.mutations,
}));

function makeMutBoth(res: unknown = {}) {
    return {
        ...m(res),
        mutate: vi.fn((_v: unknown, opts?: { onSuccess?: (r: unknown) => void; onError?: (e: unknown) => void }) => {
            opts?.onSuccess?.(res);
            opts?.onError?.({status: 409, message: 'Conflict'});
        }),
    };
}

// The native date picker has no DOM; a plain input stands in for it.
vi.mock('@/components/marketplace/provider/ExpiryDateField', () => ({
    ExpiryDateField: ({label, value, onChange}: {label: string; value: string; onChange: (v: string) => void}) => (
        <input aria-label={label} value={value} onChange={e => onChange(e.target.value)}/>
    ),
}));

describe('Provider studio branch coverage', () => {
    beforeEach(() => {
        // Confirm every destructive prompt by pressing its last (destructive) button.
        vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.[buttons.length - 1]?.onPress?.());
        resetAuth();
        nav.pathname = '/customer/provider/orders';
        h.profile = q(providerProfile());
        h.listings = q([
            listing({
                id: 21,
                slug: 'null-fields',
                title: 'Gói cơ bản',
                summary: null as never,
                description: null as never,
                basePriceVnd: null as never,
                minBookingUnits: null as never,
                securityDepositVnd: null as never,
                province: '',
                serviceRadiusKm: null as never,
                equipmentSpecs: null as never,
                deliverablesSummary: null as never,
                coverImageUrl: null as never,
                onSiteSlaHours: null as never,
                deliverySlaHours: null as never,
                categoryServiceId: null as never,
            }),
        ]);
        h.fleet = q(providerFleet());
        h.pilots = q(providerPilots());
        h.orders = q([]);
        h.wallet = q(providerWallet());
        h.mutations = mutations({}) as unknown as Record<string, ReturnType<typeof m>>;
        toast.show.mockClear();
        router.push.mockClear();
        vi.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    });

    test('ProviderListingsScreen covers loading, error, empty, template create, custom create, validation, edit, and delete', async () => {
        h.profile = q(undefined);
        h.listings = loading();
        renderWithProviders(<ProviderListingsScreen/>).unmount();

        h.listings = failed();
        const errRender = renderWithProviders(<ProviderListingsScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        errRender.unmount();

        h.listings = q([]);
        const emptyRender = renderWithProviders(<ProviderListingsScreen/>);
        // Click empty CTA to open form (line 304)
        const btns = screen.getAllByRole('button');
        fireEvent.click(btns[btns.length - 1]);
        emptyRender.unmount();

        // Populate listing + wire mutations to trigger both onSuccess and onError
        h.listings = q([
            listing({
                id: 21,
                slug: 'null-fields',
                title: 'Gói cơ bản',
                listingType: 'WET_LEASE',
                summary: undefined,
                description: undefined,
                province: '',
                equipmentSpecs: undefined,
                deliverablesSummary: undefined,
            }),
        ]);
        h.mutations.createListing = makeMutBoth();
        h.mutations.updateListing = makeMutBoth();
        h.mutations.createListingFromTemplate = makeMutBoth();
        h.mutations.deleteListing = makeMutBoth();
        h.mutations.uploadListingCover = m({mediaId: 77, url: '/api/v1/public/marketplace/covers/77'});
        h.pickKycPhoto.mockResolvedValue({uri: 'file:///cover.jpg', fileName: 'cover.jpg', mimeType: 'image/jpeg', fileSize: 1024});

        renderWithProviders(<ProviderListingsScreen/>);

        // Open create form -> switch to CUSTOM mode
        fireEvent.click(screen.getByRole('button', {name: /đăng gói dịch vụ mới/i}));
        fireEvent.click(screen.getByRole('button', {name: /tự nhập chi tiết/i}));

        // Submit with empty title -> required error toast (line 122-124)
        fireEvent.click(screen.getByRole('button', {name: /gửi duyệt gói dịch vụ/i}));
        expect(toast.show).toHaveBeenCalled();

        // Validate cover URL rules directly (accepts uploaded /api/v1/public/marketplace/covers/... and https://, rejects ftp://)
        expect(validateListingFormInput({
            title: 'Gói UAV', listingType: 'WET_LEASE', missionType: 'AREA_INSPECTION', pricingModel: 'PER_HOUR',
            basePriceVnd: 250000, province: 'Hà Nội', coverImageUrl: 'ftp://bad-url',
        })).toBe('mobile.provider.coverImageHttpsRequired');
        expect(validateListingFormInput({
            title: 'Gói UAV', listingType: 'WET_LEASE', missionType: 'AREA_INSPECTION', pricingModel: 'PER_HOUR',
            basePriceVnd: 250000, province: 'Hà Nội', coverImageUrl: '/api/v1/public/marketplace/covers/77',
        })).toBeNull();

        // Select WET_LEASE card so securityDeposit input appears, fill textboxes, upload cover photo, submit draft
        const radios = screen.queryAllByRole('radio');
        if (radios[1]) fireEvent.click(radios[1]);
        const boxes = screen.getAllByRole('textbox');
        boxes.forEach((box, idx) => {
            if (idx === 0) {
                fireEvent.change(box, {target: {value: 'Gói thuê UAV cao cấp'}});
            } else if (idx === 2 || idx === 4) {
                fireEvent.change(box, {target: {value: '250000'}});
            } else {
                fireEvent.change(box, {target: {value: '24'}});
            }
        });
        fireEvent.click(screen.getByRole('button', {name: /chọn ảnh bìa/i}));
        await waitFor(() => expect(h.mutations.uploadListingCover.mutateAsync).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(screen.getByRole('button', {name: /đổi ảnh bìa/i})).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: /lưu nháp/i}));
        expect(h.mutations.createListing.mutate).toHaveBeenLastCalledWith(
            expect.objectContaining({submitForReview: false, coverImageUrl: '/api/v1/public/marketplace/covers/77', onSiteSlaHours: 24}),
            expect.anything(),
        );

        // Edit existing listing (lines 70-94, 132-143)
        const editBtn = screen.getAllByRole('button').find(b => /sửa|chỉnh/i.test(b.textContent ?? ''));
        if (editBtn) {
            fireEvent.click(editBtn);
            fireEvent.click(screen.getByRole('button', {name: /lưu thay đổi/i}));
            expect(h.mutations.updateListing.mutate).toHaveBeenCalledWith(
                expect.objectContaining({payload: expect.objectContaining({submitForReview: true})}),
                expect.anything(),
            );
        }

        // Delete listing (lines 320-325)
        const delBtn = screen.getAllByRole('button').find(b => /xoá gói/i.test(b.textContent ?? ''))!;
        fireEvent.click(delBtn);
        expect(Alert.alert).toHaveBeenCalled();
        expect(h.mutations.deleteListing.mutate).toHaveBeenCalled();
    });

    test('ProviderFleetScreen covers UAV statuses/errors and EQUIPMENT tab loading, empty, validation, create, and list', () => {
        h.fleet = loading();
        renderWithProviders(<ProviderFleetScreen/>).unmount();

        h.fleet = q({
            uavs: [
                {id: 1, model: 'M350', serialNumber: 'SN1', manufacturer: 'DJI', status: 'IN_USE'},
                {id: 2, model: 'M30', serialNumber: 'SN2', manufacturer: 'DJI', status: 'MAINTENANCE'},
                {id: 3, model: 'X1', serialNumber: 'SN3', manufacturer: 'Other', status: 'RETIRED'},
            ],
            equipment: [
                {id: 10, name: 'L2 LiDAR', type: 'SENSOR', quantity: 2, availableQuantity: 1},
                {id: 11, name: 'Custom Kit', type: 'UNKNOWN_CAT', quantity: 1, availableQuantity: 1},
            ],
        });
        h.mutations.registerUav = makeMutBoth();
        h.mutations.deleteUav = makeMutBoth();
        h.mutations.registerEquipment = makeMutBoth();

        renderWithProviders(<ProviderFleetScreen/>);

        // Registration and weight are required; a comma decimal is accepted
        const addUavBtn = screen.getByRole('button', {name: 'Thêm tàu bay UAV'});
        fireEvent.change(screen.getByLabelText(/Dòng tàu bay/), {target: {value: 'M3E'}});
        fireEvent.change(screen.getByLabelText(/Số Serial/), {target: {value: 'SN-9'}});
        fireEvent.click(addUavBtn);
        expect(h.mutations.registerUav.mutate).not.toHaveBeenCalled();
        fireEvent.change(screen.getByLabelText(/Số đăng ký/), {target: {value: 'VN-9'}});
        fireEvent.change(screen.getByLabelText(/Trọng lượng cất cánh/), {target: {value: '1,05'}});
        fireEvent.click(addUavBtn);
        expect(h.mutations.registerUav.mutate).toHaveBeenCalledWith(
            expect.objectContaining({registrationNumber: 'VN-9', maxTakeoffWeightKg: 1.05}),
            expect.anything(),
        );

        // Trigger UAV delete (hits onSuccess + onError)
        const delButtons = screen.getAllByRole('button').filter(b => /xóa/i.test(b.textContent ?? ''));
        if (delButtons[0]) fireEvent.click(delButtons[0]);

        // Switch to EQUIPMENT tab (lines 134, 226-295)
        const radios = screen.getAllByRole('radio');
        fireEvent.click(radios[1]);

        // Submit empty equipment -> validation error toast (lines 92-94)
        const addEquipBtn = screen.getAllByRole('button').find(b => /thêm/i.test(b.textContent ?? ''))!;
        fireEvent.click(addEquipBtn);
        expect(toast.show).toHaveBeenCalled();

        // Fill equipment name, serial, quantity and submit (lines 96-114, 240-260)
        const boxes = screen.getAllByRole('textbox');
        fireEvent.change(boxes[0], {target: {value: 'Pin TB65'}});
        if (boxes[1]) fireEvent.change(boxes[1], {target: {value: 'SN-BAT-1'}});
        if (boxes[2]) fireEvent.change(boxes[2], {target: {value: '4'}});
        fireEvent.click(addEquipBtn);
        expect(h.mutations.registerEquipment.mutate).toHaveBeenCalled();

        // Empty equipment & empty UAV
        h.fleet = q({uavs: [], equipment: []});
        renderWithProviders(<ProviderFleetScreen/>);
    });

    test('ProviderOrdersScreen & ProviderOrderAssignBox cover error, empty, ops pathname, 409 conflict refresh, assign, start, and complete', () => {
        h.orders = failed();
        const errRender = renderWithProviders(<ProviderOrdersScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        errRender.unmount();

        h.orders = q([]);
        const emptyRender = renderWithProviders(<ProviderOrdersScreen/>);
        const btns = screen.getAllByRole('button');
        fireEvent.click(btns[btns.length - 1]);
        expect(router.push).toHaveBeenCalledWith('/customer/provider/listings');
        emptyRender.unmount();

        // Operations portal pathname + all 3 actionable order statuses + 409 error self-healing (lines 105-115, 171-174, 240-318)
        nav.pathname = '/operations/provider/orders';
        h.orders = q([
            mission({id: 101, code: 'MS-P1', status: 'PENDING_PROVIDER', providerResponseStatus: 'PENDING_PROVIDER', quotedSubtotalVnd: undefined}),
            mission({id: 102, code: 'MS-P2', status: 'CONFIRMED', providerResponseStatus: 'ACCEPTED', uavId: undefined, operatorId: undefined}),
            mission({id: 103, code: 'MS-P3', status: 'IN_PROGRESS', providerResponseStatus: 'ACCEPTED'}),
        ]);
        h.mutations.respondToOrder = makeMutBoth();
        h.mutations.assignOrder = makeMutBoth();
        h.mutations.startOrder = makeMutBoth();
        h.mutations.completeOrder = makeMutBoth();

        const {unmount} = renderWithProviders(<ProviderOrdersScreen/>);
        // Tap order header -> pushes /operations/mission/[id]
        fireEvent.click(screen.getByLabelText(/MS-P1/));
        expect(router.push).toHaveBeenCalledWith({pathname: '/operations/mission/[id]', params: {id: '101'}});

        // Click specific order action buttons (accept, decline, assign, start, complete) without switching filter tab
        fireEvent.click(screen.getByRole('button', {name: /nhận đơn/i}));
        fireEvent.click(screen.getByRole('button', {name: /từ chối/i}));
        fireEvent.click(screen.getByRole('button', {name: /lưu phân công/i}));
        fireEvent.click(screen.getByRole('button', {name: /bắt đầu bay thực hiện/i}));
        // Empty handover note is rejected inline before mutating
        fireEvent.click(screen.getByRole('button', {name: /hoàn tất & bàn giao/i}));
        expect(h.mutations.completeOrder.mutate).not.toHaveBeenCalled();
        const noteBoxes = screen.getAllByRole('textbox');
        fireEvent.change(noteBoxes[noteBoxes.length - 1], {target: {value: 'Đã bàn giao 42 ảnh trực giao.'}});
        fireEvent.click(screen.getByRole('button', {name: /hoàn tất & bàn giao/i}));
        expect(h.mutations.respondToOrder.mutate).toHaveBeenCalled();
        expect(h.mutations.assignOrder.mutate).toHaveBeenCalled();
        expect(h.mutations.startOrder.mutate).toHaveBeenCalled();
        expect(h.mutations.completeOrder.mutate).toHaveBeenCalled();
        unmount();

        // Direct ProviderOrderAssignBox edge cases: empty uavs/pilots, and zero chosenUavId
        const onAssign = vi.fn();
        const onStart = vi.fn();
        renderWithProviders(
            <>
                <ProviderOrderAssignBox
                    uavs={[]}
                    pilots={[]}
                    assigning={false}
                    starting={false}
                    onAssign={onAssign}
                    onStart={onStart}
                />
                <ProviderOrderAssignBox
                    uavs={[{id: 0, serialNumber: 'BAD', model: 'Zero'} as never]}
                    pilots={[{id: 5, pilotUserId: 50, fullName: 'Pilot 5', licenseNumber: '', specialization: 'LiDAR'} as never]}
                    currentUavId={null}
                    currentPilotUserId={50}
                    assigning={false}
                    starting={false}
                    onAssign={onAssign}
                    onStart={onStart}
                />
            </>,
        );
        for (const b of screen.getAllByRole('button')) fireEvent.click(b);
        expect(onStart).toHaveBeenCalled();

        // MOB-06: matches only pilotUserId/userId (never p.id) & updates when async queries resolve
        const onAssignAsync = vi.fn();
        const asyncBox = renderWithProviders(
            <ProviderOrderAssignBox
                uavs={[]}
                pilots={[]}
                currentUavId={9}
                currentPilotUserId={50}
                assigning={false}
                starting={false}
                onAssign={onAssignAsync}
                onStart={onStart}
            />,
        );
        asyncBox.rerender(
            <ProviderOrderAssignBox
                uavs={[{id: 9, serialNumber: 'UAV-009', model: 'Matrice 350'} as never]}
                pilots={[
                    {id: 50, pilotUserId: 999, fullName: 'Wrong Match By Row Id'} as never,
                    {id: 7, pilotUserId: 50, fullName: 'Right Match By User Id'} as never,
                ]}
                currentUavId={9}
                currentPilotUserId={50}
                assigning={false}
                starting={false}
                onAssign={onAssignAsync}
                onStart={onStart}
            />,
        );
        expect(screen.getByText('Right Match By User Id')).toBeTruthy();
        expect(screen.queryByText('Wrong Match By Row Id')).toBeNull();
    });

    test('ProviderPilotsScreen covers loading, error, empty, form validation, create success/error, statuses, and delete error', () => {
        h.pilots = loading();
        renderWithProviders(<ProviderPilotsScreen/>).unmount();

        h.pilots = failed();
        const errRender = renderWithProviders(<ProviderPilotsScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        errRender.unmount();

        h.pilots = q([]);
        const emptyRender = renderWithProviders(<ProviderPilotsScreen/>);
        const emptyBtns = screen.getAllByRole('button');
        fireEvent.click(emptyBtns[emptyBtns.length - 1]); // opens form (line 183)
        emptyRender.unmount();

        h.pilots = q([
            {id: 1, fullName: 'Nguyễn A', status: 'AVAILABLE', licenseNumber: 'LIC-1', specialization: '', assignedUavModel: 'M350'},
            {id: 2, fullName: 'Trần B', status: 'IN_FLIGHT', licenseNumber: '', specialization: 'Agri', assignedUavModel: null},
            {id: 3, fullName: 'Lê C', status: 'OFF_DUTY', licenseNumber: 'LIC-3', specialization: 'Survey', assignedUavModel: null},
        ]);
        h.mutations.createPilot = makeMutBoth();
        h.mutations.deletePilot = makeMutBoth();

        renderWithProviders(<ProviderPilotsScreen/>);
        // Open add pilot form
        fireEvent.click(screen.getByRole('button', {name: /thêm kỹ sư/i}));
        const saveBtn = screen.getAllByRole('button').find(b => /lưu/i.test(b.textContent ?? ''))!;
        // Submit empty name -> validation error (lines 66-68)
        fireEvent.click(saveBtn);
        expect(toast.show).toHaveBeenCalled();

        // Fill all 5 text fields and save (lines 70-94)
        const boxes = screen.getAllByRole('textbox');
        boxes.forEach((box, idx) => fireEvent.change(box, {target: {value: idx === 0 ? 'Kỹ sư mới' : `val-${idx}`}}));
        fireEvent.change(screen.getByLabelText('Ngày hết hạn'), {target: {value: ''}});
        fireEvent.click(saveBtn);
        expect(toast.show).toHaveBeenLastCalledWith('Vui lòng chọn hạng và ngày hết hạn giấy phép.', 'error');
        expect(h.mutations.createPilot.mutate).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', {name: /hạng giấy phép/i}));
        fireEvent.click(screen.getByText('Hạng B'));
        fireEvent.change(screen.getByLabelText('Ngày hết hạn'), {target: {value: '2036-01-31'}});
        fireEvent.click(saveBtn);
        expect(h.mutations.createPilot.mutate).toHaveBeenCalledWith(
            expect.objectContaining({licenseClass: 'B', licenseExpiresOn: '2036-01-31'}),
            expect.anything(),
        );

        // Delete pilot (hits onSuccess + onError)
        const delBtns = screen.getAllByRole('button').filter(b => /x[oó][aá]/i.test(b.textContent ?? ''));
        fireEvent.click(delBtns[0] ?? screen.getAllByRole('button').at(-1)!);
        expect(h.mutations.deletePilot.mutate).toHaveBeenCalled();
    });

    test('ProviderOnboardingScreen, ProviderKycDocumentsCard & ProviderWalletScreen cover remaining branches', async () => {
        // 1) ProviderOnboardingScreen with pending profile, undefined profile, VERIFIED badge, and mutation errors
        h.profile = loading();
        renderWithProviders(<ProviderOnboardingScreen/>).unmount();

        h.profile = q(providerProfile({verificationStatus: 'VERIFIED', documents: []}));
        h.mutations.upsertProfile = makeMutBoth();
        h.mutations.addDocument = makeMutBoth();
        h.mutations.deleteDocument = makeMutBoth();

        const {unmount: uOnb} = renderWithProviders(<ProviderOnboardingScreen/>);
        fireEvent.click(screen.getAllByRole('tab')[0]); // missing documents resume on step 2; go back to the profile
        const radios = screen.getAllByRole('radio');
        fireEvent.click(radios[1]); // INDIVIDUAL (line 149)
        const onbBtns = screen.getAllByRole('button');
        onbBtns.forEach(b => fireEvent.click(b));
        uOnb();

        // 2) ProviderKycDocumentsCard: openDocument error, thumb onError retry, doc without URL, optional docs open by default
        const getUrl = vi
            .fn()
            .mockRejectedValueOnce(new Error('expired'))
            .mockResolvedValueOnce({mediaId: 5, url: 'https://cdn.example/fresh.jpg'});
        const {container, unmount: uKyc} = renderWithProviders(
            <ProviderKycDocumentsCard
                providerType="INDIVIDUAL"
                documents={[
                    {id: 1, documentType: 'PILOT_CERTIFICATE', title: 'Bằng bay', status: 'VERIFIED', mediaAssetId: 5, downloadUrl: 'https://cdn.example/old.jpg'} as never,
                    {id: 2, documentType: 'BUSINESS_LICENSE', title: 'Chưa có file', status: 'PENDING', mediaAssetId: null, fileUrl: null, downloadUrl: null} as never,
                ]}
                actions={{
                    onUploadAsset: vi.fn(async () => ({mediaId: 9})),
                    onDiscardUpload: vi.fn(),
                    onAddDocument: vi.fn(async () => undefined),
                    onGetDocumentDownloadUrl: getUrl,
                    onDeleteDocument: vi.fn(),
                }}
            />,
        );
        // Optional BUSINESS_LICENSE already has a document, so the optional section starts expanded.
        expect(screen.getByText('Chưa có file')).toBeTruthy();
        // Click doc with mediaAssetId -> getUrl rejects -> toast error
        fireEvent.click(screen.getByLabelText('Bằng bay'));
        await waitFor(() => expect(getUrl).toHaveBeenCalledTimes(1));

        // Trigger Image onError if rendered
        const img = container.querySelector('img');
        if (img) {
            fireEvent.error(img);
            fireEvent.error(img);
        }
        uKyc();

        // 3) ProviderWalletScreen: loading, undefined wallet, payout bounds error, insufficient balance, error toast, PAID/REJECTED/PENDING statuses, empty payouts/txs
        h.wallet = loading();
        renderWithProviders(<ProviderWalletScreen/>).unmount();

        h.wallet = q({
            availableBalanceVnd: 1_000_000,
            escrowHeldVnd: 500_000,
            pendingPayoutVnd: 0,
            platformFeeRate: 0.1,
            bankName: 'Vietcombank',
            bankAccountNumber: '0123456789',
            bankAccountHolder: 'CONG TY SAO MAI',
            payouts: [
                {id: 1, code: 'PO-1', status: 'PAID', amountVnd: 500_000, bankName: 'VCB', bankAccountNumber: '123', bankTransferRef: 'UNC-1', adminNote: 'OK'},
                {id: 2, code: 'PO-2', status: 'REJECTED', amountVnd: 600_000, bankName: 'VCB', bankAccountNumber: '123', bankTransferRef: null, adminNote: null},
                {id: 3, code: 'PO-3', status: 'PENDING', amountVnd: 700_000, bankName: 'VCB', bankAccountNumber: '123'},
            ],
            recentTransactions: [
                {id: 1, transactionType: 'ESCROW_RELEASE', netAmountVnd: 900_000, description: '', createdAt: null},
            ],
        });
        h.mutations.requestPayout = makeMutBoth();

        const {unmount: uWal} = renderWithProviders(<ProviderWalletScreen/>);
        const amountBox = screen.getAllByRole('textbox')[0];
        const reqBtn = screen.getAllByRole('button').find(b => /rút tiền|yêu cầu rút/i.test(b.textContent ?? ''))!;

        // Out of bounds (< minPayoutVnd) (lines 70-78)
        fireEvent.change(amountBox, {target: {value: '10'}});
        fireEvent.click(reqBtn);

        // Insufficient balance (> available 1_000_000) (lines 80-82)
        fireEvent.change(amountBox, {target: {value: '2000000'}});
        fireEvent.click(reqBtn);

        // Valid payout -> hits onSuccess + onError (lines 84-97)
        fireEvent.change(amountBox, {target: {value: '500000'}});
        fireEvent.click(reqBtn);
        expect(h.mutations.requestPayout.mutate).toHaveBeenCalled();
        uWal();

        // Empty wallet (undefined) -> covers empty payouts & empty transactions & ?? 0 fallbacks
        h.wallet = q(undefined);
        renderWithProviders(<ProviderWalletScreen/>);
    });

    test('ProviderOrderRespondBox sends the chosen AVAILABLE pilot as pilotId, or omits it for the fleet owner', () => {
        const onRespond = vi.fn();
        renderWithProviders(
            <ProviderOrderRespondBox uavs={providerFleet().uavs} pilots={providerPilots()} responding={false} onRespond={onRespond}/>,
        );
        // Empty choice: fleet owner flies, no pilotId
        fireEvent.click(screen.getByRole('button', {name: /nhận đơn/i}));
        expect(onRespond).toHaveBeenLastCalledWith({accept: true, uavId: undefined, pilotId: undefined, responseNote: undefined});

        fireEvent.click(screen.getByRole('button', {name: /^Kỹ sư điều khiển:/}));
        expect(screen.getByRole('radio', {name: /chủ đội bay trực tiếp điều khiển/})).toBeTruthy();
        expect(screen.queryByRole('radio', {name: /Trần Thị Lái|Lê Văn Nghỉ/})).toBeNull();
        fireEvent.click(screen.getByRole('radio', {name: 'Nguyễn Văn Bay · LIC-1'}));
        fireEvent.change(screen.getByRole('textbox'), {target: {value: ' Bay sáng '}});
        fireEvent.click(screen.getByRole('button', {name: /nhận đơn/i}));
        expect(onRespond).toHaveBeenLastCalledWith({accept: true, uavId: undefined, pilotId: 1, responseNote: 'Bay sáng'});

        fireEvent.click(screen.getByRole('button', {name: /từ chối/i}));
        expect(onRespond).toHaveBeenLastCalledWith({accept: false, responseNote: 'Bay sáng'});
    });

    test('ProviderOrdersScreen shows respond conflicts verbatim and gates actions by response/flight status', () => {
        h.fleet = q(providerFleet());
        h.pilots = q(providerPilots());
        h.orders = q([
            mission({id: 201, code: 'MS-R1', status: 'CONFIRMED', providerResponseStatus: 'PENDING_PROVIDER'}),
            mission({id: 202, code: 'MS-R2', status: 'IN_FLIGHT', providerResponseStatus: 'ACCEPTED'}),
            mission({id: 203, code: 'MS-R3', status: 'CANCELLED', providerResponseStatus: 'DECLINED'}),
        ]);
        const conflict = {status: 409, code: 'OPERATOR_TIME_CONFLICT', message: 'Chủ đội bay đã có lịch bay khác trùng khung giờ này.'};
        h.mutations.respondToOrder = {
            ...m(),
            mutate: vi.fn((_v: unknown, opts?: { onError?: (e: unknown) => void }) => opts?.onError?.(conflict)),
        } as unknown as ReturnType<typeof m>;
        renderWithProviders(<ProviderOrdersScreen/>);

        expect(screen.getAllByRole('button', {name: /nhận đơn/i})).toHaveLength(1);
        expect(screen.queryByRole('button', {name: /hoàn tất & bàn giao/i})).toBeNull();
        fireEvent.click(screen.getByRole('button', {name: /nhận đơn/i}));
        expect(h.mutations.respondToOrder.mutate).toHaveBeenCalledWith(
            {missionId: 201, payload: expect.objectContaining({accept: true})},
            expect.anything(),
        );
        expect(toast.show).toHaveBeenCalledWith(conflict.message, 'error');
        expect(h.orders.refetch).toHaveBeenCalled();
    });

    test('ProviderListingsScreen says the edit went back to review when the saved listing is PENDING_REVIEW', () => {
        h.listings = q([listing({id: 30, title: 'Gói đang bán', moderationStatus: 'PUBLISHED'})]);
        h.mutations.updateListing = m({id: 30, moderationStatus: 'PENDING_REVIEW'});
        renderWithProviders(<ProviderListingsScreen/>);
        fireEvent.click(screen.getAllByRole('button').find(b => /sửa|chỉnh/i.test(b.textContent ?? ''))!);
        fireEvent.click(screen.getByRole('button', {name: /lưu thay đổi/i}));
        expect(toast.show).toHaveBeenLastCalledWith('Đã gửi duyệt lại thay đổi', 'success');
    });
});
