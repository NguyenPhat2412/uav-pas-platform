'use client';

import Link from 'next/link';
import {Download, Eye, FileText, Mail, MessageCircleMore, QrCode} from 'lucide-react';
import {Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusBadge} from '@/components/ui';
import {openPublicSupportWidget} from '@/hooks/usePublicSupport';
import {planName} from '@/lib/presentation';
import {useI18n} from '@/providers/I18nContext';
import type {Invoice} from '@/types/customer';
import {buildInvoiceSupportPrompt} from '@/utils/invoice-print';

export interface CustomerBillingInvoicesCardProps {
    testId: string;
    invoices: Invoice[];
    highlightedInvoiceId?: number | null;
    isLoading: boolean;
    hasError: boolean;
    transferEnabled: boolean;
    wsConnected?: boolean;
    awaitingTransferHint: string;
    downloadingInvoiceId: number | null;
    sendingEmailInvoiceId?: number | null;
    onSelectInvoice?: (invoice: Invoice) => void;
    onPay: (invoice: Invoice) => void;
    onDownloadReceipt: (id: number, code: string) => void;
    onSendEmail?: (id: number) => void;
}

export function CustomerBillingInvoicesCard({
    testId,
    invoices,
    highlightedInvoiceId = null,
    isLoading,
    hasError,
    transferEnabled,
    wsConnected: _wsConnected = false,
    awaitingTransferHint,
    downloadingInvoiceId,
    sendingEmailInvoiceId = null,
    onSelectInvoice,
    onPay,
    onDownloadReceipt,
    onSendEmail,
}: CustomerBillingInvoicesCardProps) {
    const {t, formatDate: formatLocalDate, formatCurrency} = useI18n();
    const formatDate = (value?: string) => (value ? formatLocalDate(value, {dateStyle: 'short'}) : '—');

    const handleContactAdmin = (inv: Invoice) => {
        openPublicSupportWidget({
            topic: 'PRICING_PLAN',
            prompt: buildInvoiceSupportPrompt(inv.code, formatCurrency(inv.amount), transferEnabled),
        });
    };

    return (
        <Card data-testid={testId} className="flex-1 rounded-none border-0 bg-transparent shadow-none">
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 border-b border-border bg-transparent px-0 py-[0.625rem]">
                <CardTitle className="m-0 flex items-center gap-2 text-[0.875rem] font-bold text-foreground">
                    <FileText size={15} className="text-slate-500" aria-hidden="true" />
                    {t('billingPage.invoiceHistory')}
                </CardTitle>
                <Badge variant="outline" className="shrink-0 whitespace-nowrap font-semibold normal-case tracking-normal text-slate-500">
                    {t('billingPage.recordCount', {count: invoices.length})}
                </Badge>
            </CardHeader>

            <CardContent className="p-0">
                <div className="max-h-[calc(100dvh-19rem)] overflow-auto">
                    <table className="w-full min-w-[44rem] border-collapse bg-transparent text-left text-[0.8125rem]">
                        <thead className="sticky top-0 z-10 bg-background">
                        <tr className="border-b border-border text-[0.6875rem] text-slate-500">
                            <th className="whitespace-nowrap px-3.5 py-2.5 font-bold">{t('billingPage.invoiceNo')}</th>
                            <th className="whitespace-nowrap px-3.5 py-2.5 font-bold">{t('billingPage.description')}</th>
                            <th className="whitespace-nowrap px-3.5 py-2.5 font-bold">{t('billingPage.issuedOn')}</th>
                            <th className="whitespace-nowrap px-3.5 py-2.5 font-bold">{t('billingPage.dueDate')}</th>
                            <th className="whitespace-nowrap px-3.5 py-2.5 font-bold">{t('billingPage.amount')}</th>
                            <th className="whitespace-nowrap px-3.5 py-2.5 font-bold">{t('common.status')}</th>
                            <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-bold">{t('billingPage.actions')}</th>
                        </tr>
                        </thead>
                        <tbody>
                        {invoices.map((inv) => (
                            <tr
                                key={inv.id}
                                className={`border-b border-border/70 transition-colors hover:bg-slate-900/[0.03] ${highlightedInvoiceId === inv.id ? 'uav-realtime-flash' : ''}`}
                            >
                                <td className="whitespace-nowrap px-3.5 py-2.5 align-middle font-extrabold tabular-nums text-slate-900">
                                    {onSelectInvoice ? (
                                        <button
                                            type="button"
                                            onClick={() => onSelectInvoice(inv)}
                                            className="cursor-pointer font-extrabold text-primary hover:underline"
                                        >
                                            {inv.code}
                                        </button>
                                    ) : (
                                        inv.code
                                    )}
                                </td>
                                <td className="max-w-[260px] truncate px-3.5 py-2.5 align-middle text-xs text-slate-700" title={inv.missionTitle ?? (inv.planName ? planName(inv.planName) : inv.notes ?? '—')}>
                                    {inv.missionTitle ?? (inv.planName ? planName(inv.planName) : inv.notes ?? '—')}
                                </td>
                                <td className="whitespace-nowrap px-3.5 py-2.5 align-middle text-xs tabular-nums text-slate-500">{formatDate(inv.createdAt)}</td>
                                <td className="whitespace-nowrap px-3.5 py-2.5 align-middle text-xs tabular-nums text-slate-500">{formatDate(inv.dueDate)}</td>
                                <td className="whitespace-nowrap px-3.5 py-2.5 align-middle font-extrabold tabular-nums text-slate-900">
                                    {formatCurrency(inv.amount)}
                                </td>
                                <td className="whitespace-nowrap px-3.5 py-2.5 align-middle text-xs text-slate-700">
                                    <StatusBadge
                                        status={inv.status === 'PAID' ? 'COMPLETED' : inv.status}
                                        label={t(`billingPage.status.${inv.status}`)}
                                        className={inv.status === 'PAID' ? 'border-slate-900 bg-slate-900 text-white [&>span]:bg-white' : undefined}
                                    />
                                    {inv.lastEmailedTo && (
                                        <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                                            <Mail size={10} className="shrink-0 text-slate-500" aria-hidden="true" />
                                            <span>{t('billingPage.emailedTo', {email: inv.lastEmailedTo})}</span>
                                        </span>
                                    )}
                                </td>
                                <td className="whitespace-nowrap px-3.5 py-2.5 text-right align-middle">
                                    <div className="inline-flex items-center justify-end gap-1.5">
                                        {inv.status === 'PENDING' && transferEnabled ? (
                                            <Button
                                                type="button"
                                                variant="primary"
                                                size="sm"
                                                onClick={() => onPay(inv)}
                                                aria-label={t('billingPage.viewPayment')}
                                                title={t('billingPage.viewPayment')}
                                                className="min-h-8 w-8 p-0"
                                            >
                                                <QrCode size={15} aria-hidden="true" />
                                            </Button>
                                        ) : inv.status === 'PENDING' ? (
                                            <Button
                                                type="button"
                                                variant="primary"
                                                size="sm"
                                                onClick={() => handleContactAdmin(inv)}
                                                aria-label={t('payment.contactAdminReconcile')}
                                                title={awaitingTransferHint}
                                                className="min-h-8 w-8 p-0"
                                            >
                                                <MessageCircleMore size={15} aria-hidden="true" />
                                            </Button>
                                        ) : null}
                                        {onSelectInvoice && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => onSelectInvoice(inv)}
                                                aria-label={inv.code}
                                                title={t('billingPage.invoiceHistory')}
                                                className="min-h-8 w-8 border-0 p-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                            >
                                                <Eye size={14} aria-hidden="true" />
                                            </Button>
                                        )}
                                        {onSendEmail && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                isLoading={sendingEmailInvoiceId === inv.id}
                                                onClick={() => onSendEmail(inv.id)}
                                                aria-label={t('billingPage.sendEmailAria', {code: inv.code})}
                                                title={t('billingPage.sendEmail')}
                                                className="min-h-8 w-8 border-0 p-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                            >
                                                <Mail size={14} aria-hidden="true" />
                                            </Button>
                                        )}
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            isLoading={downloadingInvoiceId === inv.id}
                                            onClick={() => onDownloadReceipt(inv.id, inv.code)}
                                            aria-label={t('billingPage.downloadPdfAria', {code: inv.code})}
                                            title={t('billingPage.downloadPdf')}
                                            className="min-h-8 w-8 border-0 p-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                        >
                                            <Download size={14} aria-hidden="true" />
                                        </Button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                </div>
                {invoices.length === 0 && !isLoading && !hasError && (
                    <div role="status" className="flex flex-col items-center justify-center gap-2.5 px-5 py-10 text-center">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-uav-red-light text-primary">
                            <FileText size={20} aria-hidden="true" />
                        </span>
                        <p className="m-0 text-sm text-slate-600">{t('billingPage.noInvoices')}</p>
                        <Link
                            href="/customer/services"
                            className="inline-flex min-h-9 items-center justify-center rounded-control border border-slate-200 bg-white px-3.5 text-xs font-semibold whitespace-nowrap text-primary transition-colors hover:bg-slate-50"
                        >
                            {t('marketplaceShop.exploreCatalogCta')}
                        </Link>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
