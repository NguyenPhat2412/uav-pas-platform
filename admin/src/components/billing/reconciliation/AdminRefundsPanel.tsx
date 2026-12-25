'use client';

import {type FormEvent, useState} from 'react';
import {CheckCircle2, Clock, RefreshCcw, Scale} from 'lucide-react';
import {ErrorNotice, LoadingRows} from '@/components/data/WorkspaceState';
import {MarketplaceEmptyPanel, MarketplacePagination, MarketplaceStatusTabs} from '@/components/marketplace/MarketplaceShared';
import {Alert, Button, Card, CardContent, FormField, Input} from '@/components/ui';
import {useCompleteRefund, useCustomerRefunds, useEscrowDisputes, useResolveDispute} from '@/hooks/useBillingAdmin';
import {readableErrorText} from '@/lib/api';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {EscrowDispute} from '@/types/billing-admin.types';
import type {CustomerRefund} from '@/types/billing.types';

type Tab = CustomerRefund['status'] | 'DISPUTES';

/** Money to send back to customers, and held money whose owner has to be decided. */
export function AdminRefundsPanel() {
    const {t} = useI18n();
    const [tab, setTab] = useState<Tab>('PENDING');
    const [page, setPage] = useState(0);
    const status = tab === 'DISPUTES' ? 'PENDING' : tab;
    const refunds = useCustomerRefunds(status, page);
    const disputes = useEscrowDisputes();
    const query = tab === 'DISPUTES' ? disputes : refunds;
    const rows = refunds.data?.content ?? [];
    const count = (value?: number) => (value ? ` (${value})` : '');

    return (
        <div className="flex flex-col gap-4">
            <h1 className="m-0 flex items-center gap-2 text-lg font-semibold text-on-surface">
                <RefreshCcw size={20} className="shrink-0 text-primary" aria-hidden="true"/>
                {t('adminCommerce.refunds.pageTitle')}
            </h1>
            <MarketplaceStatusTabs
                ariaLabel={t('adminCommerce.refunds.pageTitle')}
                value={tab}
                items={[
                    {value: 'PENDING', label: t('adminCommerce.refunds.pending') + count(tab === 'REFUNDED' ? undefined : refunds.data?.totalElements), icon: <Clock size={14} aria-hidden="true"/>},
                    {value: 'DISPUTES', label: t('adminCommerce.refunds.disputes') + count(disputes.data?.length), icon: <Scale size={14} aria-hidden="true"/>},
                    {value: 'REFUNDED', label: t('adminCommerce.refunds.refunded'), icon: <CheckCircle2 size={14} aria-hidden="true"/>},
                ]}
                onChange={(next: Tab) => {
                    setTab(next);
                    setPage(0);
                }}/>
            {query.isPending ? <LoadingRows/> : query.error ? <ErrorNotice error={query.error}/> : (
                <div className="flex flex-col gap-3">
                    {tab === 'DISPUTES'
                        ? disputes.data?.map(dispute => <DisputeCard key={dispute.invoiceId} dispute={dispute}/>)
                        : rows.map(refund => <RefundRow key={`${refund.id}:${refund.bankAccountNumber}`} refund={refund}/>)}
                    {(tab === 'DISPUTES' ? disputes.data?.length === 0 : rows.length === 0) && (
                        <MarketplaceEmptyPanel
                            icon={<CheckCircle2 size={20} aria-hidden="true"/>}
                            title={t(`adminCommerce.refunds.empty.${tab}`)}
                            detail={t('adminCommerce.refunds.emptyDetail')}
                            hasFilter={false}
                            onRefresh={() => void query.refetch()}/>
                    )}
                    {tab !== 'DISPUTES' && (
                        <MarketplacePagination page={page} size={refunds.data?.size ?? 20} totalElements={refunds.data?.totalElements ?? 0} onPageChange={setPage}/>
                    )}
                </div>
            )}
        </div>
    );
}

