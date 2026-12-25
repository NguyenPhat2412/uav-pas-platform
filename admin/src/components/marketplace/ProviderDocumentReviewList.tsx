'use client';

import {useState} from 'react';
import {
    AlertCircle,
    CheckCircle2,
    CircleDashed,
    ClipboardCheck,
    Clock,
    Eye,
    FileCheck2,
    MessageSquareWarning,
} from 'lucide-react';
import {Button} from '@/components/ui';
import {ProviderDocumentThumbnail} from '@/components/marketplace/ProviderDocumentViewer';
import {sanitizeMarketplaceText} from '@/forms/admin-marketplace-form';
import {computeProviderDocumentChecklist, providerDocumentKind} from '@/forms/provider-verification-checklist';
import {DOCUMENTS_WITH_EXPIRY, expiryState} from '@/lib/credential-expiry';
import {useI18n} from '@/providers/I18nContext';
import type {AdminProviderDocument, AdminProviderProfile, ProviderVerificationStatus} from '@/types/marketplace.types';

const CHECKLIST_KEYS = ['identity', 'flight', 'fleet', 'payout'] as const;
const QUICK_REASON_KEYS = ['missingFlight', 'unclearDoc', 'missingFleet', 'bankMismatch'] as const;

export function ProviderDocumentReviewList({
    provider,
    canModerate,
    isModeratingDoc = false,
    isModeratingProvider = false,
    noteValue = '',
    error,
    onNoteChange,
    onOpenDoc,
    onModerateDoc,
    onModerateProvider,
    onAppendReason,
}: {
    provider: AdminProviderProfile;
    canModerate: boolean;
    isModeratingDoc?: boolean;
    isModeratingProvider?: boolean;
    noteValue?: string;
    error?: string;
    onNoteChange?: (val: string) => void;
    onOpenDoc: (doc: AdminProviderDocument) => void;
    onModerateDoc?: (doc: AdminProviderDocument, status: 'APPROVED' | 'REJECTED', reviewerNote?: string, expiresOn?: string) => void;
    onModerateProvider?: (status: ProviderVerificationStatus) => void;
    onAppendReason: (reason: string) => void;
}) {
    const {t, formatDate} = useI18n();
    const docs = provider.documents ?? [];
    const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
    const [expiries, setExpiries] = useState<Record<number, string>>({});
    const [rejecting, setRejecting] = useState<{id: number; reason: string} | null>(null);

    const docTypeLabel = (code: string) => {
        const key = `adminCommerce.marketplace.docType.${code}`;
        const val = t(key);
        return val === key ? code : val;
    };

    const docStatusLabel = (code: string) => {
        const key = `adminCommerce.marketplace.docStatus.${code}`;
        const val = t(key);
        return val === key ? code : val;
    };

    const summary = computeProviderDocumentChecklist(provider.providerType, docs);
    const checkedCount = CHECKLIST_KEYS.filter(k => checkedItems[k]).length;

    const renderDocRow = (
        doc: AdminProviderDocument,
        typeLabel: string,
        isRequired: boolean,
        showTypeCell: boolean,
    ) => {
        const canOpen = Boolean(doc.mediaAssetId || doc.fileUrl);
        const showThumbnail = Boolean(doc.mediaAssetId)
            && providerDocumentKind(doc.contentType, doc.originalFileName ?? doc.fileUrl) === 'image';
        const expiresOn = expiries[doc.id] ?? doc.expiresOn ?? '';
        const needsExpiry = DOCUMENTS_WITH_EXPIRY.has(doc.documentType);
        const expiry = expiryState(doc.expiresOn);
        const upperStatus = (doc.status || 'PENDING').toUpperCase();
        const statusTone =
            upperStatus === 'APPROVED' || upperStatus === 'VERIFIED'
                ? 'bg-slate-900 text-white border-slate-900'
                : upperStatus === 'REJECTED'
                  ? 'bg-[#ab2523] text-white border-[#ab2523]'
                  : 'bg-amber-50 text-amber-800 border-amber-200';
        const rowIcon =
            upperStatus === 'APPROVED' || upperStatus === 'VERIFIED' ? (
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-slate-900" aria-hidden="true"/>
            ) : upperStatus === 'REJECTED' ? (
                <AlertCircle size={14} className="mt-0.5 shrink-0 text-[#ab2523]" aria-hidden="true"/>
            ) : (
                <Clock size={14} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true"/>
            );

        return (
            <div
                key={doc.id}
                className="px-[0.875rem] py-[0.625rem] transition-colors hover:bg-slate-50/70"
            >
                <div className="grid grid-cols-1 items-center gap-[0.625rem] sm:grid-cols-[10.5rem_minmax(0,1fr)_5.75rem_13.25rem]">
                    <div className="flex min-w-0 items-start gap-[0.5rem]">
                        {showTypeCell ? (
                            <>
                                {rowIcon}
                                <div className="min-w-0">
                                    <span className="block text-[0.8125rem] font-semibold leading-snug text-foreground">
                                        {typeLabel}
                                    </span>
                                    <span
                                        className={`mt-[0.125rem] inline-block text-[0.6875rem] font-medium ${
                                            isRequired ? 'text-[#ab2523]' : 'text-muted'
                                        }`}
                                    >
                                        {isRequired
                                            ? t('adminCommerce.marketplace.providers.docRequiredTag')
                                            : t('adminCommerce.marketplace.providers.docConditionalTag')}
                                    </span>
                                </div>
                            </>
                        ) : (
                            <span className="pl-[1.375rem] text-[0.6875rem] text-muted">↳</span>
                        )}
                    </div>

                    <div className="min-w-0 space-y-[0.125rem]">
                        <strong className="block truncate text-[0.8125rem] font-medium text-foreground">
                            {sanitizeMarketplaceText(doc.title)}
                        </strong>
                        <div className="flex flex-wrap items-center gap-x-[0.625rem] gap-y-[0.125rem] text-[0.6875rem] text-muted">
                            <span className="font-mono">
                                {doc.documentNumber
                                    ? t('adminCommerce.marketplace.providers.docNumber', {num: doc.documentNumber})
                                    : t('adminCommerce.marketplace.providers.docNoNumber')}
                            </span>
                            {(expiry || needsExpiry) && (
                                <span className={expiry === 'OK' ? 'tabular-nums' : 'font-semibold text-[#ab2523] tabular-nums'}>
                                    {t(`adminCommerce.marketplace.providers.docExpiry.${expiry ?? 'MISSING'}`, {
                                        date: doc.expiresOn ? formatDate(doc.expiresOn, {dateStyle: 'medium'}) : '',
                                    })}
                                </span>
                            )}
                            {doc.createdAt && (
                                <span className="tabular-nums">
                                    {t('adminCommerce.marketplace.providers.docSubmittedAt', {
                                        at: formatDate(doc.createdAt),
                                    })}
                                </span>
                            )}
                        </div>
                        {doc.reviewerNote && (
                            <p className="m-0 mt-[0.25rem] flex items-start gap-[0.25rem] text-[0.75rem] text-amber-800">
                                <MessageSquareWarning size={12} className="mt-0.5 shrink-0" aria-hidden="true"/>
                                <span>
                                    {t('adminCommerce.marketplace.providers.docReviewerNote', {
                                        note: doc.reviewerNote,
                                    })}
                                </span>
                            </p>
                        )}
                    </div>

                    <div className="flex items-center sm:justify-start">
                        <span className={`inline-flex items-center rounded-badge border px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold whitespace-nowrap ${statusTone}`}>
                            {docStatusLabel(doc.status)}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-[0.375rem]">
                        {canOpen ? (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => onOpenDoc(doc)}
                                aria-label={t('adminCommerce.marketplace.providers.docDownloadBtn')}
                                title={t('adminCommerce.marketplace.providers.docDownloadBtn')}
                                className="h-[1.875rem] w-[1.875rem] shrink-0 px-0"
                            >
                                <Eye size={13} aria-hidden="true"/>
                            </Button>
                        ) : (
                            <span className="px-[0.25rem] text-[0.6875rem] text-muted whitespace-nowrap">
                                {t('adminCommerce.marketplace.providers.docNoLink')}
                            </span>
                        )}
                        {canModerate && onModerateDoc && (needsExpiry || doc.expiresOn) && upperStatus !== 'REJECTED' && (
                            <input
                                type="date"
                                aria-label={t('adminCommerce.marketplace.providers.docExpiryAria', {title: doc.title})}
                                title={t('adminCommerce.marketplace.providers.docExpiryAria', {title: doc.title})}
                                value={expiresOn}
                                disabled={isModeratingDoc}
                                onChange={e => setExpiries(prev => ({...prev, [doc.id]: e.target.value}))}
                                className="h-[1.875rem] rounded-control border border-border-input bg-card px-[0.5rem] text-[0.75rem] text-foreground outline-none focus:border-[#ab2523]"
                            />
                        )}
                        {canModerate && onModerateDoc && (upperStatus !== 'APPROVED' || (expiresOn && expiresOn !== doc.expiresOn)) && (
                            <Button
                                type="button"
                                size="sm"
                                disabled={isModeratingDoc || (needsExpiry && !expiresOn)}
                                onClick={() => onModerateDoc(doc, 'APPROVED', undefined, expiresOn || undefined)}
                                className="whitespace-nowrap"
                            >
                                {upperStatus === 'APPROVED' ? t('adminCommerce.marketplace.providers.docExpirySave') : docStatusLabel('APPROVED')}
                            </Button>
                        )}
                        {canModerate && onModerateDoc && upperStatus !== 'REJECTED' && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isModeratingDoc}
                                onClick={() => setRejecting({id: doc.id, reason: ''})}
                                className="whitespace-nowrap"
                            >
                                {docStatusLabel('REJECTED')}
                            </Button>
                        )}
                    </div>
                </div>

                {showThumbnail && (
                    <div className="mt-[0.5rem] sm:pl-[11.125rem]">
                        <ProviderDocumentThumbnail providerId={provider.id} doc={doc} onOpen={() => onOpenDoc(doc)}/>
                    </div>
                )}

                {rejecting?.id === doc.id && onModerateDoc && (
                    <div className="mt-[0.625rem] space-y-[0.5rem] rounded-control border border-[#ab2523]/30 bg-[#fdf2f2] p-[0.75rem]">
                        <label className="block space-y-[0.25rem] text-[0.75rem] font-semibold text-foreground">
                            <span className="block">{t('adminCommerce.marketplace.providers.docRejectReasonLabel')}</span>
                            <textarea
                                rows={2}
                                required
                                autoFocus
                                value={rejecting.reason}
                                onChange={e => setRejecting({id: doc.id, reason: e.target.value})}
                                placeholder={t('adminCommerce.marketplace.providers.docRejectReasonPlaceholder')}
                                className="w-full rounded-control border border-border-input bg-card px-[0.75rem] py-[0.5rem] text-[0.8125rem] font-normal text-foreground outline-none focus:border-[#ab2523] focus:ring-2 focus:ring-[#ab2523]/15"
                            />
                        </label>
                        <div className="flex flex-wrap justify-end gap-[0.375rem]">
                            <Button type="button" size="sm" variant="ghost" onClick={() => setRejecting(null)}>
                                {t('adminCommerce.marketplace.providers.docRejectCancel')}
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="danger"
                                disabled={isModeratingDoc || !rejecting.reason.trim()}
                                onClick={() => {
                                    onModerateDoc(doc, 'REJECTED', rejecting.reason.trim());
                                    setRejecting(null);
                                }}
                            >
                                {t('adminCommerce.marketplace.providers.docRejectConfirm')}
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    const visibleItems = summary.items.filter(item => !(item.level === 'NOT_APPLICABLE' && !item.uploaded));

    return (
        <div className="flex flex-col gap-[1rem]">
            {error && (
                <div
                    role="alert"
                    className="flex items-start gap-[0.5rem] rounded-control border border-[#ab2523]/25 bg-[#fdf2f2] px-[0.75rem] py-[0.5rem] text-[0.75rem] font-medium text-[#8c1715]"
                >
                    <AlertCircle size={14} className="mt-0.5 shrink-0 text-[#ab2523]" aria-hidden="true"/>
                    <span>{error}</span>
                </div>
            )}

            <section className="flex flex-col gap-[0.625rem]">
                <div className="flex flex-wrap items-center justify-between gap-[0.5rem]">
                    <h3 className="m-0 flex items-center gap-[0.5rem] text-[0.875rem] font-semibold text-foreground">
                        <FileCheck2 size={15} className="text-[#ab2523]" aria-hidden="true"/>
                        {t('adminCommerce.marketplace.providers.docCoverageTitle', {
                            done: summary.requiredUploaded,
                            total: summary.requiredTotal,
                        })}
                    </h3>
                    <div className="flex flex-wrap items-center gap-[0.375rem] text-[0.6875rem] tabular-nums">
                        <span className="rounded-badge bg-slate-900 px-[0.5rem] py-[0.125rem] font-semibold text-white">
                            {t('adminCommerce.marketplace.docStatus.APPROVED')}: {summary.approvedCount}
                        </span>
                        <span
                            className={`rounded-badge border px-[0.5rem] py-[0.125rem] font-semibold ${
                                summary.pendingCount > 0
                                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                                    : 'border-border bg-slate-100 text-muted'
                            }`}
                        >
                            {t('adminCommerce.marketplace.docStatus.PENDING')}: {summary.pendingCount}
                        </span>
                        {summary.rejectedCount > 0 && (
                            <span className="rounded-badge bg-[#ab2523] px-[0.5rem] py-[0.125rem] font-semibold text-white">
                                {t('adminCommerce.marketplace.docStatus.REJECTED')}: {summary.rejectedCount}
                            </span>
                        )}
                    </div>
                </div>

                <div className="overflow-hidden rounded-panel border border-border bg-card">
                    <div className="hidden grid-cols-[10.5rem_minmax(0,1fr)_5.75rem_13.25rem] items-center gap-[0.625rem] border-b border-border bg-slate-50/80 px-[0.875rem] py-[0.5rem] text-[0.6875rem] font-semibold text-muted sm:grid">
                        <span>{t('adminCommerce.marketplace.providers.docCol.type')}</span>
                        <span>{t('adminCommerce.marketplace.providers.docCol.document')}</span>
                        <span>{t('adminCommerce.marketplace.providers.docCol.status')}</span>
                        <span className="text-right">{t('adminCommerce.marketplace.providers.docCol.actions')}</span>
                    </div>

                    <div className="divide-y divide-border/70">
                        {visibleItems.map(item => {
                            const label = docTypeLabel(item.requirement.code);
                            const isRequired = item.level === 'REQUIRED';

                            if (item.documents.length > 0) {
                                return item.documents.map((doc, idx) =>
                                    renderDocRow(doc, label, isRequired, idx === 0),
                                );
                            }

                            return (
                                <div
                                    key={item.requirement.code}
                                    className={`grid grid-cols-1 items-center gap-[0.625rem] px-[0.875rem] py-[0.625rem] sm:grid-cols-[10.5rem_minmax(0,1fr)_5.75rem_13.25rem] ${
                                        isRequired ? 'bg-[#fdf2f2]/45' : ''
                                    }`}
                                >
                                    <div className="flex min-w-0 items-start gap-[0.5rem]">
                                        <CircleDashed
                                            size={14}
                                            className={`mt-0.5 shrink-0 ${isRequired ? 'text-[#ab2523]' : 'text-slate-400'}`}
                                            aria-hidden="true"
                                        />
                                        <div className="min-w-0">
                                            <span className="block text-[0.8125rem] font-semibold leading-snug text-foreground">
                                                {label}
                                            </span>
                                            <span
                                                className={`mt-[0.125rem] inline-block text-[0.6875rem] font-medium ${
                                                    isRequired ? 'text-[#ab2523]' : 'text-muted'
                                                }`}
                                            >
                                                {isRequired
                                                    ? t('adminCommerce.marketplace.providers.docRequiredTag')
                                                    : t('adminCommerce.marketplace.providers.docConditionalTag')}
                                            </span>
                                        </div>
                                    </div>

                                    <span className="text-[0.75rem] italic text-muted">
                                        {t('adminCommerce.marketplace.providers.docMissingHint')}
                                    </span>

                                    <div>
                                        <span
                                            className={`inline-flex items-center rounded-badge border px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold whitespace-nowrap ${
                                                isRequired
                                                    ? 'border-[#ab2523]/30 bg-[#fdf2f2] text-[#ab2523]'
                                                    : 'border-border bg-slate-100 text-muted'
                                            }`}
                                        >
                                            {t('adminCommerce.marketplace.providers.docMissingHint')}
                                        </span>
                                    </div>

                                    <div className="flex justify-end">
                                        {canModerate && isRequired && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onAppendReason(
                                                        t('adminCommerce.marketplace.providers.docMissingReasonText', {
                                                            doc: label,
                                                        }),
                                                    )
                                                }
                                                className="cursor-pointer rounded-control border border-[#ab2523]/30 bg-card px-[0.5rem] py-[0.25rem] text-[0.6875rem] font-semibold text-[#ab2523] transition-colors hover:bg-[#fdf2f2]"
                                            >
                                                {t('adminCommerce.marketplace.providers.docAppendMissing')}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}

                        {summary.otherDocuments.map((doc, idx) =>
                            renderDocRow(doc, t('adminCommerce.marketplace.docType.OTHER'), false, idx === 0),
                        )}
                    </div>
                </div>
            </section>

            {canModerate && (
                <section className="flex flex-col gap-[0.875rem] pt-[0.25rem]">
                    <div className="flex items-center justify-between gap-[0.5rem]">
                        <h4 className="m-0 flex items-center gap-[0.375rem] text-[0.75rem] font-semibold text-foreground">
                            <ClipboardCheck size={14} className="text-[#ab2523]" aria-hidden="true"/>
                            {t('adminCommerce.marketplace.providers.checklistTitle', {
                                checked: checkedCount,
                                total: CHECKLIST_KEYS.length,
                            })}
                        </h4>
                    </div>
                    <ul className="m-0 grid list-none grid-cols-1 gap-[0.25rem] p-0 sm:grid-cols-2">
                        {CHECKLIST_KEYS.map(key => {
                            const checked = Boolean(checkedItems[key]);
                            return (
                                <li key={key}>
                                    <label className="flex cursor-pointer items-start gap-[0.5rem] rounded-control px-[0.25rem] py-[0.25rem] text-[0.75rem] transition-colors hover:bg-slate-900/[0.03]">
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() =>
                                                setCheckedItems(prev => ({...prev, [key]: !prev[key]}))
                                            }
                                            className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#ab2523]"
                                        />
                                        <span className={checked ? 'font-medium text-foreground' : 'text-muted'}>
                                            {t(`adminCommerce.marketplace.providers.checklistItems.${key}`)}
                                        </span>
                                    </label>
                                </li>
                            );
                        })}
                    </ul>
                    <div className="flex flex-col gap-[0.375rem]">
                        <p className="m-0 text-[0.6875rem] font-semibold text-muted">
                            {t('adminCommerce.marketplace.providers.quickReasonsLabel')}
                        </p>
                        <div className="flex flex-wrap gap-[0.375rem]">
                            {QUICK_REASON_KEYS.map(reasonKey => {
                                const text = t(`adminCommerce.marketplace.providers.quickReasons.${reasonKey}`);
                                return (
                                    <button
                                        key={reasonKey}
                                        type="button"
                                        onClick={() => onAppendReason(text)}
                                        className="cursor-pointer rounded-control bg-slate-900/[0.04] px-[0.5rem] py-[0.25rem] text-[0.6875rem] font-medium text-foreground transition-colors hover:bg-[#fdf2f2] hover:text-[#ab2523]"
                                    >
                                        + {text}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                    {onNoteChange && (
                        <div className="flex flex-col gap-[0.5rem]">
                            <label className="flex flex-col gap-[0.25rem] text-[0.75rem] font-semibold text-foreground">
                                <span className="block">{t('adminCommerce.marketplace.providers.noteLabel')}</span>
                                <textarea
                                    rows={3}
                                    value={noteValue}
                                    onChange={e => onNoteChange(e.target.value)}
                                    placeholder={t('adminCommerce.marketplace.providers.notePlaceholder')}
                                    className="w-full rounded-control border border-border-input bg-card px-[0.75rem] py-[0.5rem] text-[0.8125rem] font-normal text-foreground outline-none transition-colors focus:border-[#ab2523] focus:ring-2 focus:ring-[#ab2523]/15"
                                />
                            </label>
                            {onModerateProvider && provider.verificationStatus !== 'DRAFT' && (
                                <div className="flex justify-end">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="danger"
                                        disabled={isModeratingProvider || !noteValue.trim()}
                                        onClick={() => onModerateProvider('REJECTED')}
                                    >
                                        {t('adminCommerce.marketplace.providers.requestRevisionBtn')}
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}
