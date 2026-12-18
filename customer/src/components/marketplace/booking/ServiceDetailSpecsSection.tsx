'use client';

import {CheckCircle2, Clock3, Cpu, Layers, Lock, MapPin, Navigation} from 'lucide-react';
import {sanitizeMarketplaceText} from '@/forms/project-form';
import {useI18n} from '@/providers/I18nContext';
import type {MarketplaceListing} from '@/types/marketplace.types';

export function ServiceDetailSpecsSection({
    listing,
    unitLabel,
    checklist,
}: {
    listing: MarketplaceListing;
    unitLabel: string;
    checklist: string[];
}) {
    const {t} = useI18n();
    const slaValue =
        listing.onSiteSlaHours != null && listing.deliverySlaHours != null
            ? `Triển khai ${listing.onSiteSlaHours}h · Giao ${listing.deliverySlaHours}h`
            : listing.deliverySlaHours != null
              ? `${listing.deliverySlaHours}h`
              : '—';

    return (
        <>
            <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                    {icon: MapPin, label: t('marketplaceShop.specProvince'), value: listing.province},
                    {icon: Navigation, label: t('marketplaceShop.specRadius'), value: `${listing.serviceRadiusKm} km`},
                    {icon: Clock3, label: t('marketplaceShop.specTurnaround'), value: slaValue},
                    {icon: Layers, label: t('marketplaceShop.specMinUnits'), value: `${listing.minBookingUnits || 1} ${unitLabel}`},
                ].map(({icon: SpecIcon, label, value}) => (
                    <div key={label} className="flex items-center gap-2.5 rounded-panel border border-border bg-card p-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-slate-100 text-slate-700">
                            <SpecIcon size={16} aria-hidden="true"/>
                        </span>
                        <div className="min-w-0 tabular-nums">
                            <span className="block text-[0.6875rem] leading-tight text-muted">{label}</span>
                            <strong className="mt-0.5 block line-clamp-2 text-xs leading-tight font-semibold text-foreground sm:text-sm">{value}</strong>
                        </div>
                    </div>
                ))}
            </section>

            {(listing.description || listing.equipmentSpecs) && (
                <section className="flex flex-col gap-3 rounded-panel border border-border bg-card p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
                    {listing.equipmentSpecs && (
                        <div className="flex items-start gap-2.5 rounded-control bg-slate-900/[0.03] px-3.5 py-2.5">
                            <Cpu size={16} className="mt-0.5 shrink-0 text-slate-600" aria-hidden="true"/>
                            <div className="min-w-0">
                                <span className="block text-[0.6875rem] font-medium text-muted">Thiết bị & cảm biến triển khai</span>
                                <strong className="block text-sm font-semibold text-foreground">
                                    {sanitizeMarketplaceText(listing.equipmentSpecs)}
                                </strong>
                            </div>
                        </div>
                    )}
                    {listing.description && (
                        <div className="flex flex-col gap-1.5">
                            <h2 className="m-0 text-base font-semibold text-foreground">
                                {t('marketplaceShop.pubScopeHeading')}
                            </h2>
                            <p className="m-0 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                                {sanitizeMarketplaceText(listing.description)}
                            </p>
                        </div>
                    )}
                </section>
            )}

            <section className="rounded-panel border border-border bg-card p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="m-0 text-base font-semibold text-foreground">
                        {t('marketplaceShop.deliverablesHeading')}
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-badge bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-medium text-slate-700">
                        <Lock size={11} aria-hidden="true"/> Ký quỹ bảo vệ 100%
                    </span>
                </div>
                <ul className="m-0 mt-3 grid list-none grid-cols-1 gap-2.5 p-0 sm:grid-cols-2">
                    {checklist.map(line => (
                        <li key={line} className="flex items-start gap-2 text-sm text-slate-700">
                            <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true"/>
                            <span>{line}</span>
                        </li>
                    ))}
                </ul>
            </section>
        </>
    );
}
