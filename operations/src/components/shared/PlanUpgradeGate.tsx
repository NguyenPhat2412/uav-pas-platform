'use client';

import type {ReactNode} from 'react';
import {CheckCircle2, Crown} from 'lucide-react';
import {useMyQuota} from '@/hooks/useUserQuota';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {resolvePortalHref} from '@/utils/auth-entry';
import {hasPlanAccess, normalizePlanCode, type RequiredPlanTier} from '@/utils/plan-entitlement';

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
 * Soft paywall wrapper for plan-gated Operations workspaces (SAR Cockpit, 3D Digital Twin Simulation).
 * Platform admins and subscribers with PRO/ENTERPRISE or `allowSarAi` pass straight through.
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

    const currentPlan = quotaQuery.data?.planName || normalizePlanCode(quotaQuery.data?.planCode);
    const featureLabel = t(`planGate.${featureKey}`);
    const benefits =
        requiredPlan === 'ENTERPRISE'
            ? [t('planGate.benefitEnterprise1'), t('planGate.benefitEnterprise2')]
            : [t('planGate.benefitPro1'), t('planGate.benefitPro2')];

    return (
        <section className="mx-auto w-full max-w-2xl" aria-labelledby="ops-plan-upgrade-gate-title">
            <div className="overflow-hidden rounded-panel border border-border bg-card">
                <div className="flex items-center gap-3 border-b border-border bg-[#fafafa] px-5 py-4">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-amber-200 bg-amber-50 text-amber-700">
                        <Crown size={20} className="fill-amber-400 text-amber-700" aria-hidden="true"/>
                    </span>
                    <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 rounded-badge border border-amber-300 bg-amber-50 px-2 py-0.5 text-[0.6875rem] font-semibold text-amber-800">
                            <Crown size={11} className="fill-amber-400 text-amber-700" aria-hidden="true"/>
                            {t('planGate.crownLabel', {plan: requiredPlan})}
                        </span>
                        <h2 id="ops-plan-upgrade-gate-title" className="m-0 mt-1 text-base font-semibold text-foreground">
                            {t('planGate.lockedTitle', {plan: requiredPlan})}
                        </h2>
                    </div>
                </div>

                <div className="space-y-4 p-5">
                    <p className="m-0 text-sm leading-relaxed text-muted">
                        {t('planGate.lockedDescription', {
                            current: currentPlan,
                            feature: featureLabel,
                            plan: requiredPlan,
                        })}
                    </p>

                    <ul className="m-0 list-none divide-y divide-border/70 border-y border-border/70 py-1">
                        {benefits.map(item => (
                            <li key={item} className="flex items-start gap-2 py-2 text-xs font-medium text-slate-700 sm:text-sm">
                                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true"/>
                                <span>{item}</span>
                            </li>
                        ))}
                    </ul>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <a
                            href={resolvePortalHref(`/customer/billing?plan=${requiredPlan}`)}
                            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-control bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover sm:text-sm"
                        >
                            <Crown size={15} aria-hidden="true"/>
                            {t('planGate.upgradeCta', {plan: requiredPlan})}
                        </a>
                        <a
                            href={resolvePortalHref('/customer/billing')}
                            className="inline-flex min-h-9 items-center justify-center rounded-control border border-border bg-card px-4 text-xs font-medium text-foreground transition-colors hover:bg-[#fafafa] sm:text-sm"
                        >
                            {t('planGate.viewPlans')}
                        </a>
                    </div>
                </div>
            </div>
        </section>
    );
}
