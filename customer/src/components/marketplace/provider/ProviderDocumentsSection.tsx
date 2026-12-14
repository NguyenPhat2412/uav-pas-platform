'use client';

import {useRef, useState} from 'react';
import {
    AlertCircle,
    CheckCircle2,
    ChevronDown,
    CircleDashed,
    Clock,
    Eye,
    FileText,
    Image as ImageIcon,
    Loader2,
    MessageSquareWarning,
    Trash2,
} from 'lucide-react';
import {confirmDialog} from '@/providers/ConfirmContext';
import {DOCUMENT_TYPE_OPTIONS, extractActionableError} from '@/forms/marketplace-forms';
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
import type {
    ProviderDocument,
    ProviderDocumentInput,
    ProviderDocumentType,
    ProviderProfile,
    ProviderType,
} from '@/types/marketplace.types';

export function documentTypeLabel(code: ProviderDocumentType): string {
    return DOCUMENT_TYPE_OPTIONS.find(d => d.value === code)?.label ?? code;
}

const STATUS_BADGE: Record<KycTypeStatus, {label: string; className: string}> = {
    MISSING: {label: 'Chưa nộp', className: 'bg-slate-100 text-slate-600'},
    PENDING: {label: 'Chờ duyệt', className: 'bg-uav-red-light text-primary'},
    APPROVED: {label: 'Đã duyệt', className: 'bg-slate-900 text-white'},
    REJECTED: {label: 'Bị từ chối', className: 'bg-rose-100 text-danger'},
};

const FILE_STATUS_LABEL: Record<ProviderDocument['status'], string> = {
    PENDING: 'Chờ duyệt',
    APPROVED: 'Đã duyệt',
    REJECTED: 'Bị từ chối',
};

const FILE_ERROR: Record<'TYPE' | 'SIZE', Record<KycFileKind, string>> = {
    TYPE: {
        IMAGE: 'Ảnh phải là JPG, PNG hoặc WebP. Với tệp PDF, hãy bấm "Chọn tệp PDF".',
        PDF: 'Tệp phải là PDF. Với ảnh chụp, hãy bấm "Tải ảnh".',
    },
    SIZE: {
        IMAGE: 'Ảnh vượt quá 25 MB. Vui lòng chụp lại hoặc nén ảnh trước khi tải lên.',
        PDF: 'Tệp PDF vượt quá 25 MB. Vui lòng nén tệp trước khi tải lên.',
    },
};

const PHASE_LABEL: Record<KycUploadPhase, string> = {
    UPLOADING: 'Đang tải tệp lên…',
    SAVING: 'Đang lưu giấy tờ…',
};

const ACTION_BUTTON_CLASS =
    'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60';

/**
 * Step 2 of the provider onboarding: one row per document type with status, upload actions
 * (photo or PDF), optional document number, and the files already submitted for that type.
 */
