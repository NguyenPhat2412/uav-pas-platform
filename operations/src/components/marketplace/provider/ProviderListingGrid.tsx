'use client';

import {Boxes, Clock, Edit3, MapPin, PauseCircle, PlayCircle, Trash2} from 'lucide-react';
import {formatVndCompact, sanitizeMarketplaceText} from '@/forms/marketplace-forms';
import {useI18n} from '@/providers/I18nContext';
import type {MarketplaceListing} from '@/types/marketplace.types';

interface ProviderListingGridProps {
    listings: MarketplaceListing[];
    disabled?: boolean;
    onEdit: (item: MarketplaceListing) => void;
    onTogglePause: (id: number) => void;
    onDelete: (id: number) => void;
}

export function ProviderListingGrid({
    listings,
    disabled = false,
    onEdit,
    onTogglePause,
    onDelete,
}: ProviderListingGridProps) {
    const {t} = useI18n();

    return (
        <section className="space-y-3">
            <div className="flex items-center justify-between">
                <h2 className="m-0 text-base font-semibold text-slate-900">
                    {t('opsMarketplace.listings.myListingsTitle')} ({listings.length})
                </h2>
            </div>

            {listings.length === 0 ? (
                <div className="rounded-panel border border-dashed border-border bg-card/60 px-[1.25rem] py-[1.75rem] text-center">
                    <Boxes size={22} className="mx-auto text-slate-400" aria-hidden="true"/>
                    <p className="m-0 mt-[0.5rem] text-[0.8125rem] text-muted">{t('opsMarketplace.listings.empty')}</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-[0.75rem] md:grid-cols-2">
                    {listings.map(item => (
                        <article
                            key={item.id}
                            className="flex flex-col justify-between rounded-panel border border-border bg-card p-[1rem]"
                        >
                            <div className="space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="rounded-badge bg-slate-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-slate-700">
                                        {t(`opsMarketplace.listings.types.${item.listingType}`)}
                                    </span>
                                    <span
                                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
                                            item.moderationStatus === 'PUBLISHED'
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
                                </div>

                                <h3 className="m-0 line-clamp-2 text-base font-semibold text-slate-900">
                                    {sanitizeMarketplaceText(item.title)}
                                </h3>

                                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                        <MapPin size={13} className="text-primary" aria-hidden="true"/>
                                        {item.province} · {item.serviceRadiusKm} km
                                    </span>
                                    {item.deliverySlaHours != null && (
                                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                            <Clock size={13} aria-hidden="true"/>
                                            {item.deliverySlaHours}h
                                        </span>
                                    )}
                                    <span className="whitespace-nowrap">
                                        {t('opsMarketplace.listings.actions.bookings', {count: item.bookingCount})}
                                    </span>
                                </div>

                                {item.moderationNote && (
                                    <p className="m-0 rounded-panel bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                                        {t('opsMarketplace.listings.actions.moderationNote', {
                                            note: item.moderationNote,
                                        })}
                                    </p>
                                )}
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <strong className="text-base font-bold text-primary tabular-nums">
                                        {formatVndCompact(item.basePriceVnd)}
                                    </strong>
                                    <span className="text-xs text-slate-500">
                                        / {t(`opsMarketplace.listings.pricing.${item.pricingModel}`)}
                                    </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                        type="button"
                                        disabled={disabled}
                                        onClick={() => onEdit(item)}
                                        aria-label={t('opsMarketplace.listings.actions.edit')}
                                        title={t('opsMarketplace.listings.actions.edit')}
                                        className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-slate-200 text-slate-700 hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        <Edit3 size={14} aria-hidden="true"/>
                                    </button>
                                    {(item.moderationStatus === 'PUBLISHED' || item.moderationStatus === 'PAUSED') && (
                                        <button
                                            type="button"
                                            disabled={disabled}
                                            onClick={() => onTogglePause(item.id)}
                                            aria-label={item.moderationStatus === 'PUBLISHED' ? t('opsMarketplace.listings.actions.pause') : t('opsMarketplace.listings.actions.resume')}
                                            title={item.moderationStatus === 'PUBLISHED' ? t('opsMarketplace.listings.actions.pause') : t('opsMarketplace.listings.actions.resume')}
                                            className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {item.moderationStatus === 'PUBLISHED' ? (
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
                                        className="inline-flex h-9 w-9 items-center justify-center rounded-control text-slate-400 hover:bg-rose-50 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                                        aria-label={t('opsMarketplace.listings.actions.delete')}
                                        title={t('opsMarketplace.listings.actions.delete')}
                                    >
                                        <Trash2 size={14} aria-hidden="true"/>
                                    </button>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
}
