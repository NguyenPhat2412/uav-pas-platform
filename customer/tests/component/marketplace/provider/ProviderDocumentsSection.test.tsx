// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ProviderDocumentsSection} from '@/components/marketplace/provider/ProviderDocumentsSection';
import type {ProviderDocument, ProviderProfile} from '@/types/marketplace.types';

const photo = () => new File([new Uint8Array(1024)], 'bang-lai.jpg', {type: 'image/jpeg'});

function setup({
    documents = [] as ProviderDocument[],
    addDocument = vi.fn().mockResolvedValue({}),
    discardUpload = vi.fn().mockResolvedValue(undefined),
} = {}) {
    const props = {
        profile: {id: 1, documents} as unknown as ProviderProfile,
        providerType: 'INDIVIDUAL' as const,
        isAdding: false,
        onUploadFile: vi.fn().mockResolvedValue({mediaId: 42}),
        onDiscardUpload: discardUpload,
        onGetDocumentDownloadUrl: vi.fn().mockResolvedValue({mediaId: 42, url: 'https://r2.example.com/fresh'}),
        onAddDocument: addDocument,
        onDeleteDocument: vi.fn(),
        onError: vi.fn(),
    };
    const view = render(<ProviderDocumentsSection {...props}/>);
    const fileInput = view.container.querySelector('input[type="file"]') as HTMLInputElement;
    return {props, fileInput, unmount: view.unmount};
}

async function uploadPhoto(fileInput: HTMLInputElement) {
    fireEvent.change(fileInput, {target: {files: [photo()]}});
    await screen.findByText('bang-lai.jpg');
}

describe('ProviderDocumentsSection (KYC documents)', () => {
    beforeEach(() => {
        URL.createObjectURL = vi.fn(() => 'blob:preview');
        URL.revokeObjectURL = vi.fn();
    });
    afterEach(cleanup);

    it('attaches the uploaded media id when the document is added', async () => {
        const {props, fileInput} = setup();
        await uploadPhoto(fileInput);

        fireEvent.click(screen.getByRole('button', {name: /Thêm hồ sơ/}));

        await waitFor(() => expect(props.onAddDocument).toHaveBeenCalledTimes(1));
        expect(props.onAddDocument.mock.calls[0][0]).toMatchObject({title: 'bang-lai', mediaAssetId: 42});
    });

    it('keeps the uploaded file and its media id when saving fails, so a retry sends the same file', async () => {
        const addDocument = vi.fn().mockRejectedValueOnce(new Error('500')).mockResolvedValueOnce({});
        const {props, fileInput} = setup({addDocument});
        await uploadPhoto(fileInput);

        fireEvent.click(screen.getByRole('button', {name: /Thêm hồ sơ/}));
        await waitFor(() => expect(props.onError).toHaveBeenLastCalledWith(expect.stringMatching(/.+/)));
        expect(screen.getByText('bang-lai.jpg')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /Thêm hồ sơ/}));
        await waitFor(() => expect(addDocument).toHaveBeenCalledTimes(2));
        expect(addDocument.mock.calls[1][0]).toMatchObject({mediaAssetId: 42});
    });

    it('refuses unsupported file types without uploading', () => {
        const {props, fileInput} = setup();

        fireEvent.change(fileInput, {target: {files: [new File(['x'], 'virus.exe', {type: 'application/x-msdownload'})]}});

        expect(props.onUploadFile).not.toHaveBeenCalled();
        expect(props.onError).toHaveBeenCalledWith(expect.stringContaining('JPG/PNG/WebP'));
    });

    it('opens a stored document through a freshly signed link, not the cached one', async () => {
        const open = vi.spyOn(window, 'open').mockImplementation(() => null);
        const {props} = setup({
            documents: [{
                id: 7, documentType: 'PILOT_CERTIFICATE', title: 'Giấy phép bay', mediaAssetId: 42,
                downloadUrl: 'https://r2.example.com/expired.pdf', status: 'PENDING',
            } as ProviderDocument],
        });

        fireEvent.click(screen.getByRole('button', {name: /Giấy phép bay/}));

        await waitFor(() => expect(open).toHaveBeenCalledWith('https://r2.example.com/fresh', '_blank', 'noopener,noreferrer'));
        expect(props.onGetDocumentDownloadUrl).toHaveBeenCalledWith(7);
    });

    it('discards unattached uploaded media and revokes blob URL when cleared or unmounted, but not after save', async () => {
        const {props, fileInput, unmount} = setup();
        await uploadPhoto(fileInput);

        fireEvent.click(screen.getByRole('button', {name: /Gỡ tệp đã chọn/}));
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
        expect(props.onDiscardUpload).toHaveBeenCalledWith(42);

        await uploadPhoto(fileInput);
        unmount();
        expect(props.onDiscardUpload).toHaveBeenCalledTimes(2);
    });

    it('does not discard media after the document has been saved successfully', async () => {
        const {props, fileInput, unmount} = setup();
        await uploadPhoto(fileInput);

        fireEvent.click(screen.getByRole('button', {name: /Thêm hồ sơ/}));
        await waitFor(() => expect(props.onAddDocument).toHaveBeenCalledTimes(1));

        unmount();
        expect(props.onDiscardUpload).not.toHaveBeenCalled();
    });
});