export function ProviderDocumentsSection({
    profile,
    providerType,
    onUploadFile,
    onDiscardUpload,
    onGetDocumentDownloadUrl,
    onAddDocument,
    onDeleteDocument,
    onError,
}: {
    profile: ProviderProfile | null;
    providerType: ProviderType;
    onUploadFile: (file: File) => Promise<{mediaId: number}>;
    onDiscardUpload?: (mediaId: number) => Promise<void> | void;
    onGetDocumentDownloadUrl: (id: number) => Promise<{mediaId: number; url: string}>;
    onAddDocument: (input: ProviderDocumentInput) => Promise<unknown>;
    onDeleteDocument: (id: number) => void;
    onError: (msg: string) => void;
}) {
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
            setRowError(code, FILE_ERROR[invalid][kind]);
            return;
        }
        setRowError(code, '');
        onError('');
        try {
            await uploadKycDocument({
                file,
                documentType: code,
                title: documentTypeLabel(code),
                documentNumber: KYC_TYPES_WITH_NUMBER.has(code) ? numbers[code] : undefined,
                upload: onUploadFile,
                attach: onAddDocument,
                discard: onDiscardUpload,
                onPhase: phase => setPhases(prev => ({...prev, [code]: phase})),
            });
            setNumbers(prev => ({...prev, [code]: ''}));
        } catch (err) {
            setRowError(code, extractActionableError(err, 'Không thể tải giấy tờ lên. Vui lòng thử lại.'));
        } finally {
            setPhases(prev => ({...prev, [code]: undefined}));
        }
    };

    const openDocument = async (doc: ProviderDocument, fallbackHref: string | null) => {
        onError('');
        setRowError(doc.documentType, '');
        if (!doc.mediaAssetId) {
            if (fallbackHref) window.open(fallbackHref, '_blank', 'noopener,noreferrer');
            return;
        }
        try {
            const res = await onGetDocumentDownloadUrl(doc.id);
            const url = safeHttpUrl(res?.url);
            if (url) {
                setFreshUrls(prev => ({...prev, [doc.id]: url}));
                window.open(url, '_blank', 'noopener,noreferrer');
                return;
            }
        } catch (err) {
            onError(extractActionableError(err, 'Không thể mở giấy tờ. Vui lòng thử lại.'));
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
            // Retry at most once; keep the file icon if the refresh fails.
        }
    };

    const deleteDocument = async (doc: ProviderDocument) => {
        if (await confirmDialog({
            description: `Xoá tệp "${doc.title}"? Thao tác không thể hoàn tác.`,
            confirmLabel: 'Xoá',
            cancelLabel: 'Huỷ',
        })) {
            onDeleteDocument(doc.id);
        }
    };

    const renderRow = (code: ProviderDocumentType, required: boolean) => {
        const label = documentTypeLabel(code);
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
                className={`space-y-2.5 rounded-control border bg-card p-3.5 text-xs ${
                    status === 'REJECTED' ? 'border-rose-300' : status === 'MISSING' && required ? 'border-primary/25' : 'border-border'
                }`}
            >
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                        <StatusIcon
                            size={15}
                            aria-hidden="true"
                            className={`mt-0.5 shrink-0 ${
                                status === 'APPROVED' ? 'text-slate-900' : status === 'REJECTED' ? 'text-danger' : 'text-primary'
                            }`}
                        />
                        <div className="min-w-0">
                            <div className="font-semibold leading-snug text-slate-900">{label}</div>
                            <span className={`text-[10px] font-semibold ${required ? 'text-primary' : 'text-slate-500'}`}>
                                {required ? 'Bắt buộc' : 'Không bắt buộc'}
                            </span>
                        </div>
                    </div>
                    <span className={`shrink-0 rounded-badge px-2 py-0.5 text-[11px] font-bold ${STATUS_BADGE[status].className}`}>
                        {STATUS_BADGE[status].label}
                    </span>
                </div>

                {rejectedNote && (
                    <p className="m-0 flex items-start gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-medium text-danger">
                        <MessageSquareWarning size={12} className="mt-0.5 shrink-0" aria-hidden="true"/>
                        <span>Lý do từ chối: {rejectedNote}</span>
                    </p>
                )}

                {canUpload && (
                    <div className="flex flex-wrap items-center gap-2">
                        {status === 'REJECTED' && <strong className="text-[11px] font-bold text-danger">Nộp lại:</strong>}
                        {KYC_TYPES_WITH_NUMBER.has(code) && (
                            <input
                                aria-label={`Số hiệu ${label}`}
                                className="h-9 w-40 rounded-control border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-900 outline-none focus:border-primary"
                                value={numbers[code] ?? ''}
                                disabled={Boolean(phase)}
                                onChange={e => setNumbers(prev => ({...prev, [code]: e.target.value}))}
                                placeholder="Số hiệu (không bắt buộc)"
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
                                    aria-label={`${kind === 'IMAGE' ? 'Ảnh' : 'Tệp PDF'} ${label}`}
                                    className="hidden"
                                    onChange={e => void handleFile(code, kind, e)}
                                />
                                <button
                                    type="button"
                                    disabled={Boolean(phase)}
                                    onClick={() => inputsRef.current[`${code}-${kind}`]?.click()}
                                    aria-label={`${kind === 'IMAGE' ? 'Tải ảnh' : 'Chọn tệp PDF'} – ${label}`}
                                    className={ACTION_BUTTON_CLASS}
                                >
                                    {kind === 'IMAGE' ? <ImageIcon size={14} aria-hidden="true"/> : <FileText size={14} aria-hidden="true"/>}
                                    {kind === 'IMAGE' ? 'Tải ảnh' : 'Chọn tệp PDF'}
                                </button>
                            </span>
                        ))}
                    </div>
                )}

                {phase && (
                    <div role="status" className="space-y-1">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                            <Loader2 size={12} className="animate-spin" aria-hidden="true"/>
                            {PHASE_LABEL[phase]}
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
                                                loading="lazy"
                                                decoding="async"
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
                                                {FILE_STATUS_LABEL[doc.status]}
                                                {doc.documentNumber ? ` · Số: ${doc.documentNumber}` : ''}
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
                                                aria-label={`Xem ${doc.title}`}
                                                title={`Xem ${doc.title}`}
                                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-100 hover:text-foreground"
                                            >
                                                <Eye size={14} aria-hidden="true"/>
                                            </button>
                                        )}
                                        {/* APPROVED documents are locked server-side (409 DOCUMENT_LOCKED). */}
                                        {doc.status !== 'APPROVED' && (
                                            <button
                                                type="button"
                                                onClick={() => void deleteDocument(doc)}
                                                aria-label={`Xoá ${doc.title}`}
                                                title={`Xoá ${doc.title}`}
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-control text-slate-500 hover:bg-rose-50 hover:text-danger"
                                            >
                                                <Trash2 size={14} aria-hidden="true"/>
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
        <section className="space-y-4 rounded-panel border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="m-0 text-sm font-bold text-slate-900">Giấy tờ bắt buộc</h2>
                </div>
                <span
                    className={`rounded-badge px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                        readiness.missing.length === 0 ? 'bg-slate-900 text-white' : 'bg-uav-red-light text-primary'
                    }`}
                >
                    Đã nộp {readiness.done}/{readiness.total}
                </span>
            </div>

            {!profile && (
                <p className="m-0 rounded-control border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
                    Hãy lưu thông tin đối tác ở Bước 1 trước khi tải giấy tờ.
                </p>
            )}

            <ul className="m-0 grid list-none grid-cols-1 gap-2.5 p-0">
                {requiredDocTypes(providerType).map(code => renderRow(code, true))}
            </ul>

            <details className="group rounded-control border border-border bg-background/70" open={optionalHasDocs}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-bold text-slate-800">
                    Giấy tờ khác (không bắt buộc)
                    <ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true"/>
                </summary>
                <ul className="m-0 grid list-none grid-cols-1 gap-2.5 p-3 pt-0">
                    {optional.map(code => renderRow(code, false))}
                </ul>
            </details>
        </section>
    );
}
