'use client';

import {Crown} from 'lucide-react';
import {Alert, Button, ModalDialog, Spinner} from '@/components/ui';
import {ServicePlanCards} from '@/components/billing/ServicePlanCard';
import {useI18n} from '@/providers/I18nContext';
import type {ServicePlan} from '@/types/customer';

export interface PlanCatalogDialogProps {
    open: boolean;
    onClose: () => void;
    plans: ServicePlan[];
    isLoading: boolean;
    isError: boolean;
    onRetry: () => void;
    currentPlanCode?: string;
    highlightedPlanCode?: string | null;
    pendingCode?: string | null;
    onSelectPlan: (plan: ServicePlan) => void;
}

export function PlanCatalogDialog({
    open,
    onClose,
    plans,
    isLoading,
    isError,
    onRetry,
    currentPlanCode,
    highlightedPlanCode,
    pendingCode,
    onSelectPlan,
}: PlanCatalogDialogProps) {
    const {t} = useI18n();

    return (
        <ModalDialog
            open={open}
            onClose={onClose}
            title={t('billingPage.plans')}
            closeLabel={t('common.close')}
            maxWidth="4xl"
            bodyClassName="p-0"
            badge={
                highlightedPlanCode ? (
                    <span className="inline-flex items-center gap-1 rounded-badge border border-primary/25 bg-uav-red-light px-2 py-0.5 text-xs font-bold text-primary">
                        <Crown size={12} className="text-primary" aria-hidden="true"/>
                        {t('planGate.unlockBadge', {plan: highlightedPlanCode})}
                    </span>
                ) : undefined
            }
        >
            {isLoading ? (
                <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
                    <Spinner size="sm" label={t('billingPage.loadingPlans')} className="sr-only"/>
                    {[0, 1, 2].map(i => (
                        <div key={i} className="h-52 animate-pulse rounded-panel border border-slate-200 bg-slate-100"/>
                    ))}
                </div>
            ) : isError ? (
                <Alert variant="error" className="rounded-none border-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <span>{t('billingPage.plansError')}</span>
                        <Button type="button" variant="ghost" size="sm" onClick={onRetry} className="h-7 px-2 text-xs">
                            {t('common.retry')}
                        </Button>
                    </div>
                </Alert>
            ) : plans.length === 0 ? (
                <p className="m-0 p-5 text-[0.8125rem] text-slate-500">{t('billingPage.noPlans')}</p>
            ) : (
                <ServicePlanCards
                    plans={plans}
                    currentPlanCode={currentPlanCode}
                    highlightedPlanCode={highlightedPlanCode}
                    pendingCode={pendingCode}
                    onSelect={onSelectPlan}
                />
            )}
        </ModalDialog>
    );
}
