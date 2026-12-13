'use client';

import React, {useEffect, useRef, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {Clock, Crown, Radar} from 'lucide-react';
import {UavIcon} from '@/components/shared/UavIcon';
import {Alert, Badge, Button, Card, CardContent, CardFooter, CardHeader, CardTitle, PageSkeleton, Spinner} from '@/components/ui';
import {BankTransferDialog} from '@/components/billing/BankTransferDialog';
import {CustomerBillingInvoicesCard} from '@/components/billing/CustomerBillingInvoicesCard';
import {ServicePlanCards} from '@/components/billing/ServicePlanCard';
import {PageGuard} from '@/components/customer/CustomerLayout';
import {
    useBankTransferStatus, useBilling, useCustomerBillingRealtime, useDownloadInvoiceReceipt,
    useRefreshCustomerBilling, useSendInvoiceEmail, useSubscribePlan,
} from '@/hooks/useCustomerBilling';
import {displayLabel, planName} from '@/lib/presentation';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {Invoice} from '@/types/customer';

// Plan changes create a plan invoice; paying it (VietQR / NAPAS 247) applies the plan to the quota.

export default function CustomerBillingPage() {
    const searchParams = useSearchParams();
    const requestedPlan = searchParams?.get('plan')?.trim().toUpperCase() || null;
    const [invoicePage, setInvoicePage] = useState(0);
    const {quota: quotaQuery, invoices: invoicesQuery, plans: plansQuery} = useBilling(invoicePage);
    const billingRealtime = useCustomerBillingRealtime();
    const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
    const lastNotifiedPaidRef = useRef<string | null>(null);
    const refreshBilling = useRefreshCustomerBilling();
    const transfer = useBankTransferStatus();
    const {t, formatDate: formatLocalDate, formatCurrency} = useI18n();
    const subscribe = useSubscribePlan({
        onSuccess: (invoice) => {
            if (!invoice) {
                toast.success(t('plans.appliedFree'));
            } else {
                toast.success(t('plans.invoiceIssued', {code: invoice.code}));
                setPayingInvoice(invoice);
            }
        },
        onError: (error) => toast.error(error instanceof Error ? error.message : t('plans.subscribeFailed')),
    });
    const downloadReceipt = useDownloadInvoiceReceipt({
        onError: (error) => toast.error(error instanceof Error ? error.message : t('billingPage.downloadPdfError')),
    });
    const sendInvoiceEmail = useSendInvoiceEmail({
        onSuccess: (res) => toast.success(t('billingPage.sendEmailSuccess', {invoiceCode: res.invoiceCode, recipientEmail: res.recipientEmail})),
        onError: (error) => toast.error(error instanceof Error ? error.message : t('billingPage.sendEmailError')),
    });

    useEffect(() => {
        const settled = billingRealtime.lastSettledInvoice;
        if (!settled || settled.status !== 'PAID') return;
        const key = `${settled.invoiceId}:${settled.timestamp}`;
        if (lastNotifiedPaidRef.current === key) return;
        lastNotifiedPaidRef.current = key;
        if (!payingInvoice || payingInvoice.id !== settled.invoiceId) {
            toast.success(t('payment.paidSuccess'));
        }
    }, [billingRealtime.lastSettledInvoice, payingInvoice, t]);

    const formatDate = (value?: string) => (value ? formatLocalDate(value, {dateStyle: 'short'}) : '—');
    const quota = quotaQuery.data;
    const invoices = invoicesQuery.data?.content ?? [];
    const plansList = Array.isArray(plansQuery.data) ? plansQuery.data : [];
    const currentPlan = plansList.find((p) => p.code === quota?.planCode);
    const queryError = quotaQuery.error ?? invoicesQuery.error;
    const isLoading = quotaQuery.isLoading || invoicesQuery.isLoading;
    const transferConfigured = transfer.isPending ? true : Boolean(transfer.data?.enabled);

    const usagePercent = quota
        ? Math.min(100, Math.round((quota.flightHoursUsed / Math.max(quota.flightHoursLimit, 0.01)) * 100))
        : 0;

    return (
        <PageGuard permission={null}>
            <div className="flex flex-1 flex-col bg-white">
                {isLoading && <PageSkeleton label={t('billingPage.loading')} rows={4}/>}

                {queryError && !isLoading && (
                    <Alert
                        variant="error"
                        title={t('billingPage.loadError')}
                        className="rounded-none border-x-0 border-t-0"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <span>{queryError instanceof Error ? queryError.message : t('billingPage.unknownError')}</span>
                            <Button type="button" size="sm" variant="outline" onClick={() => void refreshBilling()} className="whitespace-nowrap">
                                {t('common.retry')}
                            </Button>
                        </div>
                    </Alert>
                )}

                {quota && (
                    <div data-testid="my-quota" className="grid grid-cols-1 gap-px border-b border-slate-200 bg-slate-200 lg:grid-cols-3">
                        <Card className="relative flex min-h-[200px] flex-col justify-between rounded-none border-0 border-t-2 border-t-primary bg-white text-slate-900">
                            <div className="pointer-events-none absolute -right-2.5 -top-2.5 text-primary opacity-[0.07]">
                                <UavIcon size={140} aria-hidden="true" />
                            </div>
                            <CardHeader className="space-y-0 border-b-0 p-5 pb-0">
                                <div className="mb-3 flex items-center justify-between">
                                    <Badge variant="primary" className="rounded-none border-rose-200 bg-uav-red-light normal-case tracking-normal">
                                        {t('billingPage.currentPlan')}
                                    </Badge>
                                    <span className="text-[11px] text-slate-500">
                                        {t('billingPage.cycleEnds', {date: formatDate(quota.cycleEnd)})}
                                    </span>
                                </div>
                                <CardTitle className="mt-1 mb-0 text-xl font-extrabold leading-snug text-slate-900">
                                    {planName(quota.planName)}
                                </CardTitle>
                            </CardHeader>

                            <CardFooter className="mx-5 mt-4 border-t border-slate-200 px-0 pt-3 pb-5 text-xs text-slate-500">
                                <span>{t('billingPage.concurrentMissions')}</span>
                                <strong className="text-sm tabular-nums text-slate-900">
                                    {quota.concurrentUavsUsed} / {quota.concurrentUavsLimit} UAV
                                </strong>
                            </CardFooter>
                        </Card>

                        <Card className="flex min-h-[200px] flex-col justify-between rounded-none border-0 border-t-2 border-t-slate-900 bg-white">
                            <CardContent className="p-5 pb-0">
                                <div className="mb-2 flex items-center justify-between">
                                    <span className="text-[11px] font-bold text-slate-500">{t('billingPage.hoursUsed')}</span>
                                    <span className="text-xs font-bold tabular-nums text-primary">
                                        {t('billingPage.percentUsed', {percent: usagePercent})}
                                    </span>
                                </div>
                                <div className="flex items-baseline gap-2">
                                    <span className="text-[32px] font-extrabold tabular-nums text-slate-900">{quota.flightHoursUsed}h</span>
                                    <span className="text-[13px] font-semibold text-slate-500">
                                        {t('billingPage.hoursTotal', {limit: quota.flightHoursLimit})}
                                    </span>
                                </div>
                                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                                    <div
                                        className={`h-full rounded-full transition-[width] duration-300 ${usagePercent > 80 ? 'bg-primary' : 'bg-slate-800'}`}
                                        style={{width: `${usagePercent}%`}}
                                    />
                                </div>
                            </CardContent>
                            <CardFooter className="border-t-0 px-5 pt-3 pb-5">
                                <p className="m-0 text-xs leading-relaxed text-slate-500">
                                    {t('billingPage.remaining', {hours: quota.flightHoursRemaining})}
                                </p>
                            </CardFooter>
                        </Card>

                        <Card className="flex min-h-[200px] flex-col justify-between rounded-none border-0 border-t-2 border-t-slate-300 bg-white">
                            <CardContent className="p-5 pb-0">
                                <span className="mb-3 block text-[11px] font-bold text-slate-500">{t('billingPage.features')}</span>
                                <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-xs">
                                    <li className="flex items-center justify-between">
                                        <span className="flex items-center gap-1.5 text-slate-700">
                                            <Radar size={15} aria-hidden="true" /> {t('billingPage.sarAi')}
                                        </span>
                                        <Badge
                                            variant="secondary"
                                            className={
                                                currentPlan?.allowSarAi
                                                    ? 'border border-primary/25 bg-uav-red-light px-2.5 py-1 text-primary normal-case tracking-normal'
                                                    : 'border border-slate-200 bg-slate-100 px-2.5 py-1 text-slate-600 normal-case tracking-normal'
                                            }
                                        >
                                            {currentPlan ? t(currentPlan.allowSarAi ? 'billingPage.yes' : 'billingPage.no') : '—'}
                                        </Badge>
                                    </li>
                                    <li className="flex items-center justify-between">
                                        <span className="flex items-center gap-1.5 text-slate-700">
                                            <UavIcon size={15} aria-hidden="true" /> {t('billingPage.concurrentLimit')}
                                        </span>
                                        <strong className="font-bold text-slate-900">
                                            {currentPlan?.maxConcurrentUavs ?? quota.concurrentUavsLimit} UAV
                                        </strong>
                                    </li>
                                    <li className="flex items-center justify-between">
                                        <span className="flex items-center gap-1.5 text-slate-700">
                                            <Clock size={15} aria-hidden="true" /> {t('billingPage.billingCycle')}
                                        </span>
                                        <strong className="font-bold text-slate-900">
                                            {currentPlan ? displayLabel(currentPlan.billingCycle) : '—'}
                                        </strong>
                                    </li>
                                </ul>
                            </CardContent>
                            <CardFooter className="border-t-0 px-5 pt-3 pb-5">
                                <a href="#available-plans-title" className="text-xs font-bold text-primary hover:underline">
                                    {t('plans.changePlan')}
                                </a>
                            </CardFooter>
                        </Card>
                    </div>
                )}

                <Card aria-labelledby="available-plans-title" className="rounded-none border-0 border-b border-slate-200 bg-white">
                    <CardHeader className="flex-row items-center justify-between gap-3 space-y-0 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
                        <CardTitle id="available-plans-title" className="m-0 flex items-center gap-2 text-sm font-bold text-slate-800">
                            <UavIcon size={18} aria-hidden="true" className="text-primary" />
                            {t('billingPage.plans')}
                        </CardTitle>
                        {requestedPlan && (
                            <span className="inline-flex items-center gap-1 rounded-badge border border-primary/25 bg-uav-red-light px-2.5 py-1 text-xs font-bold text-primary">
                                <Crown size={13} className="text-primary" aria-hidden="true"/>
                                {t('planGate.unlockBadge', {plan: requestedPlan})}
                            </span>
                        )}
                    </CardHeader>
                    <CardContent className="p-0">
                        {plansQuery.isLoading ? (
                            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
                                <Spinner size="sm" label={t('billingPage.loadingPlans')} className="sr-only" />
                                {[0, 1, 2].map((i) => (
                                    <div key={i} className="h-52 animate-pulse rounded-panel border border-slate-200 bg-slate-100" />
                                ))}
                            </div>
                        ) : plansQuery.isError ? (
                            <Alert variant="error" className="rounded-none border-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span>{t('billingPage.plansError')}</span>
                                    <Button type="button" variant="ghost" size="sm" onClick={() => void plansQuery.refetch()} className="h-7 px-2 text-xs">
                                        {t('common.retry')}
                                    </Button>
                                </div>
                            </Alert>
                        ) : (
                            <ServicePlanCards
                                plans={plansList}
                                currentPlanCode={quota?.planCode}
                                highlightedPlanCode={requestedPlan}
                                pendingCode={subscribe.isPending ? subscribe.variables : null}
                                onSelect={(plan) => {
                                    void confirmDialog({
                                        description: t('plans.subscribeConfirm', {name: planName(plan.name), price: formatCurrency(plan.price)}),
                                        variant: 'primary',
                                    }).then((confirmed) => {
                                        if (confirmed) subscribe.mutate(plan.code);
                                    });
                                }}
                            />
                        )}
                        {plansQuery.isSuccess && plansList.length === 0 && (
                            <p className="m-0 p-5 text-[13px] text-slate-500">{t('billingPage.noPlans')}</p>
                        )}
                    </CardContent>
                </Card>

                <CustomerBillingInvoicesCard
                    testId="my-invoices"
                    invoices={invoices}
                    highlightedInvoiceId={billingRealtime.lastSettledInvoice?.invoiceId ?? null}
                    isLoading={isLoading}
                    hasError={Boolean(queryError)}
                    transferEnabled={Boolean(transfer.data?.enabled)}
                    wsConnected={billingRealtime.wsConnected}
                    awaitingTransferHint={t('payment.awaitingTransferHint')}
                    downloadingInvoiceId={downloadReceipt.isPending ? downloadReceipt.variables?.id ?? null : null}
                    sendingEmailInvoiceId={sendInvoiceEmail.isPending ? sendInvoiceEmail.variables ?? null : null}
                    onPay={setPayingInvoice}
                    onDownloadReceipt={(id, code) => downloadReceipt.mutate({id, code})}
                    onSendEmail={(id) => sendInvoiceEmail.mutate(id)}
                />
                {(invoicesQuery.data?.totalPages ?? 0) > 1 && (
                    <div className="flex items-center justify-between rounded-panel border border-border bg-card px-4 py-2.5 text-xs text-slate-600">
                        <span className="tabular-nums">
                            {invoicePage + 1} / {invoicesQuery.data?.totalPages}
                        </span>
                        <div className="flex items-center gap-2">
                            <Button type="button" size="sm" variant="outline" disabled={invoicePage <= 0} onClick={() => setInvoicePage(p => Math.max(0, p - 1))}>
                                ←
                            </Button>
                            <Button type="button" size="sm" variant="outline" disabled={invoicePage + 1 >= (invoicesQuery.data?.totalPages ?? 1)} onClick={() => setInvoicePage(p => p + 1)}>
                                →
                            </Button>
                        </div>
                    </div>
                )}

                {payingInvoice && (
                    <BankTransferDialog
                        invoiceId={payingInvoice.id}
                        invoice={payingInvoice}
                        transferConfigured={transferConfigured}
                        onClose={() => {
                            setPayingInvoice(null);
                            void refreshBilling();
                        }}
                    />
                )}
            </div>
        </PageGuard>
    );
}
