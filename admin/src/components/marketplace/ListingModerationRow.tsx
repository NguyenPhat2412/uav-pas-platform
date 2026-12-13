'use client';

import {
    Boxes,
    CheckCircle2,
    Eye,
    MapPin,
    PauseCircle,
    Sparkles,
    Store,
    XCircle,
} from 'lucide-react';
import {Button} from '@/components/ui';
import {
    formatMarketplaceVnd,
    LISTING_MODERATION_ACTIONS,
    sanitizeMarketplaceText,
} from '@/forms/admin-marketplace-form';
import {useI18n} from '@/providers/I18nContext';
import type {AdminMarketplaceListing, ListingModerationStatus} from '@/types/marketplace.types';

/** Only the moves the backend accepts from the listing's status, plus the backend/validation error for it. */
export function ListingModerationActions({
    status,
    featuredChanged,
    isPending,
    compact = false,
    error,
    onModerate,
}: {
    status: ListingModerationStatus;
    featuredChanged: boolean;
    isPending: boolean;
    compact?: boolean;
    error?: string;
    onModerate: (status: ListingModerationStatus) => void;
}) {
    const {t} = useI18n();
    const actions = LISTING_MODERATION_ACTIONS[status] ?? [];
    const featuredLabel = t('adminCommerce.marketplace.listings.saveFeaturedBtn');
    const publishLabel = t(status === 'PAUSED'
        ? 'adminCommerce.marketplace.listings.reopenBtn'
        : 'adminCommerce.marketplace.listings.publishBtn');
    const pauseLabel = t('adminCommerce.marketplace.listings.pauseBtn');
    const rejectLabel = t('adminCommerce.marketplace.listings.rejectBtn');
    const iconCls = compact ? 'relative h-8 w-8 shrink-0 px-0' : 'whitespace-nowrap';

    return (
        <div className="grid justify-items-end gap-1.5">
            <div className="flex items-center justify-end gap-1.5">
                {status === 'PUBLISHED' && (
                    <Button
                        type="button"
                        size="sm"
                        variant={compact ? 'ghost' : 'outline'}
                        disabled={isPending || !featuredChanged}
                        leftIcon={compact ? undefined : <Sparkles size={14} aria-hidden="true"/>}
                        aria-label={featuredLabel}
                        title={featuredLabel}
                        onClick={() => onModerate('PUBLISHED')}
                        className={compact ? 'relative h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground' : iconCls}
                    >
                        {compact ? <><Sparkles size={14} aria-hidden="true"/><span className="sr-only">{featuredLabel}</span></> : featuredLabel}
                    </Button>
                )}
                {actions.includes('PUBLISHED') && (
                    <Button
                        type="button"
                        size="sm"
                        disabled={isPending}
                        leftIcon={compact ? undefined : <CheckCircle2 size={14} aria-hidden="true"/>}
                        aria-label={publishLabel}
                        title={publishLabel}
                        onClick={() => onModerate('PUBLISHED')}
                        className={iconCls}
                    >
                        {compact ? <><CheckCircle2 size={14} aria-hidden="true"/><span className="sr-only">{publishLabel}</span></> : publishLabel}
                    </Button>
                )}
                {actions.includes('PAUSED') && (
                    <Button
                        type="button"
                        size="sm"
                        variant={compact ? 'ghost' : 'outline'}
                        disabled={isPending}
                        leftIcon={compact ? undefined : <PauseCircle size={14} aria-hidden="true"/>}
                        aria-label={pauseLabel}
                        title={pauseLabel}
                        onClick={() => onModerate('PAUSED')}
                        className={compact ? 'relative h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground' : iconCls}
                    >
                        {compact ? <><PauseCircle size={14} aria-hidden="true"/><span className="sr-only">{pauseLabel}</span></> : pauseLabel}
                    </Button>
                )}
                {actions.includes('REJECTED') && (
                    <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        disabled={isPending}
                        leftIcon={compact ? undefined : <XCircle size={14} aria-hidden="true"/>}
                        aria-label={rejectLabel}
                        title={rejectLabel}
                        onClick={() => onModerate('REJECTED')}
                        className={iconCls}
                    >
                        {compact ? <><XCircle size={14} aria-hidden="true"/><span className="sr-only">{rejectLabel}</span></> : rejectLabel}
                    </Button>
                )}
            </div>
            {error && <p role="alert" className="m-0 text-[11px] font-semibold text-danger">{error}</p>}
        </div>
    );
}

