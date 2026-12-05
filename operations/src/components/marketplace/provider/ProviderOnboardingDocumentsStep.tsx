'use client';

import {useEffect, useRef, useState} from 'react';
import {ExternalLink, FileCheck2, FileText, Image as ImageIcon, Loader2, Paperclip, Plus, Trash2, Upload, X} from 'lucide-react';
import {Button, OptionalMark, RequiredMark} from '@/components/ui';
import {ProviderDocumentChecklist} from '@/components/marketplace/provider/ProviderVerificationStepper';
import {DOCUMENT_TYPE_CODES} from '@/forms/marketplace-forms';
import {useI18n} from '@/providers/I18nContext';
import type {
    ProviderDocument,
    ProviderDocumentInput,
    ProviderDocumentType,
    ProviderProfile,
    ProviderType,
} from '@/types/marketplace.types';

const INPUT_CLASS =
    'h-11 w-full rounded-control border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-primary';

interface ProviderOnboardingDocumentsStepProps {
    profile: ProviderProfile | null;
    providerType: ProviderType;
    docForm: ProviderDocumentInput;
    isSaving: boolean;
    isDeleting: boolean;
    onDocFormChange: (updater: (prev: ProviderDocumentInput) => ProviderDocumentInput) => void;
    onUploadFile: (file: File) => Promise<{mediaId: number}>;
    onDiscardUpload?: (mediaId: number) => Promise<void> | void;
    onGetDocumentDownloadUrl: (id: number) => Promise<{mediaId: number; url: string}>;
    onAddDocument: (e: React.FormEvent) => Promise<boolean>;
    onDeleteDocument: (docId: number) => void;
    onBack: () => void;
    onNext: () => void;
}

