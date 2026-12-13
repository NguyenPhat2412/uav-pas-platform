'use client';

import {useRef, useState} from 'react';
import {
    AlertCircle,
    CheckCircle2,
    ChevronDown,
    CircleDashed,
    Clock,
    Eye,
    FileCheck2,
    FileText,
    Image as ImageIcon,
    Loader2,
    MessageSquareWarning,
    Trash2,
} from 'lucide-react';
import {Button} from '@/components/ui';
import {extractActionableError} from '@/forms/marketplace-forms';
import {
    docTypeStatus,
    isImageDocument,
    KYC_ACCEPT,
    KYC_TYPES_WITH_NUMBER,
    kycReadiness,
    type KycFileKind,
    type KycTypeStatus,
    type KycUploadPhase,
    optionalDocTypes,
    requiredDocTypes,
    safeHttpUrl,
    uploadKycDocument,
    validateKycFile,
} from '@/forms/provider-kyc';
import opsMarketplaceVi from '@/messages/sections/opsMarketplace/vi.json';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import type {
    ProviderDocument,
    ProviderDocumentInput,
    ProviderDocumentType,
    ProviderProfile,
    ProviderType,
} from '@/types/marketplace.types';

/** Stored document title: always the Vietnamese type label, whatever the UI locale. */
export function documentTitleVi(code: ProviderDocumentType): string {
    return opsMarketplaceVi.opsMarketplace.onboarding.documents.types[code] ?? code;
}

const STATUS_TONE: Record<KycTypeStatus, string> = {
    MISSING: 'bg-slate-200/80 text-slate-600',
    PENDING: 'bg-amber-100 text-amber-800',
    APPROVED: 'bg-slate-900 text-white',
    REJECTED: 'bg-rose-100 text-danger',
};

const ACTION_BUTTON_CLASS =
    'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60';

interface ProviderOnboardingDocumentsStepProps {
    profile: ProviderProfile | null;
    providerType: ProviderType;
    isDeleting: boolean;
    onUploadFile: (file: File) => Promise<{mediaId: number}>;
    onDiscardUpload?: (mediaId: number) => Promise<void> | void;
    onGetDocumentDownloadUrl: (id: number) => Promise<{mediaId: number; url: string}>;
    onAddDocument: (input: ProviderDocumentInput) => Promise<unknown>;
    onDeleteDocument: (docId: number) => void;
    onBack: () => void;
    onNext: () => void;
}

/**
 * Step 2 of the provider onboarding: one row per document type with status, upload actions
 * (photo or PDF), optional document number, and the files already submitted for that type.
 */
