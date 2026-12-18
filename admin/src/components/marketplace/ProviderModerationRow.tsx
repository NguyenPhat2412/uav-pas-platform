'use client';

import {CheckCircle2, Eye, MapPin, PauseCircle, Star, XCircle} from 'lucide-react';
import {Button, SystemTableRow, SystemTableTd} from '@/components/ui';
import {PROVIDER_MODERATION_ACTIONS, sanitizeMarketplaceText} from '@/forms/admin-marketplace-form';
import {computeProviderDocumentChecklist} from '@/forms/provider-verification-checklist';
import {useI18n} from '@/providers/I18nContext';
import type {
    AdminProviderDocument,
    AdminProviderProfile,
    ProviderVerificationStatus,
} from '@/types/marketplace.types';

/** Only the moves the backend accepts from the provider's verification status, plus the error for it. */
export function ProviderModerationActions({
    status,
    rejectLabelKey,
    isPending,
    verifyDisabled = false,
    compact = false,
    error,
    onModerate,
}: {
    status: ProviderVerificationStatus;
    rejectLabelKey: string;
    isPending: boolean;
    /** Set by the KYC drawer while required documents or bank info are missing (backend would 409). */
    verifyDisabled?: boolean;
    compact?: boolean;
    error?: string;
    onModerate: (status: ProviderVerificationStatus) => void;
}) {
    const {t} = useI18n();
    const actions = PROVIDER_MODERATION_ACTIONS[status] ?? [];
    const approveLabel = t(status === 'SUSPENDED'
        ? 'adminCommerce.marketplace.providers.unsuspendBtn'
        : 'adminCommerce.marketplace.providers.approveBtn');
    const rejectLabel = t(rejectLabelKey);
    const suspendLabel = t('adminCommerce.marketplace.providers.suspendBtn');
    const iconCls = compact ? 'relative h-8 w-8 shrink-0 px-0' : 'whitespace-nowrap';

    return (
        <div className={compact ? 'inline-flex items-center justify-end gap-1.5' : 'grid justify-items-end gap-1.5'}>
            <div className="flex items-center justify-end gap-1.5">
                {actions.includes('VERIFIED') && (
                    <Button
                        type="button"
                        size="sm"
                        disabled={isPending || verifyDisabled}
                        leftIcon={compact ? undefined : <CheckCircle2 size={14} aria-hidden="true"/>}
                        aria-label={approveLabel}
                        title={approveLabel}
                        onClick={() => onModerate('VERIFIED')}
                        className={iconCls}
                    >
                        {compact ? <><CheckCircle2 size={14} aria-hidden="true"/><span className="sr-only">{approveLabel}</span></> : approveLabel}
                    </Button>
                )}
                {actions.includes('REJECTED') && (
                    <Button
                        type="button"
                        size="sm"
                        variant={compact ? 'ghost' : 'outline'}
                        disabled={isPending}
                        leftIcon={compact ? undefined : <XCircle size={14} aria-hidden="true"/>}
                        aria-label={rejectLabel}
                        title={rejectLabel}
                        onClick={() => onModerate('REJECTED')}
                        className={compact ? 'relative h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground' : iconCls}
                    >
                        {compact ? <><XCircle size={14} aria-hidden="true"/><span className="sr-only">{rejectLabel}</span></> : rejectLabel}
                    </Button>
                )}
                {actions.includes('SUSPENDED') && (
                    <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        disabled={isPending}
                        leftIcon={compact ? undefined : <PauseCircle size={14} aria-hidden="true"/>}
                        aria-label={suspendLabel}
                        title={suspendLabel}
                        onClick={() => onModerate('SUSPENDED')}
                        className={iconCls}
                    >
                        {compact ? <><PauseCircle size={14} aria-hidden="true"/><span className="sr-only">{suspendLabel}</span></> : suspendLabel}
                    </Button>
                )}
            </div>
            {!compact && error && <p role="alert" className="m-0 text-[0.6875rem] font-semibold text-danger">{error}</p>}
        </div>
    );
}