/** Compact single-row table representation of a listing; full moderation details live in ListingModerationDrawer. */
export function ListingModerationRow({
    item,
    isFeatured,
    canModerate,
    isPending,
    error,
    onInspect,
    onModerate,
}: {
    item: AdminMarketplaceListing;
    noteValue: string;
    isFeatured: boolean;
    canModerate: boolean;
    isPending: boolean;
    error?: string;
    onNoteChange: (val: string) => void;
    onFeaturedChange: (val: boolean) => void;
    onInspect: () => void;
    onModerate: (status: ListingModerationStatus) => void;
}) {
    const {t} = useI18n();
    const hasCover = Boolean(item.coverImageUrl && /^https?:\/\/|^\//i.test(item.coverImageUrl));
    const inspectLabel = t('adminCommerce.marketplace.listings.inspectBtn');
    const hasActions = canModerate && (LISTING_MODERATION_ACTIONS[item.moderationStatus]?.length ?? 0) > 0;

    return (
        <tr className="border-b border-border/70 align-middle transition-colors hover:bg-slate-900/[0.03]">
            <td className="py-2.5 pr-3 pl-1">
                <div className="flex min-w-0 items-center gap-2.5">
                    <div className="hidden h-8 w-11 shrink-0 overflow-hidden rounded-control border border-border bg-[var(--uav-color-primary-light)] sm:flex sm:items-center sm:justify-center">
                        {hasCover && item.coverImageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.coverImageUrl} alt={item.title} className="h-full w-full object-cover"/>
                        ) : (
                            <Boxes size={15} className="text-primary" aria-hidden="true"/>
                        )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                        <button
                            type="button"
                            onClick={onInspect}
                            className="block max-w-xs truncate text-left text-[13px] font-semibold text-on-surface hover:text-primary cursor-pointer"
                        >
                            {sanitizeMarketplaceText(item.title)}
                        </button>
                        <span className="inline-block rounded-badge bg-surface-container-low px-1.5 py-0.5 text-[10.5px] font-medium text-muted">
                            {t(`adminCommerce.marketplace.listingType.${item.listingType}`)}
                        </span>
                    </div>
                </div>
            </td>
            <td className="px-3 py-2.5">
                <div className="space-y-0.5 text-xs">
                    <div className="inline-flex max-w-44 items-center gap-1 font-medium text-on-surface">
                        <Store size={12} className="shrink-0 text-muted" aria-hidden="true"/>
                        <span className="truncate">{sanitizeMarketplaceText(item.providerDisplayName)}</span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-muted tabular-nums">
                        <MapPin size={11} aria-hidden="true"/>
                        <span>{item.province || '—'} · {item.bookingCount} đơn</span>
                    </div>
                </div>
            </td>
            <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
                <strong className="block text-[13px] font-bold text-primary">
                    {formatMarketplaceVnd(Number(item.basePriceVnd))}
                </strong>
                <span className="text-[11px] text-muted">
                    {t(`adminCommerce.marketplace.pricingModel.${item.pricingModel}`)}
                </span>
            </td>
            <td className="px-3 py-2.5 whitespace-nowrap">
                <span
                    className={`rounded-badge px-2 py-0.5 text-[11.5px] font-semibold ${
                        item.moderationStatus === 'PUBLISHED'
                            ? 'bg-slate-900 text-white'
                            : item.moderationStatus === 'PENDING_REVIEW'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-danger'
                    }`}
                >
                    {t(`adminCommerce.marketplace.listingStatus.${item.moderationStatus}`)}
                </span>
            </td>
            <td className="px-4 py-2.5 text-right">
                <div className="flex items-center justify-end gap-1.5">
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
                        <ListingModerationActions
                            status={item.moderationStatus}
                            featuredChanged={isFeatured !== Boolean(item.featured)}
                            isPending={isPending}
                            compact
                            error={error}
                            onModerate={onModerate}
                        />
                    ) : canModerate ? (
                        <span className="sr-only">{t('adminCommerce.marketplace.listings.awaitingResubmit')}</span>
                    ) : null}
                </div>
            </td>
        </tr>
    );
}
