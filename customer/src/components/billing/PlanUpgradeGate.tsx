'use client';

import type {ReactNode} from 'react';
import Link from 'next/link';
import {CheckCircle2, Crown} from 'lucide-react';
import {useMyQuota} from '@/hooks/useCustomerBilling';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {hasPlanAccess, type RequiredPlanTier} from '@/utils/plan-entitlement';

export interface PlanUpgradeGateProps {
    requiredPlan: RequiredPlanTier;
    featureKey:
        | 'featureAnalytics'
        | 'featureSarCockpit'
        | 'featureSimulation'
        | 'featureAssistant'
        | 'featureService';
    requiresSarAi?: boolean;
    children: ReactNode;
}

/**
 * Soft paywall wrapper for plan-gated features.
 * Platform admins and subscribers at or above `requiredPlan` pass straight through;
 * lower-tier accounts see a clean amber Crown upgrade prompt linking to `/customer/billing?plan=...`.
 */
export function PlanUpgradeGate({
    requiredPlan,
    featureKey,
    requiresSarAi = false,
    children,
}: PlanUpgradeGateProps) {
    const {t} = useI18n();
    const {user} = useAuth();
    const quotaQuery = useMyQuota();

    if (quotaQuery.isPending) {
        return <>{children}</>;
    }

    const allowed = hasPlanAccess({
        currentPlanCode: quotaQuery.data?.planCode,
        requiredPlan,
        role: user?.role,
        allowSarAi: quotaQuery.data?.allowSarAi,
        requiresSarAi,
    });

    if (allowed) {
        return <>{children}</>;
    }

    const benefits =
        requiredPlan === 'ENTERPRISE'
            ? [t('planGate.benefitEnterprise1'), t('planGate.benefitEnterprise2')]
            : [t('planGate.benefitPro1'), t('planGate.benefitPro2')];

    return (
        <section className="mx-auto my-6 w-full max-w-2xl px-4 sm:px-6" aria-labelledby="plan-upgrade-gate-title">
            <div className="overflow-hidden rounded-panel border border-border bg-card">
                <div className="flex items-center gap-3 border-b border-border bg-[#fafafa] px-5 py-4">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-primary/20 bg-uav-red-light text-primary">
                        <Crown size={20} className="text-primary" aria-hidden="true"/>
                    </span>
                    <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 rounded-badge border border-primary/25 bg-uav-red-light px-2 py-0.5 text-[0.6875rem] font-semibold text-primary">
                            <Crown size={11} className="text-primary" aria-hidden="true"/>
                            {t('planGate.crownLabel', {plan: requiredPlan})}
                        </span>
                        <h2 id="plan-upgrade-gate-title" className="m-0 mt-1 text-base font-semibold text-foreground">
                            {t('planGate.lockedTitle', {plan: requiredPlan})}
                        </h2>
                    </div>
                </div>

                <div className="space-y-4 p-5">
                    <ul className="m-0 list-none divide-y divide-border/70 border-y border-border/70 py-1">
                        {benefits.map(item => (
                            <li key={item} className="flex items-start gap-2 py-2 text-xs font-medium text-slate-700 sm:text-sm">
                                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-primary" aria-hidden="true"/>
                                <span>{item}</span>
                            </li>
                        ))}
                    </ul>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <Link
                            href={`/customer/billing?plan=${requiredPlan}`}
                            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-control bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover sm:text-sm"
                        >
                            <Crown size={15} className="text-primary-foreground" aria-hidden="true"/>
                            {t('planGate.upgradeCta', {plan: requiredPlan})}
                        </Link>
                        <Link
                            href="/customer/billing"
                            className="inline-flex min-h-9 items-center justify-center rounded-control border border-border bg-card px-4 text-xs font-medium text-foreground transition-colors hover:bg-[#fafafa] sm:text-sm"
                        >
                            {t('planGate.viewPlans')}
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    );
}
