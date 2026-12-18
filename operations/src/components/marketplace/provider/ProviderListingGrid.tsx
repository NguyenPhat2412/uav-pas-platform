'use client';

import {useMemo, useState, type ReactNode} from 'react';
import {
    Boxes,
    Clock,
    Edit3,
    ExternalLink,
    Globe,
    MapPin,
    PauseCircle,
    PlayCircle,
    Search,
    Trash2,
} from 'lucide-react';
import {
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTablePagination,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {resolveListingCoverSrc} from '@/components/marketplace/provider/ProviderListingEditorForm';
import {formatVndCompact, sanitizeMarketplaceText} from '@/forms/marketplace-forms';
import {useI18n} from '@/providers/I18nContext';
import type {ListingModerationStatus, MarketplaceListing} from '@/types/marketplace.types';
import {resolvePortalHref} from '@/utils/auth-entry';

interface ProviderListingGridProps {
    listings: MarketplaceListing[];
    disabled?: boolean;
    headerActions?: ReactNode;
    emptyAction?: ReactNode;
    onEdit: (item: MarketplaceListing) => void;
    onTogglePause: (id: number) => void;
    onDelete: (id: number) => void;
}

const STATUS_OPTIONS: readonly ListingModerationStatus[] = [
    'PUBLISHED',
    'PENDING_REVIEW',
    'DRAFT',
    'PAUSED',
    'REJECTED',
];

function publicListingHref(slug: string): string {
    const customerRoot = resolvePortalHref('/customer').replace(/\/customer$/, '');
    return `${customerRoot}/services/${encodeURIComponent(slug)}`;
}

export function ProviderListingGrid({
    listings,
    disabled = false,
    headerActions,
    emptyAction,
    onEdit,
    onTogglePause,
    onDelete,
}: ProviderListingGridProps) {
    const {t} = useI18n();
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<ListingModerationStatus | 'ALL'>('ALL');
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(10);

    const filtered = useMemo(() => {
        const needle = search.trim().toLowerCase();
        return listings.filter(item => {
            if (statusFilter !== 'ALL' && item.moderationStatus !== statusFilter) return false;
            if (!needle) return true;
            const hay = `${item.title} ${item.summary ?? ''} ${item.province} ${item.equipmentSpecs ?? ''}`.toLowerCase();
            return hay.includes(needle);
        });
    }, [listings, search, statusFilter]);

    const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
    const safePageIndex = Math.min(pageIndex, pageCount - 1);
    const pagedListings = filtered.slice(safePageIndex * pageSize, (safePageIndex + 1) * pageSize);

    return (
        <section className="overflow-visible bg-transparent" aria-label={t('opsMarketplace.listings.myListingsTitle')}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <label className="relative flex min-w-[12.5rem] max-w-sm flex-1 items-center">
                        <Search size={15} className="pointer-events-none absolute left-3 text-slate-400" aria-hidden="true"/>
                        <input
                            type="search"
                            value={search}
                            onChange={e => {
                                setSearch(e.target.value);
                                setPageIndex(0);
                            }}
                            placeholder={t('opsMarketplace.listings.searchPlaceholder')}
                            aria-label={t('opsMarketplace.listings.searchPlaceholder')}
                            className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] pl-9 pr-3 text-[0.8125rem] text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                        />
                    </label>
                    <label className="inline-flex items-center">
                        <span className="sr-only">{t('opsMarketplace.listings.col.channel')}</span>
                        <select
                            aria-label={t('opsMarketplace.listings.col.channel')}
                            value={statusFilter}
                            onChange={e => {
                                setStatusFilter(e.target.value as ListingModerationStatus | 'ALL');
                                setPageIndex(0);
                            }}
                            className="h-9 rounded-control border-0 bg-slate-900/[0.04] px-3 text-xs font-medium text-foreground outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                        >
                            <option value="ALL">{t('opsMarketplace.listings.allStatuses')}</option>
                            {STATUS_OPTIONS.map(status => (
                                <option key={status} value={status}>
                                    {t(`opsMarketplace.listings.status.${status}`)}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
                {headerActions && <div className="flex flex-wrap items-center gap-2">{headerActions}</div>}
            </div>

            <SystemTable
                label={t('opsMarketplace.listings.myListingsTitle')}
                caption={t('opsMarketplace.listings.myListingsTitle')}
                minWidthClass="min-w-[48rem]"
                isEmpty={filtered.length === 0}
                empty={
                    <div className="flex flex-col items-center justify-center gap-2 rounded-panel border border-dashed border-border bg-card px-[1.25rem] py-[2rem] text-center">
                        <Boxes size={22} className="text-slate-400" aria-hidden="true"/>
                        <p className="m-0 max-w-md text-[0.8125rem] text-muted">{t('opsMarketplace.listings.empty')}</p>
                        {listings.length === 0 && emptyAction && (
                            <div className="mt-1 flex flex-wrap justify-center gap-2">{emptyAction}</div>
                        )}
                    </div>
                }
                footer={
                    <SystemTablePagination
                        pageIndex={safePageIndex}
                        pageCount={pageCount}
                        pageSize={pageSize}
                        totalCount={filtered.length}
                        visibleCount={pagedListings.length}
                        onPageChange={setPageIndex}
                        onPageSizeChange={size => {
                            setPageSize(size);
                            setPageIndex(0);
                        }}
                        labels={{
                            showing: t('console.table.showing'),
                            rowsPerPage: t('console.table.rowsPerPage'),
                            previous: t('console.table.previous'),
                            next: t('console.table.next'),
                        }}
                    />
                }
            >
                <SystemTableHead>
                    <tr>
                        <SystemTableTh>{t('opsMarketplace.listings.col.product')}</SystemTableTh>
                        <SystemTableTh>{t('opsMarketplace.listings.col.area')}</SystemTableTh>
                        <SystemTableTh>{t('opsMarketplace.listings.col.price')}</SystemTableTh>
                        <SystemTableTh>{t('opsMarketplace.listings.col.channel')}</SystemTableTh>
                        <SystemTableTh align="right">{t('opsMarketplace.listings.col.actions')}</SystemTableTh>
                    </tr>
                </SystemTableHead>
                <SystemTableBody>
                    {pagedListings.map(item => {
                        const coverSrc = resolveListingCoverSrc(item.coverImageUrl);
                        const isLive = item.moderationStatus === 'PUBLISHED';

                        return (
                            <SystemTableRow key={item.id}>
                                <SystemTableTd className="max-w-[24rem]">
                                    <div className="flex items-start gap-2.5">
                                        {coverSrc ? (
                                            /* eslint-disable-next-line @next/next/no-img-element */
                                            <img
                                                src={coverSrc}
                                                alt={sanitizeMarketplaceText(item.title)}
                                                loading="lazy"
                                                decoding="async"
                                                className="h-10 w-14 shrink-0 rounded-control border border-border object-cover"
                                            />
                                        ) : (
                                            <span className="inline-flex h-10 w-14 shrink-0 items-center justify-center rounded-control border border-border bg-[#fafafa] text-slate-400">
                                                <Boxes size={16} aria-hidden="true"/>
                                            </span>
                                        )}
                                        <div className="min-w-0 flex-1 space-y-0.5">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="line-clamp-1 font-semibold text-foreground">
                                                    {sanitizeMarketplaceText(item.title)}
                                                </span>
                                                <span className="rounded-badge bg-slate-100 px-1.5 py-0.5 text-[0.6875rem] font-medium whitespace-nowrap text-slate-600">
                                                    {t(`opsMarketplace.listings.types.${item.listingType}`)}
                                                </span>
                                            </div>
                                            {item.summary && (
                                                <p className="m-0 line-clamp-1 text-[0.6875rem] text-muted">
                                                    {sanitizeMarketplaceText(item.summary)}
                                                </p>
                                            )}
                                            {item.moderationNote && (
                                                <p className="m-0 line-clamp-1 text-[0.6875rem] text-amber-800">
                                                    {t('opsMarketplace.listings.actions.moderationNote', {
                                                        note: item.moderationNote,
                                                    })}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </SystemTableTd>

                                <SystemTableTd className="whitespace-nowrap text-muted">
                                    <div className="flex flex-col gap-0.5">
                                        <span className="inline-flex items-center gap-1 text-foreground">
                                            <MapPin size={12} className="shrink-0 text-muted" aria-hidden="true"/>
                                            {item.province} · {item.serviceRadiusKm} km
                                        </span>
                                        {item.deliverySlaHours != null && (
                                            <span className="inline-flex items-center gap-1 text-[0.6875rem] text-muted tabular-nums">
                                                <Clock size={11} className="shrink-0" aria-hidden="true"/>
                                                {item.deliverySlaHours}h
                                            </span>
                                        )}
                                    </div>
                                </SystemTableTd>

                                <SystemTableTd className="whitespace-nowrap tabular-nums">
                                    <div className="flex flex-col gap-0.5">
                                        <span>
                                            <strong className="font-semibold text-foreground">
                                                {formatVndCompact(item.basePriceVnd)}
                                            </strong>{' '}
                                            <span className="text-[0.6875rem] text-muted">
                                                / {t(`opsMarketplace.listings.pricing.${item.pricingModel}`)}
                                            </span>
                                        </span>
                                        {Number(item.securityDepositVnd) > 0 && (
                                            <span className="text-[0.6875rem] text-muted">
                                                {t('opsMarketplace.listings.depositLabel')} {formatVndCompact(item.securityDepositVnd)}
                                            </span>
                                        )}
                                    </div>
                                </SystemTableTd>

                                <SystemTableTd className="whitespace-nowrap">
                                    <div className="flex flex-col items-start gap-1">
                                        <div className="flex items-center gap-1.5">
                                            <span
                                                className={`inline-flex items-center rounded-badge px-2 py-0.5 text-[0.6875rem] font-semibold ${
                                                    isLive
                                                        ? 'bg-slate-900 text-white'
                                                        : item.moderationStatus === 'PENDING_REVIEW'
                                                          ? 'bg-amber-100 text-amber-800'
                                                          : item.moderationStatus === 'REJECTED'
                                                            ? 'bg-rose-100 text-danger'
                                                            : 'bg-slate-100 text-slate-700'
                                                }`}
                                            >
                                                {t(`opsMarketplace.listings.status.${item.moderationStatus}`)}
                                            </span>
                                            {isLive && (
                                                <span className="inline-flex items-center gap-1 rounded-badge border border-border bg-[#fafafa] px-1.5 py-0.5 text-[0.6875rem] font-medium text-slate-600">
                                                    <Globe size={11} aria-hidden="true"/>
                                                    {t('opsMarketplace.listings.channelLive')}
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-[0.6875rem] text-muted tabular-nums">
                                            {t('opsMarketplace.listings.actions.bookings', {count: item.bookingCount})}
                                        </span>
                                    </div>
                                </SystemTableTd>

                                <SystemTableTd align="right" className="whitespace-nowrap">
                                    <div className="inline-flex items-center justify-end gap-1">
                                        {isLive && item.slug && (
                                            <a
                                                href={publicListingHref(item.slug)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                aria-label={t('opsMarketplace.listings.actions.viewPublic')}
                                                title={t('opsMarketplace.listings.actions.viewPublic')}
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground"
                                            >
                                                <ExternalLink size={14} aria-hidden="true"/>
                                            </a>
                                        )}
                                        <button
                                            type="button"
                                            disabled={disabled}
                                            onClick={() => onEdit(item)}
                                            aria-label={t('opsMarketplace.listings.actions.edit')}
                                            title={t('opsMarketplace.listings.actions.edit')}
                                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            <Edit3 size={14} aria-hidden="true"/>
                                        </button>
                                        {(item.moderationStatus === 'PUBLISHED' || item.moderationStatus === 'PAUSED') && (
                                            <button
                                                type="button"
                                                disabled={disabled}
                                                onClick={() => onTogglePause(item.id)}
                                                aria-label={isLive ? t('opsMarketplace.listings.actions.pause') : t('opsMarketplace.listings.actions.resume')}
                                                title={isLive ? t('opsMarketplace.listings.actions.pause') : t('opsMarketplace.listings.actions.resume')}
                                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {isLive ? (
                                                    <PauseCircle size={14} aria-hidden="true"/>
                                                ) : (
                                                    <PlayCircle size={14} aria-hidden="true"/>
                                                )}
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            disabled={disabled}
                                            onClick={() => onDelete(item.id)}
                                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-400 transition-colors hover:bg-rose-50 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                                            aria-label={t('opsMarketplace.listings.actions.delete')}
                                            title={t('opsMarketplace.listings.actions.delete')}
                                        >
                                            <Trash2 size={14} aria-hidden="true"/>
                                        </button>
                                    </div>
                                </SystemTableTd>
                            </SystemTableRow>
                        );
                    })}
                </SystemTableBody>
            </SystemTable>
        </section>
    );
}
