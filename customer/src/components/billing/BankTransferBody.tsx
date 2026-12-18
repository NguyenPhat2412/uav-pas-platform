'use client';

import React, {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {CheckCircle2, ChevronDown, Copy, Download, MessageCircleMore, Printer, RefreshCw} from 'lucide-react';
import {
    Alert,
    Badge,
    Button,
    Card,
    CardContent,
    SystemTable,
    SystemTableBody,
    SystemTableRow,
    SystemTableTd,
} from '@/components/ui';
import {useDownloadInvoiceReceipt} from '@/hooks/useCustomerBilling';
import {openPublicSupportWidget} from '@/hooks/usePublicSupport';
import {formatShortDate} from '@/lib/format';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {BankTransferInstructions} from '@/types/billing.types';
import {buildInvoiceSupportPrompt, printInvoice} from '@/utils/invoice-print';

export interface BankTransferBodyProps {
    data: BankTransferInstructions;
    wsConnected: boolean;
    isChecking: boolean;
    onCheckNow: () => Promise<void>;
    onClose: () => void;
}

export function BankTransferBody({
    data,
    wsConnected,
    isChecking,
    onCheckNow,
    onClose,
}: BankTransferBodyProps) {
    const {t, formatCurrency, formatDate} = useI18n();
    const downloadReceipt = useDownloadInvoiceReceipt({
        onError: (error) => toast.error(error instanceof Error ? error.message : t('payment.downloadPdfError')),
    });
    const [qr, setQr] = useState<string | null>(null);

    useEffect(() => {
        if (!data.qrPayload) return;
        let alive = true;
        void QRCode.toDataURL(data.qrPayload, {errorCorrectionLevel: 'M', margin: 1, width: 320})
            .then((url) => alive && setQr(url))
            .catch(() => alive && toast.error(t('payment.qrError')));
        return () => {
            alive = false;
        };
    }, [data.qrPayload, t]);

    const copy = async (value: string, label: string) => {
        try {
            await navigator.clipboard.writeText(value);
            toast.success(t('payment.copied', {label}));
        } catch {
            toast.error(t('payment.copyFailed'));
        }
    };

    const handleContactAdmin = () => {
        const prompt = buildInvoiceSupportPrompt(data.invoiceCode, formatCurrency(data.total), true);
        onClose();
        openPublicSupportWidget({topic: 'PRICING_PLAN', prompt});
    };

    const date = (value: string | null) => formatShortDate(value, formatDate);
    const vatPct = Math.round(data.vatRate * 1000) / 10;
    const paid = data.status !== 'PENDING';

    return (
        <div className="grid gap-0 md:grid-cols-[16.25rem_minmax(0,1fr)]">
            <div className="flex flex-col items-center justify-center gap-2.5 border-b border-border bg-slate-50 px-5 py-4 md:border-b-0 md:border-r">
                {paid ? (
                    <Card className="w-full border-slate-900 bg-slate-900 text-white shadow-sm">
                        <CardContent className="flex flex-col items-center gap-2 px-4 py-5 text-center">
                            <CheckCircle2 size={32} className="text-sky-400" aria-hidden="true" />
                            <Badge variant="outline" className="border-white/25 bg-white/10 text-white">
                                {t('billingPage.status.PAID')}
                            </Badge>
                            <p className="m-0 text-sm font-bold leading-snug">{t('payment.alreadyPaid')}</p>
                        </CardContent>
                    </Card>
                ) : qr ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={qr}
                        alt={t('payment.qrAlt', {code: data.invoiceCode})}
                        width={192}
                        height={192}
                        loading="eager"
                        decoding="async"
                        className="h-48 w-48 rounded-card border border-slate-200 bg-white p-2 shadow-xs"
                    />
                ) : (
                    <span className="h-48 w-48 animate-pulse rounded-card bg-slate-200" aria-hidden="true" />
                )}
                <strong className="text-xl font-semibold tabular-nums text-primary">{formatCurrency(data.total)}</strong>
                {!paid && <p className="m-0 max-w-full truncate whitespace-nowrap text-center text-[0.6875rem] leading-snug text-slate-500">{t('payment.scanHint')}</p>}
                <p className="m-0 text-center text-[0.6875rem] text-slate-500">{t('payment.dates', {issued: date(data.issuedAt), due: date(data.dueDate)})}</p>
            </div>

            <div className="flex flex-col justify-between gap-3 px-5 py-4">
                {paid ? (
                    <div
                        role="status"
                        aria-live="polite"
                        className="flex items-center gap-2 rounded-control border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs font-semibold text-slate-800"
                    >
                        <CheckCircle2 size={15} className="shrink-0 text-uav-blue" aria-hidden="true" />
                        <span>{t('payment.settledRealtimeBanner')}</span>
                    </div>
                ) : (
                    <div
                        className="flex items-center justify-between gap-2 rounded-control border border-border bg-slate-50 px-3 py-2 text-xs text-slate-700"
                        role="status"
                        aria-live="polite"
                    >
                        <span className="inline-flex min-w-0 items-center gap-2 font-medium">
                            {wsConnected ? (
                                <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                                    <span className="absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75 animate-ping motion-reduce:animate-none" />
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-uav-blue" />
                                </span>
                            ) : (
                                <RefreshCw size={13} className="shrink-0 animate-spin text-uav-blue" aria-hidden="true" />
                            )}
                            <span className="truncate">{wsConnected ? t('payment.realtimeListening') : t('payment.pollingLive')}</span>
                        </span>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            isLoading={isChecking}
                            onClick={() => void onCheckNow()}
                            aria-label={t('payment.checkNow')}
                            title={t('payment.checkNow')}
                            className="h-7 w-7 shrink-0 border-0 bg-transparent p-0 text-slate-500 hover:bg-slate-900/[0.06] hover:text-foreground"
                        >
                            <RefreshCw size={13} aria-hidden="true" />
                        </Button>
                    </div>
                )}

                <Card className="rounded-control">
                    <CardContent className="p-0">
                        <dl className="m-0 divide-y divide-slate-100 text-[0.8125rem]">
                            <Row label={t('payment.bank')} value={data.bankName || data.bankBin} />
                            <Row label={t('payment.accountName')} value={data.accountName} />
                            <Row
                                label={t('payment.accountNumber')}
                                value={data.accountNumber}
                                mono
                                action={<CopyButton label={t('payment.accountNumber')} onCopy={() => void copy(data.accountNumber, t('payment.accountNumber'))} />}
                            />
                            <Row
                                label={t('payment.amount')}
                                value={formatCurrency(data.total)}
                                mono
                                action={<CopyButton label={t('payment.amount')} onCopy={() => void copy(String(Math.round(data.total)), t('payment.amount'))} />}
                            />
                            <Row
                                label={t('payment.content')}
                                value={data.transferContent}
                                mono
                                strong
                                action={<CopyButton label={t('payment.content')} onCopy={() => void copy(data.transferContent, t('payment.content'))} />}
                            />
                        </dl>
                    </CardContent>
                </Card>

                {!paid && <Alert variant="warning" className="py-1.5 text-xs">{t('payment.contentWarning')}</Alert>}

                <details className="group rounded-control border border-border bg-slate-50/70">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-slate-700 [&::-webkit-details-marker]:hidden">
                        <span className="truncate">
                            {t('payment.breakdown')}
                            {data.itemName ? ` · ${data.itemName}` : ''}
                            {data.flightHours != null ? ` (${t('payment.hours', {count: Math.round(data.flightHours * 10) / 10})})` : ''}
                        </span>
                        <ChevronDown size={14} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <div className="border-t border-border bg-card">
                        <SystemTable
                            label={t('payment.breakdown')}
                            maxHeightClass=""
                            className="rounded-none border-0"
                        >
                            <SystemTableBody>
                                <SystemTableRow>
                                    <SystemTableTd className="py-1.5 text-slate-500">{t('payment.invoice')}</SystemTableTd>
                                    <SystemTableTd align="right" className="py-1.5 font-mono font-semibold text-slate-900">{data.invoiceCode}</SystemTableTd>
                                </SystemTableRow>
                                <SystemTableRow>
                                    <SystemTableTd className="py-1.5 text-slate-500">{t('payment.serviceFee')}</SystemTableTd>
                                    <SystemTableTd align="right" className="py-1.5 tabular-nums text-slate-900">{formatCurrency(data.subtotal)}</SystemTableTd>
                                </SystemTableRow>
                                <SystemTableRow>
                                    <SystemTableTd className="py-1.5 text-slate-500">{t('payment.vat', {rate: vatPct})}</SystemTableTd>
                                    <SystemTableTd align="right" className="py-1.5 tabular-nums text-slate-900">{formatCurrency(data.vat)}</SystemTableTd>
                                </SystemTableRow>
                                <SystemTableRow>
                                    <SystemTableTd className="py-1.5 font-bold text-slate-900">{t('payment.total')}</SystemTableTd>
                                    <SystemTableTd align="right" className="py-1.5 font-semibold tabular-nums text-primary">{formatCurrency(data.total)}</SystemTableTd>
                                </SystemTableRow>
                            </SystemTableBody>
                        </SystemTable>
                    </div>
                </details>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
                    {!paid && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleContactAdmin}
                            aria-label={t('payment.contactAdminReconcile')}
                            title={t('payment.contactAdminReconcile')}
                            className="h-8 w-8 p-0"
                        >
                            <MessageCircleMore size={15} aria-hidden="true" />
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        isLoading={downloadReceipt.isPending}
                        onClick={() => downloadReceipt.mutate({id: data.invoiceId, code: data.invoiceCode})}
                        aria-label={t('payment.downloadPdf')}
                        title={t('payment.downloadPdf')}
                        className="h-8 w-8 border border-primary/30 bg-uav-red-light p-0 text-primary hover:bg-rose-100"
                    >
                        <Download size={15} aria-hidden="true" />
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={t('payment.print')}
                        title={t('payment.print')}
                        className="h-8 w-8 p-0"
                        onClick={() =>
                            printInvoice(
                                data,
                                {
                                    title: t('payment.printTitle'),
                                    bank: t('payment.bank'),
                                    accountName: t('payment.accountName'),
                                    accountNumber: t('payment.accountNumber'),
                                    content: t('payment.content'),
                                    item: t('payment.item'),
                                    serviceFee: t('payment.serviceFee'),
                                    vat: t('payment.vat', {rate: vatPct}),
                                    total: t('payment.total'),
                                    issued: t('payment.issuedOn'),
                                    due: t('payment.dueOn'),
                                },
                                formatCurrency,
                                date,
                                () => toast.error(t('payment.popupBlocked')),
                            )
                        }
                    >
                        <Printer size={15} aria-hidden="true" />
                    </Button>
                </div>
            </div>
        </div>
    );
}

function Row({label, value, action, mono, strong}: {label: string; value: string; action?: React.ReactNode; mono?: boolean; strong?: boolean}) {
    return (
        <div className="flex items-center gap-2.5 px-3 py-1.5">
            <dt className="w-32 shrink-0 text-xs text-slate-500">{label}</dt>
            <dd className={`m-0 min-w-0 flex-1 truncate ${mono ? 'font-mono' : ''} ${strong ? 'font-bold text-primary' : 'text-slate-900'}`} title={value}>{value}</dd>
            {action}
        </div>
    );
}

function CopyButton({label, onCopy}: {label: string; onCopy: () => void}) {
    const {t} = useI18n();
    return (
        <Button type="button" variant="ghost" size="sm" onClick={onCopy} aria-label={t('payment.copy', {label})} title={t('payment.copy', {label})}
                className="h-6 w-6 shrink-0 p-0 text-slate-400 hover:text-primary">
            <Copy size={14} />
        </Button>
    );
}
