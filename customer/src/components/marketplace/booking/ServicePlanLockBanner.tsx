'use client';

import Link from 'next/link';
import {Crown} from 'lucide-react';
import {Button} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {shortPlanTierLabel, type RequiredPlanTier} from '@/utils/plan-entitlement';

export function ServiceTierCrownBadge({requiredPlan}: { requiredPlan: RequiredPlanTier }) {
    const {t} = useI18n();
    return (
        <span className="inline-flex items-center gap-1 rounded-badge border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold whitespace-nowrap text-amber-900">
            <Crown size={13} className="fill-amber-400 text-amber-600" aria-hidden="true"/>
            {t('planGate.crownLabel', {plan: shortPlanTierLabel(requiredPlan)})}
        </span>
    );
}

export function ServicePlanLockBanner({requiredPlan}: { requiredPlan: RequiredPlanTier }) {
    const {t} = useI18n();
    const label = shortPlanTierLabel(requiredPlan);
    return (
        <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:text-sm"
        >
            <div className="flex items-center gap-2.5">
                <Crown size={17} className="shrink-0 fill-amber-400 text-amber-600" aria-hidden="true"/>
                <span>{t('planGate.listingBanner', {plan: label})}</span>
            </div>
            <Link
                href={`/customer/billing?plan=${requiredPlan}`}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-control bg-amber-500 px-3.5 text-xs font-bold whitespace-nowrap text-slate-950 transition-colors hover:bg-amber-400"
            >
                <Crown size={13} className="fill-amber-200 text-slate-950" aria-hidden="true"/>
                {t('planGate.upgradeCta', {plan: label})}
            </Link>
        </div>
    );
}

export function ServiceDetailStickyBar({
    priceLabel,
    unitLabel,
    requiredPlan,
    isPlanLocked,
    onSubscribe,
}: {
    priceLabel: string;
    unitLabel: string;
    requiredPlan: RequiredPlanTier | null;
    isPlanLocked: boolean;
    onSubscribe: () => void;
}) {
    const {t} = useI18n();
    return (
        <div className="fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200 bg-white/95 py-3 pr-20 pl-4 backdrop-blur-xs sm:pr-24 lg:left-[220px]">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
                <div className="min-w-0 tabular-nums">
                    <span className="block text-[11px] leading-tight text-slate-500 sm:text-xs">
                        {t('marketplaceShop.stickyPriceLabel')}
                    </span>
                    <strong className="mt-0.5 block text-sm leading-tight font-bold text-primary sm:text-base">
                        {priceLabel} / {unitLabel}
                    </strong>
                </div>
                {isPlanLocked && requiredPlan ? (
                    <Link
                        href={`/customer/billing?plan=${requiredPlan}`}
                        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-control bg-amber-500 px-5 text-sm font-bold whitespace-nowrap text-slate-950 transition-colors hover:bg-amber-400"
                    >
                        <Crown size={16} className="fill-amber-200 text-slate-950" aria-hidden="true"/>
                        {t('planGate.upgradeCta', {plan: shortPlanTierLabel(requiredPlan)})}
                    </Link>
                ) : (
                    <Button
                        type="button"
                        onClick={onSubscribe}
                        className="min-h-11 shrink-0 px-6 text-sm font-bold whitespace-nowrap"
                    >
                        {t('marketplaceShop.subscribeForProject')}
                    </Button>
                )}
            </div>
        </div>
    );
}