export function ProviderOnboardingDocumentsStep({
    profile,
    providerType,
    isDeleting,
    onUploadFile,
    onDiscardUpload,
    onGetDocumentDownloadUrl,
    onAddDocument,
    onDeleteDocument,
    onBack,
    onNext,
}: ProviderOnboardingDocumentsStepProps) {
    const {t} = useI18n();
    const [numbers, setNumbers] = useState<Partial<Record<ProviderDocumentType, string>>>({});
    const [phases, setPhases] = useState<Partial<Record<ProviderDocumentType, KycUploadPhase>>>({});
    const [rowErrors, setRowErrors] = useState<Partial<Record<ProviderDocumentType, string>>>({});
    const [freshUrls, setFreshUrls] = useState<Record<number, string>>({});
    const retriedThumbsRef = useRef<Set<number>>(new Set());
    const inputsRef = useRef<Record<string, HTMLInputElement | null>>({});

    const documents = profile?.documents ?? [];
    const readiness = kycReadiness(providerType, documents);
    const optional = optionalDocTypes(providerType);
    const optionalHasDocs = optional.some(code => documents.some(d => d.documentType === code));

    const setRowError = (code: ProviderDocumentType, msg: string) =>
        setRowErrors(prev => ({...prev, [code]: msg}));

    const handleFile = async (code: ProviderDocumentType, kind: KycFileKind, e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file || !profile || phases[code]) return;
        const invalid = validateKycFile(file, kind);
        if (invalid) {
            setRowError(code, t(`opsMarketplace.onboarding.documents.errors.${kind === 'IMAGE' ? 'image' : 'pdf'}${invalid === 'TYPE' ? 'Type' : 'Size'}`));
            return;
        }
        setRowError(code, '');
        try {
            await uploadKycDocument({
                file,
                documentType: code,
                title: documentTitleVi(code),
                documentNumber: KYC_TYPES_WITH_NUMBER.has(code) ? numbers[code] : undefined,
                upload: onUploadFile,
                attach: onAddDocument,
                discard: onDiscardUpload,
                onPhase: phase => setPhases(prev => ({...prev, [code]: phase})),
            });
            setNumbers(prev => ({...prev, [code]: ''}));
        } catch (err) {
            setRowError(code, extractActionableError(err, t('opsMarketplace.onboarding.documents.errors.uploadFailed')));
        } finally {
            setPhases(prev => ({...prev, [code]: undefined}));
        }
    };

    const openDocument = async (doc: ProviderDocument, fallbackHref: string | null) => {
        if (!doc.mediaAssetId) {
            if (fallbackHref) window.open(fallbackHref, '_blank', 'noopener,noreferrer');
            return;
        }
        try {
            const url = safeHttpUrl((await onGetDocumentDownloadUrl(doc.id))?.url);
            if (url) {
                setFreshUrls(prev => ({...prev, [doc.id]: url}));
                window.open(url, '_blank', 'noopener,noreferrer');
                return;
            }
        } catch (err) {
            setRowError(doc.documentType, extractActionableError(err, t('opsMarketplace.onboarding.documents.errors.openFailed')));
            return;
        }
        if (fallbackHref) window.open(fallbackHref, '_blank', 'noopener,noreferrer');
    };

    const retryThumbOnce = async (doc: ProviderDocument) => {
        if (!doc.mediaAssetId || retriedThumbsRef.current.has(doc.id)) return;
        retriedThumbsRef.current.add(doc.id);
        try {
            const url = safeHttpUrl((await onGetDocumentDownloadUrl(doc.id))?.url);
            if (url) setFreshUrls(prev => ({...prev, [doc.id]: url}));
        } catch {
            // Retry at most once per thumbnail.
        }
    };

    const deleteDocument = async (doc: ProviderDocument) => {
        if (await confirmDialog({
            description: t('opsMarketplace.onboarding.documents.deleteConfirm', {title: doc.title}),
            confirmLabel: t('opsMarketplace.common.delete'),
            cancelLabel: t('opsMarketplace.common.cancel'),
        })) {
            onDeleteDocument(doc.id);
        }
    };

    const renderRow = (code: ProviderDocumentType, required: boolean) => {
        const label = t(`opsMarketplace.onboarding.documents.types.${code}`);
        const docs = documents.filter(d => d.documentType === code);
        const status = docTypeStatus(docs);
        const phase = phases[code];
        const rejectedNote = status === 'REJECTED'
            ? docs.find(d => d.status === 'REJECTED' && d.reviewerNote)?.reviewerNote
            : null;
        const canUpload = Boolean(profile) && status !== 'APPROVED';
        const StatusIcon =
            status === 'APPROVED' ? CheckCircle2 : status === 'REJECTED' ? AlertCircle : status === 'PENDING' ? Clock : CircleDashed;

        return (
            <li
                key={code}
                className={`space-y-2.5 rounded-xl border bg-white p-3.5 text-xs ${
                    status === 'REJECTED' ? 'border-rose-300' : status === 'MISSING' && required ? 'border-amber-200' : 'border-slate-200'
                }`}
            >
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                        <StatusIcon
                            size={15}
                            aria-hidden="true"
                            className={`mt-0.5 shrink-0 ${
                                status === 'APPROVED' ? 'text-slate-900' : status === 'REJECTED' ? 'text-danger' : 'text-amber-600'
                            }`}
                        />
                        <div className="min-w-0">
                            <div className="font-semibold leading-snug text-slate-900">{label}</div>
                            <span className={`text-[10px] font-semibold ${required ? 'text-rose-700' : 'text-slate-500'}`}>
                                {required
                                    ? t('opsMarketplace.onboarding.documents.required')
                                    : t('opsMarketplace.onboarding.documents.optional')}
                            </span>
                        </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[status]}`}>
                        {t(`opsMarketplace.onboarding.documents.typeStatus.${status}`)}
                    </span>
                </div>

                {rejectedNote && (
                    <p className="m-0 flex items-start gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-medium text-danger">
                        <MessageSquareWarning size={12} className="mt-0.5 shrink-0" aria-hidden="true"/>
                        <span>{t('opsMarketplace.onboarding.documents.rejectedReason', {note: rejectedNote})}</span>
                    </p>
                )}

                {canUpload && (
                    <div className="flex flex-wrap items-center gap-2">
                        {status === 'REJECTED' && (
                            <strong className="text-[11px] font-bold text-danger">
                                {t('opsMarketplace.onboarding.documents.resubmit')}
                            </strong>
                        )}
                        {KYC_TYPES_WITH_NUMBER.has(code) && (
                            <input
                                aria-label={t('opsMarketplace.onboarding.documents.numberAria', {label})}
                                className="h-9 w-40 rounded-control border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-900 outline-none focus:border-primary"
                                value={numbers[code] ?? ''}
                                disabled={Boolean(phase)}
                                onChange={e => setNumbers(prev => ({...prev, [code]: e.target.value}))}
                                placeholder={t('opsMarketplace.onboarding.documents.numberPlaceholder')}
                            />
                        )}
                        {(['IMAGE', 'PDF'] as const).map(kind => (
                            <span key={kind}>
                                <input
                                    ref={el => {
                                        inputsRef.current[`${code}-${kind}`] = el;
                                    }}
                                    type="file"
                                    accept={KYC_ACCEPT[kind]}
                                    aria-label={t(
                                        kind === 'IMAGE'
                                            ? 'opsMarketplace.onboarding.documents.imageInputAria'
                                            : 'opsMarketplace.onboarding.documents.pdfInputAria',
                                        {label},
                                    )}
                                    className="hidden"
                                    onChange={e => void handleFile(code, kind, e)}
                                />
                                <button
                                    type="button"
                                    disabled={Boolean(phase)}
                                    onClick={() => inputsRef.current[`${code}-${kind}`]?.click()}
                                    aria-label={t(
                                        kind === 'IMAGE'
                                            ? 'opsMarketplace.onboarding.documents.uploadImageAria'
                                            : 'opsMarketplace.onboarding.documents.uploadPdfAria',
                                        {label},
                                    )}
                                    className={ACTION_BUTTON_CLASS}
                                >
                                    {kind === 'IMAGE' ? <ImageIcon size={14} aria-hidden="true"/> : <FileText size={14} aria-hidden="true"/>}
                                    {kind === 'IMAGE'
                                        ? t('opsMarketplace.onboarding.documents.uploadImage')
                                        : t('opsMarketplace.onboarding.documents.uploadPdf')}
                                </button>
                            </span>
                        ))}
                    </div>
                )}

                {phase && (
                    <div role="status" className="space-y-1">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                            <Loader2 size={12} className="animate-spin" aria-hidden="true"/>
                            {t(`opsMarketplace.onboarding.documents.phase.${phase}`)}
                        </span>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div className={`h-full rounded-full bg-primary transition-[width] duration-300 ${phase === 'UPLOADING' ? 'w-1/2' : 'w-5/6'}`}/>
                        </div>
                    </div>
                )}
                {rowErrors[code] && (
                    <p className="m-0 text-[11px] font-semibold text-danger" role="alert">{rowErrors[code]}</p>
                )}

                {docs.length > 0 && (
                    <ul className="m-0 list-none space-y-1.5 border-t border-slate-100 p-0 pt-2.5">
                        {docs.map(doc => {
                            const href = safeHttpUrl(freshUrls[doc.id] || doc.downloadUrl || doc.fileUrl);
                            const canOpen = Boolean(doc.mediaAssetId || href);
                            return (
                                <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex min-w-0 items-center gap-2.5">
                                        {href && isImageDocument(doc, href) ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={href}
                                                alt={doc.title}
                                                onError={() => void retryThumbOnce(doc)}
                                                className="h-10 w-10 shrink-0 rounded-control border border-slate-200 object-cover"
                                            />
                                        ) : (
                                            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-uav-red-light text-primary">
                                                <FileText size={16} aria-label="PDF"/>
                                            </span>
                                        )}
                                        <div className="min-w-0">
                                            <div className="truncate font-semibold text-slate-900">{doc.originalFileName || doc.title}</div>
                                            <div className="text-[11px] text-slate-500">
                                                {t(`opsMarketplace.onboarding.documents.status.${doc.status}`)}
                                                {doc.documentNumber ? ` · ${doc.documentNumber}` : ''}
                                            </div>
                                            {doc.status === 'REJECTED' && doc.reviewerNote && (
                                                <div className="text-[11px] font-medium text-danger">{doc.reviewerNote}</div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        {canOpen && (
                                            <button
                                                type="button"
                                                onClick={() => void openDocument(doc, href)}
                                                aria-label={t('opsMarketplace.onboarding.documents.viewAria', {title: doc.title})}
                                                className="inline-flex h-8 items-center gap-1 rounded-control border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 hover:border-primary hover:text-primary"
                                            >
                                                <Eye size={13} aria-hidden="true"/>
                                                {t('opsMarketplace.onboarding.documents.view')}
                                            </button>
                                        )}
                                        {/* APPROVED documents are locked server-side (409 DOCUMENT_LOCKED). */}
                                        {doc.status !== 'APPROVED' && (
                                            <button
                                                type="button"
                                                disabled={isDeleting}
                                                onClick={() => void deleteDocument(doc)}
                                                aria-label={t('opsMarketplace.onboarding.documents.deleteAria', {title: doc.title})}
                                                className="inline-flex h-8 items-center gap-1 rounded-control px-2.5 text-[11px] font-semibold text-slate-500 hover:bg-rose-50 hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                                            >
                                                <Trash2 size={13} aria-hidden="true"/>
                                                {t('opsMarketplace.common.delete')}
                                            </button>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </li>
        );
    };

    return (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                    <FileCheck2 size={18} className="mt-0.5 text-primary" aria-hidden="true"/>
                    <div>
                        <h2 className="m-0 text-base font-semibold text-slate-900">
                            {t('opsMarketplace.onboarding.documents.title')}
                        </h2>
                        <p className="m-0 text-xs text-slate-500">{t('opsMarketplace.onboarding.documents.subtitle')}</p>
                    </div>
                </div>
                <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                        readiness.missing.length === 0 ? 'bg-slate-900 text-white' : 'bg-amber-50 text-amber-800'
                    }`}
                >
                    {t('opsMarketplace.onboarding.documents.doneCount', {done: readiness.done, total: readiness.total})}
                </span>
            </div>

            {!profile && (
                <p className="m-0 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-amber-700">
                    {t('opsMarketplace.onboarding.documents.uploadNeedsProfileHint')}
                </p>
            )}

            <ul className="m-0 grid list-none grid-cols-1 gap-2.5 p-0">
                {requiredDocTypes(providerType).map(code => renderRow(code, true))}
            </ul>

            <details className="group rounded-xl border border-slate-200 bg-slate-50/70" open={optionalHasDocs}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold text-slate-800">
                    {t('opsMarketplace.onboarding.documents.optionalSection')}
                    <ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true"/>
                </summary>
                <ul className="m-0 grid list-none grid-cols-1 gap-2.5 p-3 pt-0">
                    {optional.map(code => renderRow(code, false))}
                </ul>
            </details>

            <div className="flex flex-wrap justify-between gap-2.5 border-t border-slate-100 pt-4">
                <Button type="button" variant="secondary" onClick={onBack}>
                    {t('opsMarketplace.common.back')}
                </Button>
                <Button type="button" onClick={onNext}>
                    {t('opsMarketplace.common.next')}
                </Button>
            </div>
        </section>
    );
}
