import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor, within} from '@testing-library/react';
import {Alert, Linking} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import {ProviderOnboardingScreen} from '@/components/marketplace/provider/ProviderOnboardingScreen';
import {ProviderRfqBiddingList} from '@/components/marketplace/provider/ProviderRfqBiddingList';
import {renderWithProviders} from '../_setup/render';
import {loading, type m, mutations, q} from '../_setup/query';
import {mission, providerProfile} from '../_setup/fixtures';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    profile: {} as Record<string, unknown>,
    mutations: {} as Record<string, ReturnType<typeof m>>,
}));

vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useSiteInfo', () => import('../_setup/site-info-mock'));
vi.mock('@/hooks/useProviderStudio', () => ({
    useMyProviderProfile: () => h.profile,
    useProviderStudioMutations: () => h.mutations,
}));

const LABEL = {
    IDENTITY_CARD: 'CCCD / Hộ chiếu người đại diện pháp luật',
    PILOT_CERTIFICATE: 'Chứng chỉ điều khiển UAV / Năng định tổ lái',
    UAV_REGISTRATION: 'Hồ sơ đăng ký tàu bay & Serial thiết bị',
    INSURANCE_POLICY: 'Chứng nhận bảo hiểm trách nhiệm dân sự bay',
    PLATFORM_FEE_AGREEMENT: 'Bản xác nhận Phụ lục Biểu phí & Quy chế đối soát dịch vụ',
} as const;
type DocType = keyof typeof LABEL;
const doc = (id: number, documentType: DocType, status: 'PENDING' | 'APPROVED' | 'REJECTED', extra: Record<string, unknown> = {}) =>
    ({id, documentType, title: LABEL[documentType], status, ...extra});
const allRequired = (status: 'PENDING' | 'APPROVED' = 'PENDING') =>
    (Object.keys(LABEL) as DocType[]).map((type, idx) => doc(idx + 1, type, status));
const typeRow = (type: DocType) => within(screen.getByLabelText(new RegExp(`^${LABEL[type].replace(/[/&()]/g, '.')}: `)));

// The native date picker has no DOM; a plain input stands in for it.
vi.mock('@/components/marketplace/provider/ExpiryDateField', () => ({
    ExpiryDateField: ({label, value, onChange}: {label: string; value: string; onChange: (v: string) => void}) => (
        <input aria-label={label} value={value} onChange={e => onChange(e.target.value)}/>
    ),
}));

