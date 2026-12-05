import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Linking} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {ProviderOnboardingScreen} from '@/components/marketplace/provider/ProviderOnboardingScreen';
import {ProviderKycDocumentsCard} from '@/components/marketplace/provider/ProviderKycDocumentsCard';
import {ProviderRfqBiddingList} from '@/components/marketplace/provider/ProviderRfqBiddingList';
import {renderWithProviders} from '../_setup/render';
import {loading, mutations, q} from '../_setup/query';
import {mission, providerProfile} from '../_setup/fixtures';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    profile: {} as Record<string, unknown>,
    mutations: {} as Record<string, unknown>,
}));

vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useSiteInfo', () => import('../_setup/site-info-mock'));
vi.mock('@/hooks/useProviderStudio', () => ({
    useMyProviderProfile: () => h.profile,
    useProviderStudioMutations: () => h.mutations,
}));

describe('ProviderOnboardingScreen & ProviderKycDocumentsCard', () => {
    beforeEach(() => {
        h.profile = q(providerProfile({
            verificationStatus: 'PENDING_REVIEW',
            documents: [
                {
                    id: 1,
                    documentType: 'PILOT_CERTIFICATE',
                    title: 'Chứng chỉ bay',
                    status: 'APPROVED',
                    mediaAssetId: 88,
                    downloadUrl: 'https://cdn.example.com/cert.jpg',
                },
                {
                    id: 2,
                    documentType: 'BUSINESS_LICENSE',
                    title: 'Giấy phép kinh doanh',
                    status: 'PENDING',
                    fileUrl: 'https://cdn.example.com/license.pdf',
                },
            ],
        }));
        h.mutations = mutations({mediaId: 99, url: 'https://cdn.example.com/signed.jpg'});
        toast.show.mockClear();
        vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    });

    test('onboarding: loading, edit fields, save draft and submit KYC', () => {
        h.profile = loading();
        renderWithProviders(<ProviderOnboardingScreen/>).unmount();

        h.profile = q(providerProfile({verificationStatus: 'VERIFIED'}));
        renderWithProviders(<ProviderOnboardingScreen/>);
        const inputs = screen.getAllByRole('textbox');
        inputs.forEach((box, idx) => fireEvent.change(box, {target: {value: idx === 4 ? '100' : 'Giá trị mới'}}));
        screen.getAllByRole('button').forEach(btn => fireEvent.click(btn));
        expect(toast.show).toHaveBeenCalled();

        // Empty displayName triggers error toast
        fireEvent.change(inputs[0], {target: {value: '   '}});
        screen.getAllByRole('button').forEach(btn => fireEvent.click(btn));
        expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'error');
    });

    test('KYC card: permission denied, upload photo, discard on cancel/unmount, validation, open & delete doc', async () => {
        const onUploadAsset = vi.fn(async () => ({mediaId: 501}));
        const onDiscardUpload = vi.fn(async () => undefined);
        const onGetDocumentDownloadUrl = vi.fn(async () => ({mediaId: 88, url: 'https://cdn.example.com/fresh.jpg'}));
        const onAddDocument = vi.fn((_input, onDone: () => void) => onDone());
        const onDeleteDocument = vi.fn();

        const docs = [
            {
                id: 1,
                documentType: 'PILOT_CERTIFICATE' as const,
                title: 'Chứng chỉ bay',
                status: 'APPROVED' as const,
                mediaAssetId: 88,
                downloadUrl: 'https://cdn.example.com/cert.jpg',
            },
            {
                id: 2,
                documentType: 'BUSINESS_LICENSE' as const,
                title: 'Hợp đồng',
                status: 'PENDING' as const,
                fileUrl: 'https://cdn.example.com/doc.pdf',
            },
        ];

        const rendered = renderWithProviders(
            <ProviderKycDocumentsCard
                documents={docs}
                isAdding={false}
                onUploadAsset={onUploadAsset}
                onDiscardUpload={onDiscardUpload}
                onGetDocumentDownloadUrl={onGetDocumentDownloadUrl}
                onAddDocument={onAddDocument}
                onDeleteDocument={onDeleteDocument}
            />,
        );

        // Validation: missing title
        const addBtn = screen.getByRole('button', {name: /thêm chứng từ/i});
        fireEvent.click(addBtn);
        expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'error');

        // Validation: non-https url
        const inputs = screen.getAllByRole('textbox');
        fireEvent.change(inputs[0], {target: {value: 'Giấy phép bay'}});
        fireEvent.change(inputs[2], {target: {value: 'http://insecure.test/a.pdf'}});
        fireEvent.click(addBtn);
        expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'error');

        // Validation: missing both upload and url
        fireEvent.change(inputs[2], {target: {value: ''}});
        fireEvent.click(addBtn);
        expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'error');

        // Permission denied branch
        vi.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValueOnce({granted: false} as never);
        const pickBtn = screen.getByRole('button', {name: /chọn ảnh giấy tờ/i});
        fireEvent.click(pickBtn);
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith(expect.stringContaining('quyền thư viện'), 'error'));

        // Upload photo success
        vi.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValueOnce({granted: true} as never);
        vi.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///tmp/cert.jpg', fileName: 'cert.jpg', mimeType: 'image/jpeg', fileSize: 1234}],
        } as never);
        fireEvent.click(pickBtn);
        await waitFor(() => expect(onUploadAsset).toHaveBeenCalled());
        await waitFor(() => expect(screen.getByText(/#501/)).toBeTruthy());

        // Cancel uploaded photo triggers discard
        fireEvent.click(screen.getByRole('button', {name: /huỷ|hủy/i}));
        expect(onDiscardUpload).toHaveBeenCalledWith(501);

        // Upload again and add document
        vi.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValueOnce({granted: true} as never);
        vi.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///tmp/cert2.jpg', fileName: 'cert2.jpg', mimeType: 'image/jpeg'}],
        } as never);
        fireEvent.click(screen.getByRole('button', {name: /chọn ảnh giấy tờ/i}));
        await waitFor(() => expect(screen.getByText(/#501/)).toBeTruthy());
        fireEvent.change(screen.getAllByRole('textbox')[0], {target: {value: 'Giấy phép mới'}});
        fireEvent.change(screen.getAllByRole('textbox')[1], {target: {value: 'GP-99'}});
        fireEvent.click(addBtn);
        expect(onAddDocument).toHaveBeenCalled();

        // Open documents (signed mediaAssetId and direct fileUrl)
        fireEvent.click(screen.getByRole('button', {name: 'Chứng chỉ bay'}));
        fireEvent.click(screen.getByRole('button', {name: 'Hợp đồng'}));
        await waitFor(() => expect(onGetDocumentDownloadUrl).toHaveBeenCalledWith(1));
        await waitFor(() => expect(Linking.openURL).toHaveBeenCalledWith('https://cdn.example.com/fresh.jpg'));

        // Delete document
        const delBtns = screen.getAllByRole('button', {name: /xoá|xóa/i});
        fireEvent.click(delBtns[0]);
        expect(onDeleteDocument).toHaveBeenCalledWith(1);

        // Upload error branch + unmount cleanup
        onUploadAsset.mockRejectedValueOnce(new Error('Upload fail'));
        vi.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValueOnce({granted: true} as never);
        vi.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///tmp/fail.jpg'}],
        } as never);
        fireEvent.click(screen.getByRole('button', {name: /chọn ảnh giấy tờ/i}));
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith('Upload fail', 'error'));

        // Leave an uploaded asset pending and unmount to cover orphan cleanup
        onUploadAsset.mockResolvedValueOnce({mediaId: 777});
        vi.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValueOnce({granted: true} as never);
        vi.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///tmp/orphan.jpg', fileName: 'orphan.jpg'}],
        } as never);
        fireEvent.click(screen.getByRole('button', {name: /chọn ảnh giấy tờ/i}));
        await waitFor(() => expect(screen.getByText(/#777/)).toBeTruthy());
        rendered.unmount();
        expect(onDiscardUpload).toHaveBeenCalledWith(777);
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
        fireEvent.click(screen.getByRole('button'));
        const boxes = screen.getAllByRole('textbox');
        fireEvent.change(boxes[0], {target: {value: '8500000'}});
        fireEvent.change(boxes[1], {target: {value: 'Matrice 350 RTK'}});
        fireEvent.change(boxes[2], {target: {value: 'Đội bay sẵn sàng'}});
        fireEvent.click(screen.getByRole('button'));
        expect(onSubmitBid).toHaveBeenCalledWith(2, expect.objectContaining({proposedPriceVnd: 8500000, proposedUavModel: 'Matrice 350 RTK'}), expect.any(Function));
    });
});