/** Compact single-row table representation of a provider; full KYC review opens in ProviderKycDrawer. */
export function ProviderModerationRow({
    provider,
    defaultFeePct,
    canModerate,
    isPending,
    error,
    onInspect,
    onModerate,
}: {
    provider: AdminProviderProfile;
    defaultFeePct: string;
    noteValue: string;
    feeValue: string;
    canModerate: boolean;
    isPending: boolean;
    error?: string;
    onNoteChange: (val: string) => void;
    onFeeChange: (val: string) => void;
    onInspect: () => void;
    onOpenDoc: (doc: AdminProviderDocument) => void;
    onModerate: (status: ProviderVerificationStatus) => void;
}) {
    const {t} = useI18n();
    const docs = provider.documents ?? [];
    const checklist = computeProviderDocumentChecklist(provider.providerType, docs);
    const feeDisplay =
        provider.commissionRateOverride != null
            ? `${(Number(provider.commissionRateOverride) * 100).toFixed(1)}%`
            : t('adminCommerce.marketplace.providers.defaultFee', {pct: defaultFeePct});
    const inspectLabel = t('adminCommerce.marketplace.providers.viewDocs', {count: docs.length});
    const hasActions = canModerate && (PROVIDER_MODERATION_ACTIONS[provider.verificationStatus]?.length ?? 0) > 0;

    return (
        <SystemTableRow>
            <SystemTableTd>
                <div className="min-w-0 space-y-0.5">
                    <button
                        type="button"
                        onClick={onInspect}
                        className="block max-w-xs truncate text-left text-[0.8125rem] font-semibold text-on-surface hover:text-primary cursor-pointer"
                    >
                        {sanitizeMarketplaceText(provider.displayName)}
                    </button>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[0.7188rem] text-muted tabular-nums">
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <MapPin size={12} aria-hidden="true"/>
                            {provider.province || '—'} · {t('adminCommerce.marketplace.providers.radiusKm', {km: provider.serviceRadiusKm ?? 0})}
                        </span>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <Star size={12} className="text-amber-500" aria-hidden="true"/>
                            {Number(provider.ratingAvg ?? 0).toFixed(1)} · {provider.completedMissionsCount ?? 0}
                        </span>
                        {provider.taxOrIdNumber && (
                            <span className="font-mono text-[0.6875rem] whitespace-nowrap">{provider.taxOrIdNumber}</span>
                        )}
                    </div>
                    {provider.reviewNote && (provider.verificationStatus === 'REJECTED' || provider.verificationStatus === 'SUSPENDED') && (
                        <p className="m-0 max-w-sm truncate text-[0.6875rem] text-danger">
                            {sanitizeMarketplaceText(provider.reviewNote)}
                        </p>
                    )}
                    {error && (
                        <p role="alert" className="m-0 max-w-sm text-[0.6875rem] font-semibold text-danger">
                            {error}
                        </p>
                    )}
                </div>
            </SystemTableTd>
            <SystemTableTd className="whitespace-nowrap">
                <span className="rounded-badge bg-surface-container-low px-2 py-0.5 text-[0.7188rem] font-medium text-on-surface">
                    {t(`adminCommerce.marketplace.providerType.${provider.providerType}`)}
                </span>
            </SystemTableTd>
            <SystemTableTd className="whitespace-nowrap">
                <span
                    className={`rounded-badge px-2 py-0.5 text-[0.7188rem] font-semibold ${
                        provider.verificationStatus === 'VERIFIED'
                            ? 'bg-slate-900 text-white'
                            : provider.verificationStatus === 'PENDING_REVIEW'
                              ? 'bg-amber-100 text-amber-800'
                              : provider.verificationStatus === 'DRAFT'
                                ? 'bg-slate-100 text-slate-700'
                                : 'bg-rose-100 text-danger'
                    }`}
                >
                    {t(`adminCommerce.marketplace.providerStatus.${provider.verificationStatus}`)}
                </span>
            </SystemTableTd>
            <SystemTableTd className="whitespace-nowrap tabular-nums">
                <span
                    className={`rounded-badge px-2 py-0.5 text-[0.6875rem] font-semibold ${
                        checklist.requiredMissing.length === 0
                            ? 'bg-slate-900 text-white'
                            : 'bg-amber-50 text-amber-800'
                    }`}
                >
                    {t('adminCommerce.marketplace.providers.completenessChip', {
                        uploaded: checklist.requiredUploaded,
                        total: checklist.requiredTotal,
                    })}
                </span>
            </SystemTableTd>
            <SystemTableTd className="font-semibold whitespace-nowrap text-on-surface tabular-nums">
                {feeDisplay}
            </SystemTableTd>
            <SystemTableTd align="right" className="whitespace-nowrap">
                <div className="inline-flex items-center justify-end gap-1.5">
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={inspectLabel}
                        title={inspectLabel}
                        onClick={onInspect}
                        className="relative h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                    >
                        <Eye size={14} aria-hidden="true"/>
                        <span className="sr-only">{inspectLabel}</span>
                    </Button>
                    {hasActions ? (
                        <ProviderModerationActions
                            status={provider.verificationStatus}
                            rejectLabelKey="adminCommerce.marketplace.providers.rejectBtn"
                            isPending={isPending}
                            compact
                            error={error}
                            onModerate={onModerate}
                        />
                    ) : canModerate ? (
                        <span className="sr-only">{t('adminCommerce.marketplace.providers.awaitingResubmit')}</span>
                    ) : null}
                </div>
            </SystemTableTd>
        </SystemTableRow>
    );
}
