'use client';

import {useEffect, useId, useRef, useState} from 'react';
import {
    AlertCircle,
    ChevronLeft,
    ChevronRight,
    Download,
    ExternalLink,
    FileQuestion,
    ImageIcon,
    ImageOff,
    RotateCw,
    X,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import {Button, Spinner} from '@/components/ui';
import {ProviderDocumentPdfCanvas} from '@/components/marketplace/ProviderDocumentPdfCanvas';
import {sanitizeMarketplaceText, toUserFacingAdminError} from '@/forms/admin-marketplace-form';
import {providerDocumentKind} from '@/forms/provider-verification-checklist';
import {useProviderDocumentFile} from '@/hooks/useAdminMarketplace';
import {ApiError} from '@/lib/api';
import {useI18n} from '@/providers/I18nContext';
import type {AdminProviderDocument} from '@/types/marketplace.types';


function isNotStored(error: unknown) {
    return error instanceof ApiError && (error.code === 'DOCUMENT_FILE_NOT_STORED' || error.status === 404);
}

function safeExternalUrl(url?: string | null) {
    return url && /^https:\/\//i.test(url) ? url : null;
}

/** Full-screen viewer for a provider's KYC files, fetched through the admin API as blobs (no signed URLs). */
export function ProviderDocumentViewer({
    providerId,
    documents,
    index,
    onIndexChange,
    onClose,
}: {
    providerId: number;
    documents: AdminProviderDocument[];
    index: number;
    onIndexChange: (index: number) => void;
    onClose: () => void;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    const labelId = useId();
    const doc = documents[index];

    useEffect(() => {
        const dialog = ref.current;
        if (dialog && !dialog.open) dialog.showModal();
        return () => dialog?.close();
    }, []);

    if (!doc) return null;
    const hasPrev = index > 0;
    const hasNext = index < documents.length - 1;

    return (
        <dialog
            ref={ref}
            aria-labelledby={labelId}
            onCancel={event => {
                event.preventDefault();
                onClose();
            }}
            onKeyDown={event => {
                if (event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement) return;
                if (event.key === 'ArrowLeft' && hasPrev) onIndexChange(index - 1);
                if (event.key === 'ArrowRight' && hasNext) onIndexChange(index + 1);
            }}
            className="fixed inset-0 m-auto h-[calc(100dvh-2rem)] max-h-none w-[calc(100vw-2rem)] max-w-6xl rounded-panel border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-slate-900/60 backdrop:backdrop-blur-xs"
        >
            <ViewerContent
                key={doc.id}
                providerId={providerId}
                doc={doc}
                labelId={labelId}
                position={{index, total: documents.length, hasPrev, hasNext}}
                onIndexChange={onIndexChange}
                onClose={onClose}
            />
        </dialog>
    );
}

function ViewerContent({
    providerId,
    doc,
    labelId,
    position,
    onIndexChange,
    onClose,
}: {
    providerId: number;
    doc: AdminProviderDocument;
    labelId: string;
    position: { index: number; total: number; hasPrev: boolean; hasNext: boolean };
    onIndexChange: (index: number) => void;
    onClose: () => void;
}) {
    const {t} = useI18n();
    const file = useProviderDocumentFile(providerId, doc.id);
    const [fit, setFit] = useState(true);
    const [pdfZoom, setPdfZoom] = useState(1);
    const [rotation, setRotation] = useState(0);
    const kind = file.status === 'ready'
        ? providerDocumentKind(file.blob.type || doc.contentType, doc.originalFileName)
        : providerDocumentKind(doc.contentType, doc.originalFileName ?? doc.fileUrl);
    const fileName = doc.originalFileName || doc.title || `document-${doc.id}`;
    const originalUrl = safeExternalUrl(doc.fileUrl);

    const openInNewTab = () => {
        if (file.status !== 'ready') return;
        if (kind === 'pdf' && file.blob.type !== 'application/pdf') {
            const pdfBlob = new Blob([file.blob], {type: 'application/pdf'});
            const url = URL.createObjectURL(pdfBlob);
            window.open(url, '_blank', 'noopener');
            window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
            return;
        }
        window.open(file.url, '_blank', 'noopener');
    };

    const download = () => {
        if (file.status !== 'ready') return;
        const anchor = document.createElement('a');
        anchor.href = file.url;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
    };

    const iconButton = 'inline-flex h-8 w-8 items-center justify-center rounded-control text-slate-600 hover:bg-slate-900/[0.06] hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer';

    return (
        <div className="flex h-full flex-col">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                    <button
                        type="button"
                        aria-label={t('adminCommerce.marketplace.providers.viewer.prev')}
                        disabled={!position.hasPrev}
                        onClick={() => onIndexChange(position.index - 1)}
                        className={iconButton}
                    >
                        <ChevronLeft size={16} aria-hidden="true"/>
                    </button>
                    <span className="text-xs font-semibold text-muted tabular-nums whitespace-nowrap">
                        {t('adminCommerce.marketplace.providers.viewer.counter', {index: position.index + 1, total: position.total})}
                    </span>
                    <button
                        type="button"
                        aria-label={t('adminCommerce.marketplace.providers.viewer.next')}
                        disabled={!position.hasNext}
                        onClick={() => onIndexChange(position.index + 1)}
                        className={iconButton}
                    >
                        <ChevronRight size={16} aria-hidden="true"/>
                    </button>
                    <div className="min-w-0">
                        <h2 id={labelId} className="m-0 truncate text-sm font-bold text-foreground">
                            {sanitizeMarketplaceText(doc.title)}
                        </h2>
                        <p className="m-0 truncate text-[0.6875rem] text-muted">{fileName}</p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                    {(kind === 'image' || kind === 'pdf') && file.status === 'ready' && (
                        <>
                            {kind === 'image' ? (
                                <button
                                    type="button"
                                    aria-label={t(fit ? 'adminCommerce.marketplace.providers.viewer.zoomActual' : 'adminCommerce.marketplace.providers.viewer.zoomFit')}
                                    onClick={() => setFit(v => !v)}
                                    className={iconButton}
                                >
                                    {fit ? <ZoomIn size={16} aria-hidden="true"/> : <ZoomOut size={16} aria-hidden="true"/>}
                                </button>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        aria-label={t('adminCommerce.marketplace.providers.viewer.zoomFit')}
                                        disabled={pdfZoom <= 0.6}
                                        onClick={() => setPdfZoom(z => Math.max(0.6, Math.round((z - 0.2) * 10) / 10))}
                                        className={iconButton}
                                    >
                                        <ZoomOut size={16} aria-hidden="true"/>
                                    </button>
                                    <button
                                        type="button"
                                        aria-label={t('adminCommerce.marketplace.providers.viewer.zoomActual')}
                                        disabled={pdfZoom >= 2}
                                        onClick={() => setPdfZoom(z => Math.min(2, Math.round((z + 0.2) * 10) / 10))}
                                        className={iconButton}
                                    >
                                        <ZoomIn size={16} aria-hidden="true"/>
                                    </button>
                                </>
                            )}
                            <button
                                type="button"
                                aria-label={t('adminCommerce.marketplace.providers.viewer.rotate')}
                                onClick={() => setRotation(r => (r + 90) % 360)}
                                className={iconButton}
                            >
                                <RotateCw size={16} aria-hidden="true"/>
                            </button>
                        </>
                    )}
                    {file.status === 'ready' && kind !== 'other' && (
                        <button
                            type="button"
                            aria-label={t('adminCommerce.marketplace.providers.viewer.openTab')}
                            title={t('adminCommerce.marketplace.providers.viewer.openTab')}
                            onClick={openInNewTab}
                            className={iconButton}
                        >
                            <ExternalLink size={15} aria-hidden="true"/>
                        </button>
                    )}
                    {file.status === 'ready' && (
                        <Button
                            type="button"
                            size="sm"
                            aria-label={t('adminCommerce.marketplace.providers.viewer.download')}
                            title={t('adminCommerce.marketplace.providers.viewer.download')}
                            onClick={download}
                            className="h-8 w-8 shrink-0 px-0"
                        >
                            <Download size={15} aria-hidden="true"/>
                        </Button>
                    )}
                    <button type="button" aria-label={t('adminCommerce.marketplace.providers.viewer.close')} onClick={onClose} className={iconButton}>
                        <X size={18} aria-hidden="true"/>
                    </button>
                </div>
            </header>

            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-100">
                {file.status === 'error' ? (
                    <div role="alert" className="max-w-md space-y-3 p-6 text-center">
                        <AlertCircle size={28} className="mx-auto text-danger" aria-hidden="true"/>
                        {isNotStored(file.error) ? (
                            <>
                                <p className="m-0 text-sm text-on-surface">{t('adminCommerce.marketplace.providers.viewer.notStored')}</p>
                                {originalUrl ? (
                                    <a
                                        href={originalUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 rounded-control border border-outline px-3 py-1.5 text-sm font-semibold text-on-surface hover:bg-surface-container-low"
                                    >
                                        <ExternalLink size={14} aria-hidden="true"/>
                                        {t('adminCommerce.marketplace.providers.viewer.openOriginal')}
                                    </a>
                                ) : (
                                    <p className="m-0 text-xs text-muted">{t('adminCommerce.marketplace.providers.viewer.noOriginal')}</p>
                                )}
                            </>
                        ) : (
                            <>
                                <p className="m-0 text-sm text-on-surface">
                                    {toUserFacingAdminError(
                                        file.error,
                                        t('adminCommerce.marketplace.providers.viewer.loadError'),
                                    )}
                                </p>
                                <Button type="button" size="sm" variant="outline" onClick={file.retry}>
                                    {t('adminCommerce.marketplace.providers.viewer.retry')}
                                </Button>
                            </>
                        )}
                    </div>
                ) : file.status !== 'ready' ? (
                    <Spinner size="lg" label={t('adminCommerce.marketplace.providers.viewer.loading')} className="text-muted"/>
                ) : kind === 'image' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={file.url}
                        alt={sanitizeMarketplaceText(doc.title)}
                        onClick={() => setFit(v => !v)}
                        style={{transform: rotation ? `rotate(${rotation}deg)` : undefined}}
                        className={`transition-transform ${
                            fit ? 'max-h-full max-w-full cursor-zoom-in object-contain' : 'max-w-none cursor-zoom-out'
                        }`}
                    />
                ) : kind === 'pdf' ? (
                    <ProviderDocumentPdfCanvas
                        blob={file.blob}
                        title={sanitizeMarketplaceText(doc.title)}
                        zoom={pdfZoom}
                        rotation={rotation}
                        onDownload={download}
                        loadingLabel={t('adminCommerce.marketplace.providers.viewer.loading')}
                        downloadLabel={t('adminCommerce.marketplace.providers.viewer.download')}
                        errorLabel={t('adminCommerce.marketplace.providers.viewer.loadError')}
                    />
                ) : (
                    <div className="space-y-2 p-6 text-center">
                        <FileQuestion size={28} className="mx-auto text-muted" aria-hidden="true"/>
                        <p className="m-0 text-sm text-on-surface">{t('adminCommerce.marketplace.providers.viewer.unsupported')}</p>
                    </div>
                )}
            </div>
        </div>
    );
}

/** Small lazy preview: fetched only once scrolled into view, at most a few at a time (see useProviderDocumentFile). */
export function ProviderDocumentThumbnail({
    providerId,
    doc,
    onOpen,
}: {
    providerId: number;
    doc: AdminProviderDocument;
    onOpen: () => void;
}) {
    const {t} = useI18n();
    const ref = useRef<HTMLButtonElement>(null);
    const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');
    useEffect(() => {
        const node = ref.current;
        if (visible || !node) return;
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                setVisible(true);
                observer.disconnect();
            }
        }, {rootMargin: '200px'});
        observer.observe(node);
        return () => observer.disconnect();
    }, [visible]);
    const file = useProviderDocumentFile(providerId, doc.id, {enabled: visible, throttled: true});

    return (
        <button
            ref={ref}
            type="button"
            onClick={onOpen}
            aria-label={t('adminCommerce.marketplace.providers.viewer.openThumb', {name: sanitizeMarketplaceText(doc.title)})}
            className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-control border border-border bg-slate-50 text-slate-400 transition-colors hover:border-primary cursor-pointer"
        >
            {file.status === 'ready' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={file.url} alt="" className="h-full w-full object-cover"/>
            ) : file.status === 'error' ? (
                <ImageOff size={18} aria-hidden="true"/>
            ) : (
                <ImageIcon size={18} className="animate-pulse" aria-hidden="true"/>
            )}
        </button>
    );
}
