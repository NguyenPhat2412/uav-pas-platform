// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

// Translation keys are returned as-is (with params), so the test can assert which message is shown.
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'en',
        formatDate: (value: string) => value,
        t: (key: string, params?: Record<string, string | number>) => (params ? `${key}:${JSON.stringify(params)}` : key),
    }),
}));
const confirmMock = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@/providers/ConfirmContext', async importOriginal => ({
    ...(await importOriginal<typeof import('@/providers/ConfirmContext')>()),
    confirmDialog: confirmMock,
}));

import {ProviderOnboardingDocumentsStep} from '@/components/marketplace/provider/ProviderOnboardingDocumentsStep';
import type {ProviderDocument, ProviderProfile} from '@/types/marketplace.types';

const typeLabel = (code: string) => `opsMarketplace.onboarding.documents.types.${code}`;
const withLabel = (key: string, code: string) =>
    `opsMarketplace.onboarding.documents.${key}:${JSON.stringify({label: typeLabel(code)})}`;

function setup(profile: ProviderProfile | null, {addDocument = vi.fn().mockResolvedValue({})} = {}) {
    const props = {
        profile,
        providerType: 'COMPANY' as const,
        isDeleting: false,
        onUploadFile: vi.fn().mockResolvedValue({mediaId: 42}),
        onDiscardUpload: vi.fn(),
        onGetDocumentDownloadUrl: vi.fn().mockResolvedValue({mediaId: 42, url: 'https://r2.example.com/fresh.pdf'}),
        onAddDocument: addDocument,
        onDeleteDocument: vi.fn(),
        onBack: vi.fn(),
        onNext: vi.fn(),
    };
    render(<ProviderOnboardingDocumentsStep {...props}/>);
    return props;
}

