// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {MediaAsset} from '@/types/resources';

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string, p?: Record<string, string | number>) => (p ? `${k}:${JSON.stringify(p)}` : k),
    }),
}));

const authState = {
    perms: new Set<string>(['MEDIA_UPLOAD', 'MEDIA_DOWNLOAD', 'MEDIA_DELETE']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({can: (c: string) => authState.perms.has(c)}),
}));

const mediaQuery = {
    data: [] as MediaAsset[],
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn().mockResolvedValue({}),
};

vi.mock('@/hooks/useCollection', () => ({
    useCollection: () => mediaQuery,
}));

const muts = {
    upload: {mutateAsync: vi.fn(), isPending: false, error: null as Error | null, reset: vi.fn()},
    confirm: {mutateAsync: vi.fn(), isPending: false, error: null as Error | null, reset: vi.fn()},
    remove: {mutateAsync: vi.fn(), isPending: false, error: null as Error | null, reset: vi.fn()},
    open: {mutateAsync: vi.fn(), isPending: false, error: null as Error | null, reset: vi.fn()},
};

vi.mock('@/hooks/useMedia', () => ({
    useMediaMutations: () => muts,
}));

import {MediaPanel} from '@/components/media/MediaPanel';

const assets: MediaAsset[] = [
    {id: 1, originalName: 'clip.mp4', contentType: 'video/mp4', size: 2048, type: 'VIDEO', confirmed: true, uploadedBy: 'pilot', visibility: 'PUBLIC'} as MediaAsset,
    {id: 2, originalName: 'doc.pdf', contentType: 'application/pdf', size: 1024, type: 'DOCUMENT', confirmed: true, uploadedBy: '', visibility: undefined as unknown as 'PRIVATE'} as MediaAsset,
    {id: 3, originalName: 'pending.jpg', contentType: 'image/jpeg', size: 512, type: 'IMAGE', confirmed: false, uploadedBy: 'ops', visibility: 'PRIVATE'} as MediaAsset,
];

describe('MediaPanel branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) { this.open = true; });
        HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) { this.open = false; });
        authState.perms = new Set(['MEDIA_UPLOAD', 'MEDIA_DOWNLOAD', 'MEDIA_DELETE']);
        mediaQuery.data = assets;
        muts.upload = {mutateAsync: vi.fn(), isPending: false, error: null, reset: vi.fn()};
        muts.confirm = {mutateAsync: vi.fn().mockResolvedValue({}), isPending: false, error: null, reset: vi.fn()};
        muts.remove = {mutateAsync: vi.fn().mockResolvedValue({}), isPending: false, error: null, reset: vi.fn()};
        muts.open = {mutateAsync: vi.fn().mockResolvedValue({url: 'https://cdn/file'}), isPending: false, error: null, reset: vi.fn()};
    });

    afterEach(() => cleanup());

    it('covers upload failure & incompleteUploadId cleanup on confirm/delete, link resource inputs, reupload, delete attached error, and video/pdf/image preview close', async () => {
        render(<MediaPanel />);

        // Open upload modal -> link resource select -> shows resourceId input & visibility select
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.media.uploadAction'}));
        fireEvent.change(screen.getByDisplayValue('opsAssets.media.ownFile'), {target: {value: 'MISSION'}});
        fireEvent.change(screen.getByLabelText(/opsAssets\.media\.resourceId/), {target: {value: '42'}});
        fireEvent.change(screen.getByDisplayValue('opsAssets.media.visibility.PRIVATE'), {target: {value: 'PUBLIC'}});

        // Upload failing mid-way after setting incompleteUploadId=3
        muts.upload.mutateAsync.mockImplementationOnce(async ({onStep}: {onStep: (s: string, a?: {id: number}) => void}) => {
            onStep('registering');
            onStep('uploading', {id: 3});
            throw new Error('Upload failed');
        });
        const fileInput = screen.getByLabelText(/opsAssets\.media\.uploadFile/) as HTMLInputElement;
        fireEvent.change(fileInput, {target: {files: [new File(['x'], 'test.jpg', {type: 'image/jpeg'})]}});
        fireEvent.submit(fileInput.closest('form')!);
        await waitFor(() => expect(screen.getByRole('status').textContent).toBe('opsAssets.media.stage.failed'));

        // Close upload modal before interacting with table rows
        fireEvent.click(screen.getByLabelText('opsShared.state.close'));

        // Delete the incomplete asset (id=3) -> clears incompleteUploadId & sets deletedIncomplete stage
        const deleteBtns = screen.getAllByText('opsAssets.media.delete');
        fireEvent.click(deleteBtns[2]);
        fireEvent.click(screen.getByText('opsAssets.media.confirmDelete'));
        await waitFor(() => expect(screen.getByRole('status').textContent).toBe('opsAssets.media.stage.deletedIncomplete'));

        // Re-upload on unconfirmed asset 3 -> triggers onStep confirming & confirmAsset matching incompleteUploadId
        muts.upload.mutateAsync.mockImplementationOnce(async ({onStep}: {onStep: (s: string, a?: {id: number}) => void}) => {
            onStep('uploading', {id: 3});
            throw new Error('fail again');
        });
        const reuploadInput = screen.getByLabelText(/opsAssets\.media\.reuploadLabel/) as HTMLInputElement;
        fireEvent.change(reuploadInput, {target: {files: [new File(['y'], 'pending.jpg', {type: 'image/jpeg'})]}});
        await waitFor(() => expect(muts.upload.mutateAsync).toHaveBeenCalledTimes(2));

        fireEvent.click(screen.getByText('opsAssets.media.confirm'));
        await waitFor(() => expect(screen.getByRole('status').textContent).toBe('opsAssets.media.stage.confirmed'));

        // Preview video (asset 1), then close preview, then preview pdf (asset 2)
        const viewBtns = screen.getAllByText('opsAssets.media.viewDownload');
        fireEvent.click(viewBtns[0]);
        await waitFor(() => expect(document.querySelector('video')).toBeTruthy());
        fireEvent.click(screen.getByText('opsShared.state.closeDetail'));

        fireEvent.click(viewBtns[1]);
        await waitFor(() => expect(screen.getByText('opsAssets.media.useDownload')).toBeTruthy());

        // Delete while previewing asset 2 -> clears preview, also test 'Media is attached to a mission' error
        muts.remove.error = new Error('Media is attached to a mission');
        fireEvent.click(screen.getAllByText('opsAssets.media.delete')[1]);
        expect(screen.getByText('opsAssets.media.attachedToMission')).toBeTruthy();
        fireEvent.click(screen.getByText('opsAssets.media.confirmDelete'));
        await waitFor(() => expect(muts.remove.mutateAsync).toHaveBeenCalledWith(2));
    });
});
