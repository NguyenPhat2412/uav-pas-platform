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
import {
    Button,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {extractActionableError} from '@/forms/marketplace-forms';
import {
    canUploadDocType,
    docTypeStatus,
    isImageDocument,
    KYC_ACCEPT,
    KYC_TYPES_WITH_NUMBER,
    kycExpiryField,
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
import {expiryState, localIsoDate} from '@/lib/credential-expiry';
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
function documentTitleVi(code: ProviderDocumentType): string {
    return opsMarketplaceVi.opsMarketplace.onboarding.documents.types[code] ?? code;
}

const STATUS_TONE: Record<KycTypeStatus, string> = {
    MISSING: 'bg-slate-200/80 text-slate-600',
    PENDING: 'bg-amber-100 text-amber-800',
    APPROVED: 'bg-slate-900 text-white',
    REJECTED: 'bg-rose-100 text-danger',
    EXPIRED: 'bg-rose-100 text-danger',
};

const ACTION_BUTTON_CLASS =
    'inline-flex h-8 cursor-pointer items-center gap-1 rounded-control border border-border-input bg-card px-2.5 text-[0.75rem] font-semibold whitespace-nowrap text-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60';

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
    const {t, formatDate} = useI18n();
    const [numbers, setNumbers] = useState<Partial<Record<ProviderDocumentType, string>>>({});
    const [expiries, setExpiries] = useState<Partial<Record<ProviderDocumentType, string>>>({});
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
                expiresOn: expiries[code],
                upload: onUploadFile,
                attach: onAddDocument,
                discard: onDiscardUpload,
                onPhase: phase => setPhases(prev => ({...prev, [code]: phase})),
            });
            setNumbers(prev => ({...prev, [code]: ''}));
            setExpiries(prev => ({...prev, [code]: ''}));
        } catch (err) {
            setRowError(code, extractActionableError(err, t('opsMarketplace.onboarding.documents.errors.uploadFailed')));
        } finally {
            setPhases(prev => ({...prev, [code]: undefined}));
        }
    };

    const openDocument = async (doc: ProviderDocument, fallbackHref: string | null) => {
        setRowError(doc.documentType, '');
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
        const canUpload = Boolean(profile) && canUploadDocType(docs);
        const expiryField = kycExpiryField(code);
        const needsExpiry = expiryField === 'REQUIRED' && !expiries[code];
        const StatusIcon =
            status === 'APPROVED' ? CheckCircle2 : status === 'REJECTED' || status === 'EXPIRED' ? AlertCircle : status === 'PENDING' ? Clock : CircleDashed;

        return (
            <SystemTableRow
                key={code}
                className={status === 'REJECTED' || status === 'EXPIRED' ? 'bg-danger/[0.03]' : undefined}
            >
                <SystemTableTd className="min-w-[14rem] align-top">
                    <div className="flex items-start gap-2">
                        <StatusIcon
                            size={15}
                            aria-hidden="true"
                            className={`mt-0.5 shrink-0 ${
                                status === 'APPROVED' ? 'text-slate-900' : status === 'REJECTED' || status === 'EXPIRED' ? 'text-danger' : 'text-amber-600'
                            }`}
                        />
                        <div className="min-w-0 space-y-0.5">
                            <div className="font-semibold leading-snug text-foreground">{label}</div>
                            <span className={`inline-block text-[0.6875rem] font-medium ${required ? 'text-danger' : 'text-muted'}`}>
                                {required
                                    ? t('opsMarketplace.onboarding.documents.required')
                                    : t('opsMarketplace.onboarding.documents.optional')}
                            </span>
                            {rejectedNote && (
                                <p className="m-0 flex items-start gap-1 rounded-badge bg-danger/10 px-2 py-0.5 text-[0.6875rem] font-medium text-danger">
                                    <MessageSquareWarning size={12} className="mt-0.5 shrink-0" aria-hidden="true"/>
                                    <span>{t('opsMarketplace.onboarding.documents.rejectedReason', {note: rejectedNote})}</span>
                                </p>
                            )}
                        </div>
                    </div>
                </SystemTableTd>

                <SystemTableTd className="min-w-[14rem] align-top">
                    <div className="space-y-1.5">
                        {phase && (
                            <div role="status" className="space-y-1">
                                <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-semibold text-foreground">
                                    <Loader2 size={12} className="animate-spin" aria-hidden="true"/>
                                    {t(`opsMarketplace.onboarding.documents.phase.${phase}`)}
                                </span>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                    <div className={`h-full rounded-full bg-primary transition-[width] duration-300 ${phase === 'UPLOADING' ? 'w-1/2' : 'w-5/6'}`}/>
                                </div>
                            </div>
                        )}
                        {rowErrors[code] && (
                            <p className="m-0 text-[0.6875rem] font-semibold text-danger" role="alert">{rowErrors[code]}</p>
                        )}
                        {docs.length > 0 ? (
                            <ul className="m-0 list-none space-y-1.5 p-0">
                                {docs.map(doc => {
                                    const href = safeHttpUrl(freshUrls[doc.id] || doc.downloadUrl || doc.fileUrl);
                                    const canOpen = Boolean(doc.mediaAssetId || href);
                                    return (
                                        <li key={doc.id} className="flex items-center justify-between gap-2">
                                            <div className="flex min-w-0 items-center gap-2">
                                                {href && isImageDocument(doc, href) ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img
                                                        src={href}
                                                        alt={doc.title}
                                                        onError={() => void retryThumbOnce(doc)}
                                                        className="h-8 w-8 shrink-0 rounded-control border border-border object-cover"
                                                    />
                                                ) : (
                                                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-uav-red-light text-primary">
                                                        <FileText size={14} aria-label="PDF"/>
                                                    </span>
                                                )}
                                                <div className="min-w-0">
                                                    <div className="max-w-[13rem] truncate font-medium text-foreground">{doc.originalFileName || doc.title}</div>
                                                    <div className="text-[0.6875rem] text-muted">
                                                        {t(`opsMarketplace.onboarding.documents.status.${doc.status}`)}
                                                        {doc.documentNumber ? ` · ${doc.documentNumber}` : ''}
                                                        {doc.expiresOn ? ` · ${t(`opsMarketplace.fleet.expiry.${expiryState(doc.expiresOn)}`, {date: formatDate(doc.expiresOn, {dateStyle: 'medium'})})}` : ''}
                                                    </div>
                                                    {doc.status === 'REJECTED' && doc.reviewerNote && (
                                                        <div className="text-[0.6875rem] font-medium text-danger">{doc.reviewerNote}</div>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-1">
                                                {canOpen && (
                                                    <button
                                                        type="button"
                                                        onClick={() => void openDocument(doc, href)}
                                                        aria-label={t('opsMarketplace.onboarding.documents.viewAria', {title: doc.title})}
                                                        title={t('opsMarketplace.onboarding.documents.view')}
                                                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-control text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                                    >
                                                        <Eye size={14} aria-hidden="true"/>
                                                    </button>
                                                )}
                                                {/* APPROVED documents are locked server-side (409 DOCUMENT_LOCKED). */}
                                                {doc.status !== 'APPROVED' && (
                                                    <button
                                                        type="button"
                                                        disabled={isDeleting}
                                                        onClick={() => void deleteDocument(doc)}
                                                        aria-label={t('opsMarketplace.onboarding.documents.deleteAria', {title: doc.title})}
                                                        title={t('opsMarketplace.common.delete')}
                                                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-control text-slate-400 hover:bg-rose-50 hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                                                    >
                                                        <Trash2 size={14} aria-hidden="true"/>
                                                    </button>
                                                )}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : !phase && !rowErrors[code] ? (
                            <span className="text-muted">—</span>
                        ) : null}
                    </div>
                </SystemTableTd>

                <SystemTableTd className="whitespace-nowrap align-top">
                    <span className={`inline-block rounded-badge px-2 py-0.5 text-[0.6875rem] font-semibold ${STATUS_TONE[status]}`}>
                        {t(`opsMarketplace.onboarding.documents.typeStatus.${status}`)}
                    </span>
                </SystemTableTd>

                <SystemTableTd align="right" className="whitespace-nowrap align-top">
                    {canUpload ? (
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {status === 'REJECTED' && (
                                <strong className="text-[0.6875rem] font-semibold text-danger">
                                    {t('opsMarketplace.onboarding.documents.resubmit')}
                                </strong>
                            )}
                            {docs.some(d => d.status === 'APPROVED') && (
                                <strong className="text-[0.6875rem] font-semibold text-danger">
                                    {t('opsMarketplace.onboarding.documents.renew')}
                                </strong>
                            )}
                            {KYC_TYPES_WITH_NUMBER.has(code) && (
                                <input
                                    aria-label={t('opsMarketplace.onboarding.documents.numberAria', {label})}
                                    className="h-8 w-[8.5rem] rounded-control border border-border-input bg-card px-2 text-[0.75rem] text-foreground outline-none focus:border-primary"
                                    value={numbers[code] ?? ''}
                                    disabled={Boolean(phase)}
                                    onChange={e => setNumbers(prev => ({...prev, [code]: e.target.value}))}
                                    placeholder={t('opsMarketplace.onboarding.documents.numberPlaceholder')}
                                />
                            )}
                            {expiryField && (
                                <input
                                    type="date"
                                    aria-label={t('opsMarketplace.onboarding.documents.expiryAria', {label})}
                                    title={t(expiryField === 'REQUIRED' ? 'opsMarketplace.onboarding.documents.expiryAria' : 'opsMarketplace.onboarding.documents.expiryOptional', {label})}
                                    aria-required={expiryField === 'REQUIRED'}
                                    className="h-8 w-[8.5rem] rounded-control border border-border-input bg-card px-2 text-xs text-foreground outline-none focus:border-primary"
                                    min={localIsoDate()}
                                    value={expiries[code] ?? ''}
                                    disabled={Boolean(phase)}
                                    onChange={e => setExpiries(prev => ({...prev, [code]: e.target.value}))}
                                />
                            )}
                            {expiryField && !expiries[code] && (
                                <span className="basis-full text-[0.6875rem] text-muted">
                                    {t(needsExpiry ? 'opsMarketplace.onboarding.documents.expiryRequired' : 'opsMarketplace.onboarding.documents.expiryOptional')}
                                </span>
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
                                        disabled={Boolean(phase) || needsExpiry}
                                        onClick={() => inputsRef.current[`${code}-${kind}`]?.click()}
                                        aria-label={t(
                                            kind === 'IMAGE'
                                                ? 'opsMarketplace.onboarding.documents.uploadImageAria'
                                                : 'opsMarketplace.onboarding.documents.uploadPdfAria',
                                            {label},
                                        )}
                                        className={ACTION_BUTTON_CLASS}
                                    >
                                        {kind === 'IMAGE' ? <ImageIcon size={13} aria-hidden="true"/> : <FileText size={13} aria-hidden="true"/>}
                                        {kind === 'IMAGE'
                                            ? t('opsMarketplace.onboarding.documents.uploadImage')
                                            : t('opsMarketplace.onboarding.documents.uploadPdf')}
                                    </button>
                                </span>
                            ))}
                        </div>
                    ) : (
                        <span className="text-muted">—</span>
                    )}
                </SystemTableTd>
            </SystemTableRow>
        );
    };

    const renderTable = (codes: ProviderDocumentType[], required: boolean, label: string) => (
        <SystemTable label={label} minWidthClass="min-w-[44rem]" maxHeightClass="max-h-none">
            <SystemTableHead>
                <tr>
                    <SystemTableTh>{t('opsMarketplace.onboarding.documents.col.type')}</SystemTableTh>
                    <SystemTableTh>{t('opsMarketplace.onboarding.documents.col.files')}</SystemTableTh>
                    <SystemTableTh>{t('opsMarketplace.onboarding.documents.col.status')}</SystemTableTh>
                    <SystemTableTh align="right">{t('opsMarketplace.onboarding.documents.col.actions')}</SystemTableTh>
                </tr>
            </SystemTableHead>
            <SystemTableBody>
                {codes.map(code => renderRow(code, required))}
            </SystemTableBody>
        </SystemTable>
    );

    return (
        <section className="space-y-4 bg-transparent pt-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                    <FileCheck2 size={18} className="mt-0.5 text-primary" aria-hidden="true"/>
                    <div>
                        <h2 className="m-0 text-base font-semibold text-slate-900">
                            {t('opsMarketplace.onboarding.documents.title')}
                        </h2>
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
                <p className="m-0 rounded-panel border border-dashed border-border bg-card px-3 py-2 text-xs font-medium text-amber-700">
                    {t('opsMarketplace.onboarding.documents.uploadNeedsProfileHint')}
                </p>
            )}

            {renderTable(requiredDocTypes(providerType), true, t('opsMarketplace.onboarding.documents.title'))}

            <details className="group space-y-2.5" open={optionalHasDocs}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-control border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground">
                    {t('opsMarketplace.onboarding.documents.optionalSection')}
                    <ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true"/>
                </summary>
                <div className="pt-1">
                    {renderTable(optional, false, t('opsMarketplace.onboarding.documents.optionalSection'))}
                </div>
            </details>

            <div className="flex flex-wrap justify-between gap-2.5 border-t border-border/80 pt-4">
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
