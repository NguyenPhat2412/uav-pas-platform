// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

const confirmMock = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@/providers/ConfirmContext', async importOriginal => ({
    ...(await importOriginal<typeof import('@/providers/ConfirmContext')>()),
    confirmDialog: confirmMock,
}));

import {ProviderDocumentsSection} from '@/components/marketplace/provider/ProviderDocumentsSection';
import type {ProviderDocument, ProviderProfile} from '@/types/marketplace.types';

const CCCD = 'CCCD / Hộ chiếu người đại diện pháp luật';
const PILOT = 'Chứng chỉ điều khiển UAV / Năng định tổ lái';

function setup({
    documents = [] as ProviderDocument[],
    profile = {id: 1} as Partial<ProviderProfile> | null,
    addDocument = vi.fn().mockResolvedValue({}),
} = {}) {
    const props = {
        profile: profile ? ({...profile, documents} as unknown as ProviderProfile) : null,
        providerType: 'INDIVIDUAL' as const,
        onUploadFile: vi.fn().mockResolvedValue({mediaId: 42}),
        onDiscardUpload: vi.fn().mockResolvedValue(undefined),
        onGetDocumentDownloadUrl: vi.fn().mockResolvedValue({mediaId: 42, url: 'https://r2.example.com/fresh'}),
        onAddDocument: addDocument,
        onDeleteDocument: vi.fn(),
        onError: vi.fn(),
    };
    render(<ProviderDocumentsSection {...props}/>);
    return props;
}

const doc = (overrides: Partial<ProviderDocument>): ProviderDocument => ({
    id: 7,
    documentType: 'IDENTITY_CARD',
    title: CCCD,
    mediaAssetId: 42,
    status: 'PENDING',
    ...overrides,
} as ProviderDocument);

describe('ProviderDocumentsSection (per-type KYC rows)', () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        confirmMock.mockClear();
    });

    it('lists every required type for an individual with "Chưa nộp" and no external link field', () => {
        setup();
        expect(screen.getAllByText('Chưa nộp')).toHaveLength(5 + 3); // 5 required + 3 optional rows
        expect(screen.getByText('Giấy tờ khác (không bắt buộc)')).toBeTruthy();
        expect(screen.queryByPlaceholderText('https://...')).toBeNull();
        expect(screen.queryByLabelText(/Liên kết/)).toBeNull();
        expect(screen.getByText('Đã nộp 0/5')).toBeTruthy();
    });

    it('uploads a photo for a type and creates the document with the type label as title', async () => {
        const props = setup();
        fireEvent.change(screen.getByLabelText(`Số hiệu ${CCCD}`), {target: {value: ' 001099000123 '}});
        const photo = new File([new Uint8Array(1024)], 'cccd.jpg', {type: 'image/jpeg'});
        fireEvent.change(screen.getByLabelText(`Ảnh ${CCCD}`), {target: {files: [photo]}});

        await waitFor(() => expect(props.onAddDocument).toHaveBeenCalledTimes(1));
        expect(props.onUploadFile).toHaveBeenCalledWith(photo);
        const payload = props.onAddDocument.mock.calls[0][0];
        expect(payload).toEqual({
            documentType: 'IDENTITY_CARD',
            title: CCCD,
            documentNumber: '001099000123',
            mediaAssetId: 42,
        });
        expect(payload).not.toHaveProperty('fileUrl');
    });

    it('accepts only PDF on the PDF picker and only images on the photo picker, with Vietnamese errors', () => {
        const props = setup();
        fireEvent.change(screen.getByLabelText(`Tệp PDF ${PILOT}`), {
            target: {files: [new File(['x'], 'a.png', {type: 'image/png'})]},
        });
        expect(screen.getByRole('alert').textContent).toContain('Tệp phải là PDF');

        const big = new File(['x'], 'big.jpg', {type: 'image/jpeg'});
        Object.defineProperty(big, 'size', {value: 30_000_000});
        fireEvent.change(screen.getByLabelText(`Ảnh ${PILOT}`), {target: {files: [big]}});
        expect(screen.getByRole('alert').textContent).toContain('vượt quá 25 MB');
        expect(props.onUploadFile).not.toHaveBeenCalled();

        expect(screen.getByLabelText(`Ảnh ${PILOT}`).getAttribute('accept')).toBe('image/jpeg,image/png,image/webp');
        expect(screen.getByLabelText(`Tệp PDF ${PILOT}`).getAttribute('accept')).toBe('application/pdf');
    });

    it('discards the stored file and shows the error when the document cannot be created', async () => {
        const props = setup({addDocument: vi.fn().mockRejectedValue(new Error('Thiếu tệp'))});
        fireEvent.change(screen.getByLabelText(`Tệp PDF ${PILOT}`), {
            target: {files: [new File(['%PDF'], 'cert.pdf', {type: 'application/pdf'})]},
        });
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Thiếu tệp'));
        await waitFor(() => expect(props.onDiscardUpload).toHaveBeenCalledWith(42));
    });

    it('shows rejected status with reviewer note and "Nộp lại", opens files through a fresh link, and confirms deletes', async () => {
        const open = vi.spyOn(window, 'open').mockImplementation(() => null);
        const props = setup({
            documents: [
                doc({id: 7, status: 'REJECTED', reviewerNote: 'Ảnh mờ', downloadUrl: 'https://r2.example.com/old.jpg'}),
                doc({id: 8, documentType: 'PILOT_CERTIFICATE', title: PILOT, status: 'APPROVED'}),
            ],
        });

        expect(screen.getAllByText('Bị từ chối').length).toBeGreaterThan(0);
        expect(screen.getByText('Lý do từ chối: Ảnh mờ')).toBeTruthy();
        expect(screen.getByText('Nộp lại:')).toBeTruthy();
        expect(screen.getByAltText(CCCD)).toBeTruthy();
        expect(screen.getByText('Đã nộp 1/5')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: `Xem ${CCCD}`}));
        await waitFor(() => expect(open).toHaveBeenCalledWith('https://r2.example.com/fresh', '_blank', 'noopener,noreferrer'));
        expect(props.onGetDocumentDownloadUrl).toHaveBeenCalledWith(7);

        // APPROVED files are locked server-side: no delete button, no upload buttons.
        expect(screen.queryByRole('button', {name: `Xoá ${PILOT}`})).toBeNull();
        expect(screen.queryByRole('button', {name: `Tải ảnh – ${PILOT}`})).toBeNull();

        fireEvent.click(screen.getByRole('button', {name: `Xoá ${CCCD}`}));
        await waitFor(() => expect(props.onDeleteDocument).toHaveBeenCalledWith(7));
        expect(confirmMock).toHaveBeenCalledTimes(1);
    });

    it('disables uploads until the partner profile is saved', () => {
        const props = setup({profile: null});
        expect(screen.getByText(/Hãy lưu thông tin đối tác ở Bước 1/)).toBeTruthy();
        expect(screen.queryByRole('button', {name: `Tải ảnh – ${CCCD}`})).toBeNull();
        expect(props.onUploadFile).not.toHaveBeenCalled();
    });
});