describe('ProviderOnboardingDocumentsStep (per-type rows)', () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        confirmMock.mockClear();
    });

    it('hides upload actions and explains why when the profile has not been saved yet', () => {
        setup(null);
        expect(screen.getByText('opsMarketplace.onboarding.documents.uploadNeedsProfileHint')).toBeTruthy();
        expect(screen.queryByRole('button', {name: withLabel('uploadImageAria', 'IDENTITY_CARD')})).toBeNull();
    });

    it('renders 7 required company rows plus the collapsed optional section, without any link field', () => {
        setup({id: 1, documents: []} as unknown as ProviderProfile);
        expect(screen.getAllByText('opsMarketplace.onboarding.documents.typeStatus.MISSING')).toHaveLength(8);
        expect(screen.getAllByText('opsMarketplace.onboarding.documents.required')).toHaveLength(7);
        expect(screen.getByText('opsMarketplace.onboarding.documents.optionalSection')).toBeTruthy();
        expect(screen.queryByPlaceholderText('https://...')).toBeNull();
        expect(screen.getByText(/doneCount:\{"done":0,"total":7\}/)).toBeTruthy();
    });

    it('uploads a PDF and creates the document with the Vietnamese type label as title and no fileUrl', async () => {
        const props = setup({id: 1, documents: []} as unknown as ProviderProfile);
        fireEvent.change(screen.getByLabelText(withLabel('numberAria', 'BUSINESS_LICENSE')), {target: {value: '0109876543'}});
        const pdf = new File(['%PDF'], 'gpkd.pdf', {type: 'application/pdf'});
        fireEvent.change(screen.getByLabelText(withLabel('pdfInputAria', 'BUSINESS_LICENSE')), {target: {files: [pdf]}});

        await waitFor(() => expect(props.onAddDocument).toHaveBeenCalledTimes(1));
        expect(props.onUploadFile).toHaveBeenCalledWith(pdf);
        const payload = props.onAddDocument.mock.calls[0][0];
        expect(payload).toEqual({
            documentType: 'BUSINESS_LICENSE',
            title: 'Giấy đăng ký doanh nghiệp',
            documentNumber: '0109876543',
            mediaAssetId: 42,
        });
        expect(payload).not.toHaveProperty('fileUrl');
    });

    it('asks for the expiry date before an insurance upload and offers renewal once the approved one has ended', async () => {
        const props = setup({
            id: 1,
            documents: [{id: 7, documentType: 'INSURANCE_POLICY', title: 'BH', status: 'APPROVED', expiresOn: '2020-01-01', mediaAssetId: 3}],
        } as unknown as ProviderProfile);
        expect(screen.getByText('opsMarketplace.onboarding.documents.typeStatus.EXPIRED')).toBeTruthy();
        expect(screen.getByText('opsMarketplace.onboarding.documents.renew')).toBeTruthy();

        const upload = screen.getByRole('button', {name: withLabel('uploadPdfAria', 'INSURANCE_POLICY')}) as HTMLButtonElement;
        expect(upload.disabled).toBe(true);
        fireEvent.change(screen.getByLabelText(withLabel('expiryAria', 'INSURANCE_POLICY')), {target: {value: '2035-06-30'}});
        expect(upload.disabled).toBe(false);
        fireEvent.change(screen.getByLabelText(withLabel('pdfInputAria', 'INSURANCE_POLICY')), {
            target: {files: [new File(['%PDF'], 'bh.pdf', {type: 'application/pdf'})]},
        });
        await waitFor(() => expect(props.onAddDocument).toHaveBeenCalledWith(expect.objectContaining({documentType: 'INSURANCE_POLICY', expiresOn: '2035-06-30'})));
    });

    it('rejects a wrong file type for the picker and frees the upload when creation fails', async () => {
        const props = setup({id: 1, documents: []} as unknown as ProviderProfile, {
            addDocument: vi.fn().mockRejectedValue(new Error('DOCUMENT_FILE_REQUIRED')),
        });
        fireEvent.change(screen.getByLabelText(withLabel('imageInputAria', 'INSURANCE_POLICY')), {
            target: {files: [new File(['x'], 'a.pdf', {type: 'application/pdf'})]},
        });
        expect(screen.getByRole('alert').textContent).toBe('opsMarketplace.onboarding.documents.errors.imageType');
        expect(props.onUploadFile).not.toHaveBeenCalled();

        fireEvent.change(screen.getByLabelText(withLabel('imageInputAria', 'INSURANCE_POLICY')), {
            target: {files: [new File(['x'], 'bh.png', {type: 'image/png'})]},
        });
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('opsMarketplace.onboarding.documents.errors.uploadFailed'));
        await waitFor(() => expect(props.onDiscardUpload).toHaveBeenCalledWith(42));
    });

    it('shows rejected rows with the reviewer note and resubmit, views through a fresh link, and locks approved files', async () => {
        const open = vi.spyOn(window, 'open').mockImplementation(() => null);
        const props = setup({
            id: 1,
            documents: [
                {id: 5, documentType: 'IDENTITY_CARD', title: 'CCCD người đại diện', status: 'REJECTED', reviewerNote: 'Ảnh mờ', mediaAssetId: 9, downloadUrl: 'https://r2.example.com/c.jpg'},
                {id: 6, documentType: 'PILOT_CERTIFICATE', title: 'Chứng chỉ', status: 'APPROVED', mediaAssetId: 10},
            ] as ProviderDocument[],
        } as unknown as ProviderProfile);

        expect(screen.getByText('opsMarketplace.onboarding.documents.resubmit')).toBeTruthy();
        expect(screen.getByText(/rejectedReason:\{"note":"Ảnh mờ"\}/)).toBeTruthy();
        expect(screen.getByAltText('CCCD người đại diện')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /viewAria:\{"title":"CCCD người đại diện"\}/}));
        await waitFor(() => expect(open).toHaveBeenCalledWith('https://r2.example.com/fresh.pdf', '_blank', 'noopener,noreferrer'));
        expect(props.onGetDocumentDownloadUrl).toHaveBeenCalledWith(5);

        expect(screen.queryByRole('button', {name: /deleteAria:\{"title":"Chứng chỉ"\}/})).toBeNull();
        fireEvent.click(screen.getByRole('button', {name: /deleteAria:\{"title":"CCCD người đại diện"\}/}));
        await waitFor(() => expect(props.onDeleteDocument).toHaveBeenCalledWith(5));
        expect(confirmMock).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.next'}));
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.back'}));
        expect(props.onNext).toHaveBeenCalled();
        expect(props.onBack).toHaveBeenCalled();
    });
});