export function ProviderOnboardingDocumentsStep({
    profile,
    providerType,
    docForm,
    isSaving,
    isDeleting,
    onDocFormChange,
    onUploadFile,
    onDiscardUpload,
    onGetDocumentDownloadUrl,
    onAddDocument,
    onDeleteDocument,
    onBack,
    onNext,
}: ProviderOnboardingDocumentsStepProps) {
    const {t} = useI18n();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const previewUrlRef = useRef<string | undefined>(undefined);
    const pendingMediaIdRef = useRef<number | null>(null);
    const onDiscardUploadRef = useRef(onDiscardUpload);
    const retriedThumbsRef = useRef<Set<number>>(new Set());
    const [uploadingFile, setUploadingFile] = useState(false);
    const [uploadErr, setUploadErr] = useState('');
    const [freshUrls, setFreshUrls] = useState<Record<number, string>>({});
    const [uploadedFile, setUploadedFile] = useState<{
        mediaId: number;
        name: string;
        previewUrl?: string;
    } | null>(null);

    useEffect(() => {
        onDiscardUploadRef.current = onDiscardUpload;
    }, [onDiscardUpload]);

    useEffect(() => {
        previewUrlRef.current = uploadedFile?.previewUrl;
    }, [uploadedFile?.previewUrl]);

    useEffect(() => {
        return () => {
            if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
            if (pendingMediaIdRef.current != null) {
                const orphanId = pendingMediaIdRef.current;
                pendingMediaIdRef.current = null;
                void Promise.resolve(onDiscardUploadRef.current?.(orphanId)).catch(() => undefined);
            }
        };
    }, []);

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file || !profile) return;
        const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
        if (!allowed.includes(file.type) || file.size > 25_000_000) {
            setUploadErr('Chỉ hỗ trợ ảnh JPG/PNG/WebP hoặc PDF tối đa 25 MB.');
            return;
        }
        setUploadErr('');
        setUploadingFile(true);
        try {
            const {mediaId} = await onUploadFile(file);
            if (uploadedFile?.previewUrl) URL.revokeObjectURL(uploadedFile.previewUrl);
            if (pendingMediaIdRef.current != null && pendingMediaIdRef.current !== mediaId) {
                void Promise.resolve(onDiscardUpload?.(pendingMediaIdRef.current)).catch(() => undefined);
            }
            const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
            pendingMediaIdRef.current = mediaId;
            setUploadedFile({mediaId, name: file.name, previewUrl});
            onDocFormChange(s => ({
                ...s,
                title: s.title.trim() ? s.title : file.name.replace(/\.[^.]+$/, ''),
                mediaAssetId: mediaId,
            }));
        } catch (err) {
            setUploadErr(err instanceof Error ? err.message : 'Tải tệp hồ sơ thất bại.');
        } finally {
            setUploadingFile(false);
        }
    };

    const clearUploadedFile = () => {
        if (uploadedFile?.previewUrl) URL.revokeObjectURL(uploadedFile.previewUrl);
        const orphanId = pendingMediaIdRef.current;
        pendingMediaIdRef.current = null;
        if (orphanId != null) {
            void Promise.resolve(onDiscardUpload?.(orphanId)).catch(() => undefined);
        }
        setUploadedFile(null);
        onDocFormChange(s => ({...s, mediaAssetId: undefined}));
    };

    const handleFormSubmit = async (e: React.FormEvent) => {
        const saved = await onAddDocument(e);
        if (saved) {
            pendingMediaIdRef.current = null;
            if (uploadedFile?.previewUrl) URL.revokeObjectURL(uploadedFile.previewUrl);
            setUploadedFile(null);
        }
    };

    const openDocument = async (doc: ProviderDocument, fallbackHref: string | null) => {
        if (!doc.mediaAssetId) {
            if (fallbackHref) window.open(fallbackHref, '_blank', 'noopener,noreferrer');
            return;
        }
        try {
            const res = await onGetDocumentDownloadUrl(doc.id);
            if (res?.url && /^https?:\/\//i.test(res.url)) {
                setFreshUrls(prev => ({...prev, [doc.id]: res.url}));
                window.open(res.url, '_blank', 'noopener,noreferrer');
                return;
            }
        } catch (err) {
            setUploadErr(err instanceof Error ? err.message : 'Không thể mở giấy tờ.');
            return;
        }
        if (fallbackHref) window.open(fallbackHref, '_blank', 'noopener,noreferrer');
    };

    const retryThumbOnce = async (doc: ProviderDocument) => {
        if (!doc.mediaAssetId || retriedThumbsRef.current.has(doc.id)) return;
        retriedThumbsRef.current.add(doc.id);
        try {
            const res = await onGetDocumentDownloadUrl(doc.id);
            if (res?.url && /^https?:\/\//i.test(res.url)) {
                setFreshUrls(prev => ({...prev, [doc.id]: res.url}));
            }
        } catch {
            // Retry at most once per thumbnail.
        }
    };

    return (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2">
                <FileCheck2 size={18} className="text-primary" aria-hidden="true"/>
                <div>
                    <h2 className="m-0 text-base font-semibold text-slate-900">
                        {t('opsMarketplace.onboarding.documents.title')}
                    </h2>
                    <p className="m-0 text-xs text-slate-500">
                        {t('opsMarketplace.onboarding.documents.subtitle')}
                    </p>
                </div>
            </div>

            <ProviderDocumentChecklist
                providerType={providerType}
                documents={profile?.documents ?? []}
                onSelectType={code => onDocFormChange(prev => ({...prev, documentType: code}))}
            />

            <form
                onSubmit={handleFormSubmit}
                className="space-y-3 rounded-xl bg-slate-50 p-4"
            >
                <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        <span>
                            {t('opsMarketplace.onboarding.documents.type')}
                            <RequiredMark/>
                        </span>
                        <select
                            className={INPUT_CLASS}
                            value={docForm.documentType}
                            onChange={e =>
                                onDocFormChange(s => ({
                                    ...s,
                                    documentType: e.target.value as ProviderDocumentType,
                                }))
                            }
                        >
                            {DOCUMENT_TYPE_CODES.map(code => (
                                <option key={code} value={code}>
                                    {t(`opsMarketplace.onboarding.documents.types.${code}`)}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        <span>
                            {t('opsMarketplace.onboarding.documents.docTitle')}
                            <RequiredMark/>
                        </span>
                        <input
                            required
                            className={INPUT_CLASS}
                            value={docForm.title}
                            onChange={e => onDocFormChange(s => ({...s, title: e.target.value}))}
                            placeholder={t('opsMarketplace.onboarding.documents.docTitlePlaceholder')}
                        />
                    </label>

                    <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        <span>
                            {t('opsMarketplace.onboarding.documents.docNumber')}
                            <OptionalMark/>
                        </span>
                        <input
                            className={INPUT_CLASS}
                            value={docForm.documentNumber ?? ''}
                            onChange={e => onDocFormChange(s => ({...s, documentNumber: e.target.value}))}
                        />
                    </label>

                    <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        <span>
                            {t('opsMarketplace.onboarding.documents.fileUrl')}
                            <OptionalMark/>
                        </span>
                        <input
                            type="url"
                            className={INPUT_CLASS}
                            value={docForm.fileUrl ?? ''}
                            onChange={e => onDocFormChange(s => ({...s, fileUrl: e.target.value}))}
                            placeholder="https://..."
                        />
                    </label>
                </div>

                {uploadErr && (
                    <p className="m-0 text-xs font-medium text-danger" role="alert">{uploadErr}</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-slate-300 bg-white px-3.5 py-2.5">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onChange={e => void handleFileSelect(e)}
                        className="hidden"
                    />
                    {uploadedFile ? (
                        <div className="flex min-w-0 items-center gap-2.5">
                            {uploadedFile.previewUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={uploadedFile.previewUrl}
                                    alt={uploadedFile.name}
                                    className="h-10 w-10 shrink-0 rounded-control border border-slate-200 object-cover"
                                />
                            ) : (
                                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-uav-red-light text-primary">
                                    <Paperclip size={16} aria-hidden="true"/>
                                </span>
                            )}
                            <div className="min-w-0 text-xs">
                                <strong className="block truncate text-slate-900">{uploadedFile.name}</strong>
                                <span className="text-[11px] text-slate-500">
                                    R2 / MinIO · #{uploadedFile.mediaId}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={clearUploadedFile}
                                aria-label={t('common.close')}
                                className="rounded-control p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                                <X size={14} aria-hidden="true"/>
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-wrap items-center gap-2.5">
                            <button
                                type="button"
                                disabled={uploadingFile || !profile}
                                onClick={() => fileInputRef.current?.click()}
                                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {uploadingFile ? (
                                    <Loader2 size={14} className="animate-spin" aria-hidden="true"/>
                                ) : (
                                    <Upload size={14} aria-hidden="true"/>
                                )}
                                {uploadingFile ? 'Đang tải lên...' : 'Tải ảnh / PDF hồ sơ'}
                            </button>
                            {!profile ? (
                                <span className="text-[11px] font-medium text-amber-700">
                                    {t('opsMarketplace.onboarding.documents.uploadNeedsProfileHint')}
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                    <ImageIcon size={12} aria-hidden="true"/>
                                    JPG, PNG, WebP, PDF (tối đa 25 MB)
                                </span>
                            )}
                        </div>
                    )}
                    <Button type="submit" variant="secondary" disabled={isSaving || uploadingFile}>
                        <Plus size={14} className="mr-1 inline" aria-hidden="true"/>
                        {t('opsMarketplace.onboarding.documents.add')}
                    </Button>
                </div>
            </form>

            {!profile || profile.documents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-6 text-center text-xs text-slate-500">
                    {t('opsMarketplace.onboarding.documents.empty')}
                </div>
            ) : (
                <ul className="m-0 list-none divide-y divide-slate-100 p-0">
                    {profile.documents.map(doc => {
                        const resolvedHref = freshUrls[doc.id] || doc.downloadUrl || doc.fileUrl;
                        const safeHref = resolvedHref && /^https?:\/\//i.test(resolvedHref) ? resolvedHref : null;
                        const canOpen = Boolean(doc.mediaAssetId || safeHref);
                        const isImageThumb = Boolean(safeHref && /\.(?:png|jpe?g|webp)(?:\?.*)?$/i.test(safeHref));
                        const isApproved = doc.status === 'APPROVED';
                        const statusTone =
                            doc.status === 'APPROVED'
                                ? 'bg-slate-900 text-white'
                                : doc.status === 'REJECTED'
                                  ? 'bg-rose-100 text-danger'
                                  : 'bg-amber-100 text-amber-800';
                        return (
                            <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                                <div className="flex min-w-0 items-center gap-2.5">
                                    {isImageThumb && safeHref ? (
                                        <button
                                            type="button"
                                            onClick={() => void openDocument(doc, safeHref)}
                                            aria-label={doc.title}
                                            className="shrink-0 cursor-pointer border-0 bg-transparent p-0"
                                        >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={safeHref}
                                                alt={doc.title}
                                                onError={() => void retryThumbOnce(doc)}
                                                className="h-11 w-11 rounded-control border border-slate-200 object-cover"
                                            />
                                        </button>
                                    ) : (
                                        <FileText size={18} className="shrink-0 text-primary" aria-hidden="true"/>
                                    )}
                                    <div className="min-w-0">
                                        {canOpen ? (
                                            <button
                                                type="button"
                                                onClick={() => void openDocument(doc, safeHref)}
                                                className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 font-semibold text-slate-900 hover:text-primary"
                                            >
                                                <span className="truncate">{doc.title}</span>
                                                <ExternalLink size={12} aria-hidden="true"/>
                                            </button>
                                        ) : (
                                            <strong className="font-semibold text-slate-900">{doc.title}</strong>
                                        )}
                                        <div className="text-slate-500">
                                            {t(`opsMarketplace.onboarding.documents.types.${doc.documentType}`)}
                                            {doc.documentNumber ? ` · ${doc.documentNumber}` : ''}
                                        </div>
                                        {doc.reviewerNote && (
                                            <div className="mt-0.5 text-amber-800">
                                                {t('opsMarketplace.onboarding.workflow.reviewerNoteLabel', {
                                                    note: doc.reviewerNote,
                                                })}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${statusTone}`}>
                                        {t(`opsMarketplace.onboarding.documents.status.${doc.status}`)}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={isApproved || isDeleting}
                                        title={isApproved ? t('opsMarketplace.onboarding.workflow.approvedLockedHint') : undefined}
                                        onClick={() => onDeleteDocument(doc.id)}
                                        className="inline-flex h-9 w-9 items-center justify-center rounded-control text-slate-400 hover:bg-rose-50 hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                                        aria-label={t('opsMarketplace.common.delete')}
                                    >
                                        <Trash2 size={15} aria-hidden="true"/>
                                    </button>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}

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