describe('ProviderOnboardingScreen: 3-step KYC', () => {
    beforeEach(() => {
        h.profile = q(providerProfile({
            providerType: 'INDIVIDUAL',
            verificationStatus: 'REJECTED',
            reviewNote: 'Thiếu bảo hiểm',
            documents: [
                doc(1, 'IDENTITY_CARD', 'APPROVED', {mediaAssetId: 88, downloadUrl: 'https://cdn.example.com/cccd.jpg'}),
                doc(2, 'PILOT_CERTIFICATE', 'REJECTED', {mediaAssetId: 89, reviewerNote: 'Ảnh mờ, chụp lại'}),
            ],
        }) as never);
        h.mutations = mutations({mediaId: 99, url: 'https://cdn.example.com/signed.jpg'});
        toast.show.mockClear();
        vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    });

    test('welcome -> step 1: loading, welcome intro, guarded stepper, validation, "Lưu & tiếp tục" saves a draft and opens step 2', () => {
        h.profile = loading();
        renderWithProviders(<ProviderOnboardingScreen/>).unmount();

        h.profile = q(null);
        renderWithProviders(<ProviderOnboardingScreen/>);
        expect(screen.getByText('Chào mừng đến với Kênh Đối tác UAV PAS')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Bắt đầu mở gian hàng'}));

        expect(screen.queryByText(/Hồ sơ nháp/)).toBeNull();
        // Icon-only back button on step 1 returns to welcome, then enter step 1 again.
        fireEvent.click(screen.getByRole('button', {name: 'Quay lại'}));
        expect(screen.getByText('Chào mừng đến với Kênh Đối tác UAV PAS')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Bắt đầu mở gian hàng'}));

        // No provider record yet: documents/review are locked until the draft is saved.
        fireEvent.click(screen.getAllByRole('tab')[1]);
        expect(toast.show).toHaveBeenCalledWith('Hãy lưu thông tin đối tác ở Bước 1 trước.', 'error');

        const saveBtn = screen.getByRole('button', {name: 'Lưu & tiếp tục'});
        fireEvent.click(saveBtn);
        expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'error'); // empty display name
        expect(h.mutations.upsertProfile.mutate).not.toHaveBeenCalled();

        // Expand optional extras so all fields are exercised.
        fireEvent.click(screen.getByRole('button', {name: 'Thông tin bổ sung (tuỳ chọn)'}));
        const inputs = screen.getAllByRole('textbox');
        inputs.forEach((box, idx) => fireEvent.change(box, {target: {value: idx === 3 ? '100' : 'Giá trị mới'}}));
        fireEvent.click(saveBtn);
        expect(h.mutations.upsertProfile.mutate).toHaveBeenCalledWith(
            expect.objectContaining({displayName: 'Giá trị mới', submitForReview: false}),
            expect.anything(),
        );
        expect(screen.getByText('Giấy tờ khác (không bắt buộc)')).toBeTruthy();
        expect(screen.queryByText(/Liên kết bản chụp/)).toBeNull();
        expect(screen.queryByRole('button', {name: /thêm chứng từ/i})).toBeNull();
    });

    test('step 2: per-type rows upload and create the document at once; reject, open, delete, optional types', async () => {
        renderWithProviders(<ProviderOnboardingScreen/>);
        // Missing documents -> resumes on step 2; banner carries the admin note.
        expect(screen.getByText('Ghi chú từ admin: Thiếu bảo hiểm')).toBeTruthy();
        expect(screen.getByText(/Đã nộp 1\/5 giấy tờ bắt buộc/)).toBeTruthy();
        expect(screen.getAllByRole('button', {name: 'Tải ảnh'})).toHaveLength(3);
        expect(typeRow('IDENTITY_CARD').queryByRole('button', {name: 'Tải ảnh'})).toBeNull(); // approved
        expect(typeRow('PILOT_CERTIFICATE').getByRole('button', {name: 'Nộp lại ảnh'})).toBeTruthy();
        expect(screen.getByText('Lý do từ chối: Ảnh mờ, chụp lại')).toBeTruthy();
        // "Số hiệu" only on CCCD / giấy phép / đăng ký UAV
        expect(typeRow('UAV_REGISTRATION').getByLabelText('Số hiệu giấy tờ')).toBeTruthy();
        expect(typeRow('INSURANCE_POLICY').queryByLabelText('Số hiệu giấy tờ')).toBeNull();

        // Photo upload -> POST documents {type, title = label, number, mediaAssetId}, no fileUrl
        vi.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///tmp/uav.heic', fileName: 'uav.heic', mimeType: 'image/jpeg', fileSize: 1234}],
        } as never);
        fireEvent.change(typeRow('UAV_REGISTRATION').getByLabelText('Số hiệu giấy tờ'), {target: {value: 'VN-UAV-01'}});
        fireEvent.click(typeRow('UAV_REGISTRATION').getByRole('button', {name: 'Tải ảnh'}));
        await waitFor(() => expect(h.mutations.addDocument.mutateAsync).toHaveBeenCalledTimes(1));
        expect(h.mutations.uploadDocumentAsset.mutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({fileName: 'uav.jpg', mimeType: 'image/jpeg'}),
        );
        const payload = (h.mutations.addDocument.mutateAsync.mock.calls as unknown[][])[0][0] as Record<string, unknown>;
        expect(payload).toEqual({
            documentType: 'UAV_REGISTRATION', title: LABEL.UAV_REGISTRATION, documentNumber: 'VN-UAV-01', mediaAssetId: 99,
        });
        expect(payload).not.toHaveProperty('fileUrl');
        expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(
            expect.objectContaining({preferredAssetRepresentationMode: 'compatible'}),
        );
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith(`Đã tải lên: ${LABEL.UAV_REGISTRATION}`, 'success'));

        // PDF resubmission for the rejected type (mime inferred from the name)
        vi.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
            canceled: false, assets: [{uri: 'file:///tmp/cert.pdf', name: 'cert.pdf', size: 2048}],
        } as never);
        // A certificate always ends on a date, so the file picker waits for it.
        fireEvent.click(typeRow('PILOT_CERTIFICATE').getByRole('button', {name: 'Nộp lại PDF'}));
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith('Vui lòng chọn ngày hết hạn trước khi tải giấy tờ.', 'error'));
        fireEvent.change(typeRow('PILOT_CERTIFICATE').getByLabelText('Ngày hết hạn'), {target: {value: '2036-01-31'}});
        fireEvent.click(typeRow('PILOT_CERTIFICATE').getByRole('button', {name: 'Nộp lại PDF'}));
        await waitFor(() => expect(h.mutations.addDocument.mutateAsync).toHaveBeenCalledTimes(2));
        expect(h.mutations.uploadDocumentAsset.mutateAsync).toHaveBeenLastCalledWith(
            expect.objectContaining({mimeType: 'application/pdf', fileName: 'cert.pdf'}),
        );
        expect(h.mutations.addDocument.mutateAsync).toHaveBeenLastCalledWith(
            {documentType: 'PILOT_CERTIFICATE', title: LABEL.PILOT_CERTIFICATE, documentNumber: undefined, expiresOn: '2036-01-31', mediaAssetId: 99},
        );

        fireEvent.change(typeRow('INSURANCE_POLICY').getByLabelText('Ngày hết hạn'), {target: {value: '2030-06-30'}});
        // Creating the document fails with a raw dev code -> stored file is discarded, friendly fallback shown (never raw code)
        vi.mocked(h.mutations.addDocument.mutateAsync).mockRejectedValueOnce(new Error('DOCUMENT_FILE_REQUIRED'));
        vi.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
            canceled: false, assets: [{uri: 'file:///tmp/ins.jpg', fileName: 'ins.jpg', mimeType: 'image/jpeg'}],
        } as never);
        fireEvent.click(typeRow('INSURANCE_POLICY').getByRole('button', {name: 'Tải ảnh'}));
        await waitFor(() =>
            expect(toast.show).toHaveBeenCalledWith('Không thể lưu thay đổi. Vui lòng kiểm tra thông tin.', 'error'),
        );
        expect(toast.show).not.toHaveBeenCalledWith('DOCUMENT_FILE_REQUIRED', 'error');
        expect(h.mutations.discardDocumentUpload.mutateAsync).toHaveBeenCalledWith(99);

        // Client-side checks: permission, type, size -> nothing uploaded
        const uploads = vi.mocked(h.mutations.uploadDocumentAsset.mutateAsync).mock.calls.length;
        vi.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValueOnce({granted: false} as never);
        fireEvent.click(typeRow('INSURANCE_POLICY').getByRole('button', {name: 'Tải ảnh'}));
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith(expect.stringContaining('quyền thư viện'), 'error'));
        vi.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
            canceled: false, assets: [{uri: 'file:///tmp/a.heic', name: 'a.heic', mimeType: 'image/heic', size: 10}],
        } as never);
        fireEvent.click(typeRow('INSURANCE_POLICY').getByRole('button', {name: 'Chọn tệp PDF'}));
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith(expect.stringContaining('PDF'), 'error'));
        vi.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
            canceled: false, assets: [{uri: 'file:///tmp/big.pdf', name: 'big.pdf', mimeType: 'application/pdf', size: 25_000_001}],
        } as never);
        fireEvent.click(typeRow('INSURANCE_POLICY').getByRole('button', {name: 'Chọn tệp PDF'}));
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith(expect.stringContaining('25 MB'), 'error'));
        expect(vi.mocked(h.mutations.uploadDocumentAsset.mutateAsync).mock.calls.length).toBe(uploads);

        // Open: signed URL for stored files
        fireEvent.click(typeRow('IDENTITY_CARD').getByRole('button', {name: LABEL.IDENTITY_CARD}));
        await waitFor(() => expect(h.mutations.getDocumentDownloadUrl.mutateAsync).toHaveBeenCalledWith(1));
        await waitFor(() => expect(Linking.openURL).toHaveBeenCalledWith('https://cdn.example.com/signed.jpg'));

        // Delete: approved is locked, the rejected one asks Huỷ / Xoá first
        const delBtns = screen.getAllByRole('button', {name: /^(xoá|xóa)$/i});
        expect(delBtns).toHaveLength(1);
        const alertSpy = vi.spyOn(Alert, 'alert').mockImplementation(() => undefined);
        fireEvent.click(delBtns[0]);
        expect(h.mutations.deleteDocument.mutate).not.toHaveBeenCalled();
        const buttons = alertSpy.mock.calls[0][2]!;
        buttons[buttons.length - 1].onPress?.();
        expect(h.mutations.deleteDocument.mutate).toHaveBeenCalledWith(2, expect.anything());

        // Optional types stay collapsed until asked for
        expect(screen.queryByText('Giấy chứng nhận đăng ký doanh nghiệp / Hộ kinh doanh')).toBeNull();
        fireEvent.click(screen.getByRole('button', {name: 'Giấy tờ khác (không bắt buộc)'}));
        expect(screen.getByText('Giấy chứng nhận đăng ký doanh nghiệp / Hộ kinh doanh')).toBeTruthy();
        expect(screen.getByText('Văn bản chấp thuận khai thác / Phép bay chuyên ngành')).toBeTruthy();

        // Back / Next
        fireEvent.click(screen.getByRole('button', {name: 'Tiếp tục'}));
        expect(screen.getByRole('button', {name: 'Gửi duyệt hồ sơ'})).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Quay lại'}));
        fireEvent.click(screen.getByRole('button', {name: 'Quay lại'}));
        expect(screen.getByRole('button', {name: 'Lưu & tiếp tục'})).toBeTruthy();
    });

    test('step 3: submit is enabled only with MST/CCCD and every required type non-rejected', () => {
        const submitBtn = () => screen.getByRole('button', {name: 'Gửi duyệt hồ sơ'});

        h.profile = q(providerProfile({providerType: 'INDIVIDUAL', verificationStatus: 'DRAFT', taxOrIdNumber: '', documents: allRequired() as never}));
        const first = renderWithProviders(<ProviderOnboardingScreen/>);
        expect(submitBtn().getAttribute('aria-disabled')).toBe('true');
        expect(screen.getByText(/Mã số thuế \/ số CCCD/)).toBeTruthy();
        first.unmount();

        const docs = allRequired('APPROVED');
        docs[4] = doc(5, 'PLATFORM_FEE_AGREEMENT', 'REJECTED');
        h.profile = q(providerProfile({providerType: 'INDIVIDUAL', verificationStatus: 'DRAFT', documents: docs as never}));
        const second = renderWithProviders(<ProviderOnboardingScreen/>);
        fireEvent.click(screen.getAllByRole('tab')[2]);
        expect(submitBtn().getAttribute('aria-disabled')).toBe('true');
        expect(screen.getByText(`• ${LABEL.PLATFORM_FEE_AGREEMENT}`)).toBeTruthy();
        second.unmount();

        h.profile = q(providerProfile({providerType: 'INDIVIDUAL', verificationStatus: 'DRAFT', documents: allRequired() as never}));
        const third = renderWithProviders(<ProviderOnboardingScreen/>);
        expect(screen.getByText('Giấy tờ bắt buộc: 5/5')).toBeTruthy();
        expect(submitBtn().getAttribute('aria-disabled')).not.toBe('true');
        fireEvent.click(submitBtn());
        expect(h.mutations.upsertProfile.mutate).toHaveBeenCalledWith(
            expect.objectContaining({submitForReview: true, taxOrIdNumber: '0101234567'}),
            expect.anything(),
        );
        expect(toast.show).toHaveBeenCalledWith('Đã gửi hồ sơ đối tác tới Ban quản trị xét duyệt.', 'success');
        third.unmount();

        h.profile = q(providerProfile({providerType: 'INDIVIDUAL', verificationStatus: 'PENDING_REVIEW', documents: allRequired() as never}));
        renderWithProviders(<ProviderOnboardingScreen/>);
        expect(screen.getByText(/Đang chờ admin duyệt — bạn sẽ nhận thông báo/)).toBeTruthy();
        expect(screen.queryByRole('button', {name: 'Gửi duyệt hồ sơ'})).toBeNull();
    });
});