function RefundRow({refund}: { refund: CustomerRefund }) {
    const {t, formatCurrency, formatDate} = useI18n();
    const complete = useCompleteRefund();
    const [reference, setReference] = useState('');
    const [note, setNote] = useState('');
    const account = refund.bankAccountNumber;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!account || !reference.trim()) return;
        complete.mutate(
            {id: refund.id, input: {bankReference: reference.trim(), paidAccountNumber: account, note: note.trim() || undefined}},
            {onSuccess: () => toast.success(t('adminCommerce.refunds.completed', {code: refund.missionCode ?? refund.invoiceCode}))},
        );
    };

    return (
        <Card>
            <CardContent className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
                <div className="min-w-0 text-sm">
                    <strong className="block text-lg text-primary tabular-nums">{formatCurrency(refund.amountVnd)}</strong>
                    <span className="block font-mono text-xs font-semibold">{refund.missionCode ?? refund.invoiceCode}</span>
                    <span className="block truncate">{refund.customerName}</span>
                    <span className="block truncate text-xs text-muted">{refund.customerEmail}</span>
                </div>
                <div className="min-w-0 text-sm">
                    <span className="block text-xs text-muted">{t('adminCommerce.refunds.sendTo')}</span>
                    {account ? (
                        <>
                            <strong className="block">{refund.bankName}</strong>
                            <span className="block select-all font-mono tabular-nums">{account}</span>
                            <span className="block text-xs">{refund.bankAccountHolder}</span>
                        </>
                    ) : <span className="font-semibold text-amber-800">{t('adminCommerce.refunds.noAccount')}</span>}
                    {refund.reason && <span className="mt-1 block text-xs text-muted">{refund.reason}</span>}
                </div>
                {refund.status === 'REFUNDED' ? (
                    <div className="text-sm">
                        <span className="block font-mono font-semibold">{refund.bankReference}</span>
                        <span className="block text-xs text-muted">
                            {t('adminCommerce.refund.resolvedBy', {user: refund.processedBy ?? '—', time: refund.processedAt ? formatDate(refund.processedAt) : '—'})}
                        </span>
                        {refund.adminNote && <span className="block text-xs">{refund.adminNote}</span>}
                    </div>
                ) : account && (
                    <form onSubmit={submit} className="grid gap-2 sm:grid-cols-2">
                        <FormField id={`refund-ref-${refund.id}`} label={t('adminCommerce.refund.reference')} required>
                            <Input id={`refund-ref-${refund.id}`} value={reference} maxLength={100} placeholder={t('adminCommerce.refund.referencePlaceholder')} onChange={event => setReference(event.target.value)}/>
                        </FormField>
                        <FormField id={`refund-note-${refund.id}`} label={t('adminCommerce.refund.note')} optional>
                            <Input id={`refund-note-${refund.id}`} value={note} maxLength={500} onChange={event => setNote(event.target.value)}/>
                        </FormField>
                        <div className="sm:col-span-2">
                            <Button type="submit" size="sm" disabled={!reference.trim()} isLoading={complete.isPending}>{t('adminCommerce.refund.submit')}</Button>
                        </div>
                        {complete.error && <Alert variant="error" className="sm:col-span-2">{readableErrorText(complete.error.message)}</Alert>}
                    </form>
                )}
            </CardContent>
        </Card>
    );
}

function DisputeCard({dispute}: { dispute: EscrowDispute }) {
    const {t, formatCurrency} = useI18n();
    const resolve = useResolveDispute();
    const [note, setNote] = useState('');
    const code = dispute.missionCode ?? dispute.invoiceCode;
    const provider = dispute.providerName ?? t('adminCommerce.refunds.platform');

    const decide = async (refundCustomer: boolean) => {
        const description = refundCustomer
            ? t('adminCommerce.refunds.confirmRefund', {amount: formatCurrency(dispute.amountVnd), name: dispute.customerName ?? '—'})
            : t('adminCommerce.refunds.confirmPay', {amount: formatCurrency(dispute.providerNetVnd ?? dispute.amountVnd), name: provider});
        if (!(await confirmDialog({description}))) return;
        resolve.mutate(
            {invoiceId: dispute.invoiceId, decision: {refundCustomer, note: note.trim()}},
            {onSuccess: () => toast.success(t('adminCommerce.refunds.decided', {code}))},
        );
    };

    return (
        <Card>
            <CardContent className="grid gap-4 p-4 lg:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-1 text-sm">
                    <strong className="block text-lg text-primary tabular-nums">{formatCurrency(dispute.amountVnd)}</strong>
                    <span className="block font-mono text-xs font-semibold">{code}</span>
                    <span className="block">{t('adminCommerce.refunds.customer')}: {dispute.customerName ?? '—'}</span>
                    <span className="block">{t('adminCommerce.refunds.provider')}: {provider}</span>
                    <p className="m-0 rounded-control bg-slate-50 px-3 py-2 text-slate-700">
                        {dispute.rating != null && <strong>{dispute.rating}/5 · </strong>}{dispute.customerComment || t('adminCommerce.refunds.noComment')}
                    </p>
                </div>
                <div className="flex flex-col gap-2">
                    <FormField id={`dispute-note-${dispute.invoiceId}`} label={t('adminCommerce.refunds.decisionNote')} required>
                        <Input id={`dispute-note-${dispute.invoiceId}`} value={note} maxLength={300} onChange={event => setNote(event.target.value)}/>
                    </FormField>
                    <p className="m-0 text-xs text-muted">{t('adminCommerce.refunds.decisionHint')}</p>
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" disabled={!note.trim() || resolve.isPending} onClick={() => void decide(true)}>{t('adminCommerce.refunds.refundCustomer')}</Button>
                        <Button type="button" size="sm" variant="outline" disabled={!note.trim() || resolve.isPending} onClick={() => void decide(false)}>{t('adminCommerce.refunds.payProvider')}</Button>
                    </div>
                    {resolve.error && <Alert variant="error">{readableErrorText(resolve.error.message)}</Alert>}
                </div>
            </CardContent>
        </Card>
    );
}
