'use client';

import {Calendar, Clock, PackageCheck, PlaneTakeoff} from 'lucide-react';
import type {SellerOrderTab} from '@/forms/marketplace-forms';
import {useI18n} from '@/providers/I18nContext';

const ORDER_TABS: readonly { key: SellerOrderTab; icon: typeof Clock }[] = [
    {key: 'PENDING_ACCEPT', icon: Clock},
    {key: 'WAITING_FLIGHT', icon: Calendar},
    {key: 'IN_FLIGHT', icon: PlaneTakeoff},
    {key: 'DELIVERED', icon: PackageCheck},
] as const;

interface ProviderOrderTabsBarProps {
    activeTab: SellerOrderTab;
    counts: Record<SellerOrderTab, number>;
    onSelect: (tab: SellerOrderTab) => void;
}

export function ProviderOrderTabsBar({activeTab, counts, onSelect}: ProviderOrderTabsBarProps) {
    const {t} = useI18n();

    return (
        <div className="inline-flex w-fit flex-wrap items-center gap-[0.125rem] rounded-control bg-slate-200/70 p-[0.1875rem]" role="tablist">
            {ORDER_TABS.map(tab => {
                const Icon = tab.icon;
                const active = activeTab === tab.key;
                return (
                    <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onSelect(tab.key)}
                        className={`inline-flex cursor-pointer items-center gap-[0.375rem] rounded-control px-[0.625rem] py-[0.3125rem] text-[0.8125rem] font-medium whitespace-nowrap transition-colors ${
                            active
                                ? 'bg-card text-foreground shadow-xs'
                                : 'text-muted hover:text-foreground'
                        }`}
                    >
                        <Icon size={14} className="shrink-0" aria-hidden="true"/>
                        <span>{t(`opsMarketplace.orders.tabs.${tab.key}`)}</span>
                        <span className="rounded-badge bg-slate-200/80 px-[0.375rem] py-[0.0625rem] text-[0.6875rem] font-semibold tabular-nums text-foreground">
                            {counts[tab.key]}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