describe('ProviderRfqBiddingList', () => {
    test('loading, empty, existing bid and submitting new bid', () => {
        const onSubmitBid = vi.fn((_id, _payload, onDone: () => void) => onDone());
        renderWithProviders(
            <ProviderRfqBiddingList rfqs={[]} myBids={[]} isPending submitting={false} onSubmitBid={onSubmitBid}/>,
        ).unmount();

        renderWithProviders(
            <ProviderRfqBiddingList rfqs={[]} myBids={[]} isPending={false} submitting={false} onSubmitBid={onSubmitBid}/>,
        ).unmount();

        renderWithProviders(
            <ProviderRfqBiddingList
                rfqs={[mission({id: 1, code: 'RFQ-1'}), mission({id: 2, code: 'RFQ-2', description: 'Cần bay gấp'})]}
                myBids={[{
                    id: 10, missionId: 1, missionCode: 'RFQ-1', missionTitle: 'Khảo sát',
                    providerId: 3, providerSlug: 'sao-mai', providerDisplayName: 'Sao Mai',
                    providerRatingAvg: 4.8, providerCompletedMissionsCount: 20,
                    proposedPriceVnd: 9_000_000, proposalNote: 'Ok', status: 'PENDING', createdAt: '2026-12-01',
                }]}
                isPending={false}
                submitting={false}
                onSubmitBid={onSubmitBid}
            />,
        );
        expect(screen.getByText('RFQ-1')).toBeTruthy();
        // Open bid form on RFQ-2
        fireEvent.click(screen.getByRole('button', {name: /gửi báo giá cho yêu cầu này/i}));
        const boxes = screen.getAllByRole('textbox');
        fireEvent.change(boxes[0], {target: {value: '8500000'}});
        fireEvent.change(boxes[1], {target: {value: '48'}});
        fireEvent.change(boxes[2], {target: {value: 'Matrice 350 RTK'}});
        fireEvent.change(boxes[3], {target: {value: 'Đội bay sẵn sàng'}});
        fireEvent.click(screen.getByRole('button', {name: /gửi báo giá cạnh tranh/i}));
        expect(onSubmitBid).toHaveBeenCalledWith(
            2,
            expect.objectContaining({proposedPriceVnd: 8500000, estimatedDeliveryHours: 48, proposedUavModel: 'Matrice 350 RTK'}),
            expect.any(Function),
        );
    });
});
