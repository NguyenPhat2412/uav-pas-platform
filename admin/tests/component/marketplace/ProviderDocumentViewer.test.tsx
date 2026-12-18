// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ProviderDocumentThumbnail, ProviderDocumentViewer} from '@/components/marketplace/ProviderDocumentViewer';
import type {AdminProviderDocument} from '@/types/marketplace.types';

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 1}, permissionsReady: true, can: () => true}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.values(params).join(',')}` : key,
    }),
}));
vi.mock('@/components/training/player/training-pdf-helpers', () => ({
    MAX_CANVAS_PIXELS: 16_000_000,
    loadPdfjs: async () => ({
        getDocument: () => ({
            destroy: async () => undefined,
            promise: Promise.resolve({
                numPages: 1,
                getPage: async () => ({
                    getViewport: ({scale = 1}: { scale?: number }) => ({width: 600 * scale, height: 800 * scale}),
                    render: () => ({promise: Promise.resolve(), cancel: () => undefined}),
                }),
            }),
        }),
    }),
}));

const V = 'adminCommerce.marketplace.providers.viewer.';
const DOCS = [
    {id: 11, documentType: 'IDENTITY_CARD', title: 'CCCD', status: 'PENDING', mediaAssetId: 5, contentType: 'image/png', originalFileName: 'cccd.png'},
    {id: 12, documentType: 'INSURANCE_POLICY', title: 'Bảo hiểm', status: 'PENDING', mediaAssetId: 6, contentType: 'application/pdf', originalFileName: 'bao-hiem.pdf'},
    {id: 13, documentType: 'PILOT_CERTIFICATE', title: 'Chứng chỉ', status: 'PENDING', fileUrl: 'https://legacy.example/cert.pdf'},
    {id: 14, documentType: 'UAV_REGISTRATION', title: 'Đăng ký', status: 'PENDING', fileUrl: 'http://insecure.example/reg.pdf'},
] as AdminProviderDocument[];

const FILES: Record<string, Response | (() => Response)> = {};
let created = 0;
const createObjectURL = vi.fn(() => `blob:doc-${++created}`);
const revokeObjectURL = vi.fn();

function serve(docId: number, body: string, contentType: string) {
    FILES[docId] = () => new Response(body, {status: 200, headers: {'content-type': contentType}});
}

function notStored(docId: number) {
    FILES[docId] = () => new Response(JSON.stringify({code: 'DOCUMENT_FILE_NOT_STORED', message: 'not stored'}), {
        status: 404,
        headers: {'content-type': 'application/json'},
    });
}

describe('ProviderDocumentViewer', () => {
    beforeEach(() => {
        HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
            this.setAttribute('open', '');
        };
        HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
            this.removeAttribute('open');
        };
        created = 0;
        createObjectURL.mockClear();
        revokeObjectURL.mockClear();
        vi.stubGlobal('URL', Object.assign(URL, {createObjectURL, revokeObjectURL}));
        serve(11, 'PNGDATA', 'image/png');
        serve(12, '%PDF-1.7', 'application/pdf');
        notStored(13);
        notStored(14);
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const match = /\/providers\/7\/documents\/(\d+)\/file$/.exec(new URL(String(input)).pathname);
            const file = match && FILES[match[1]];
            if (!file) return new Response('{}', {status: 500, headers: {'content-type': 'application/json'}});
            return typeof file === 'function' ? file() : file;
        }));
    });
    afterEach(cleanup);

    const renderViewer = (index: number, onIndexChange = vi.fn(), onClose = vi.fn()) =>
        render(<ProviderDocumentViewer providerId={7} documents={DOCS} index={index} onIndexChange={onIndexChange} onClose={onClose}/>);

    it('renders an image from the blob with zoom and rotate, and navigates between documents', async () => {
        const onIndexChange = vi.fn();
        renderViewer(0, onIndexChange);
        expect(screen.getByRole('status')).toBeTruthy();
        const img = await screen.findByRole('img', {name: 'CCCD'}) as HTMLImageElement;
        expect(img.getAttribute('src')).toBe('blob:doc-1');
        expect(document.querySelector('iframe')).toBeNull();
        expect(vi.mocked(fetch).mock.calls[0][0]).toBe('http://localhost:8080/api/v1/admin/marketplace/providers/7/documents/11/file');

        expect(img.className).toContain('max-w-full');
        fireEvent.click(img);
        expect(img.className).toContain('max-w-none');
        fireEvent.click(screen.getByRole('button', {name: `${V}rotate`}));
        expect(img.style.transform).toBe('rotate(90deg)');

        expect((screen.getByRole('button', {name: `${V}prev`}) as HTMLButtonElement).disabled).toBe(true);
        fireEvent.click(screen.getByRole('button', {name: `${V}next`}));
        expect(onIndexChange).toHaveBeenCalledWith(1);
    });

    it('renders a PDF onto canvas via pdf.js (no blocked iframe), downloads with the original file name, and revokes the blob URL on close', async () => {
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
        const {unmount} = renderViewer(1);
        await waitFor(() => expect(document.querySelector('canvas')).toBeTruthy());
        expect(document.querySelector('iframe')).toBeNull();
        expect(screen.queryByRole('img')).toBeNull();
        expect(screen.getByRole('button', {name: `${V}rotate`})).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: `${V}download`}));
        const anchor = click.mock.contexts[0] as HTMLAnchorElement;
        expect(anchor.download).toBe('bao-hiem.pdf');
        expect(anchor.href).toBe('blob:doc-1');

        expect(revokeObjectURL).not.toHaveBeenCalled();
        unmount();
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:doc-1');
    });

    it('revokes the previous blob URL when moving to another document', async () => {
        const {rerender} = renderViewer(0);
        await screen.findByRole('img', {name: 'CCCD'});
        rerender(<ProviderDocumentViewer providerId={7} documents={DOCS} index={1} onIndexChange={vi.fn()} onClose={vi.fn()}/>);
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:doc-1');
        await waitFor(() => expect(document.querySelector('canvas')).toBeTruthy());
    });

    it('falls back to the https original link when the file is not stored (404)', async () => {
        renderViewer(2);
        const link = await screen.findByRole('link', {name: new RegExp(`${V}openOriginal`)});
        expect(link.getAttribute('href')).toBe('https://legacy.example/cert.pdf');
        expect(link.getAttribute('rel')).toContain('noopener');
        expect(screen.getByText(`${V}notStored`)).toBeTruthy();
        expect(createObjectURL).not.toHaveBeenCalled();
    });

    it('never links a non-https original and offers retry on other errors', async () => {
        const {unmount} = renderViewer(3);
        await screen.findByText(`${V}noOriginal`);
        expect(screen.queryByRole('link')).toBeNull();
        unmount();

        FILES[11] = () => new Response('{}', {status: 500, headers: {'content-type': 'application/json'}});
        renderViewer(0);
        const retry = await screen.findByRole('button', {name: `${V}retry`});
        serve(11, 'PNGDATA', 'image/png');
        fireEvent.click(retry);
        expect(await screen.findByRole('img', {name: 'CCCD'})).toBeTruthy();
    });

    it('closes on Escape and never renders an SVG/HTML blob inline', async () => {
        const onClose = vi.fn();
        serve(11, '<svg/>', 'image/svg+xml');
        renderViewer(0, vi.fn(), onClose);
        expect(await screen.findByText(`${V}unsupported`)).toBeTruthy();
        expect(screen.queryByRole('img')).toBeNull();
        expect(screen.queryByRole('button', {name: `${V}openTab`})).toBeNull();
        fireEvent(document.querySelector('dialog')!, new Event('cancel', {cancelable: true}));
        expect(onClose).toHaveBeenCalled();
    });

    it('thumbnail loads the image blob and opens the viewer on click', async () => {
        const onOpen = vi.fn();
        render(<ProviderDocumentThumbnail providerId={7} doc={DOCS[0]} onOpen={onOpen}/>);
        await waitFor(() => expect(document.querySelector('img')?.getAttribute('src')).toBe('blob:doc-1'));
        fireEvent.click(screen.getByRole('button', {name: `${V}openThumb:CCCD`}));
        expect(onOpen).toHaveBeenCalled();
    });
});
