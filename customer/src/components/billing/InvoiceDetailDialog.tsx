'use client';

import {Download, Mail, MessageCircleMore} from 'lucide-react';
import {Button, ModalDialog, StatusBadge} from '@/components/ui';
import {openPublicSupportWidget} from '@/hooks/usePublicSupport';
import {planName} from '@/lib/presentation';
import {useI18n} from '@/providers/I18nContext';
import type {Invoice} from '@/types/customer';
import {buildInvoiceSupportPrompt} from '@/utils/invoice-print';

export interface InvoiceDetailDialogProps {
    invoice: Invoice | null;
    onClose: () => void;
    transferEnabled: boolean;
    downloading: boolean;
    sendingEmail: boolean;
    onPay: (invoice: Invoice) => void;
    onDownloadReceipt: (id: number, code: string) => void;
    onSendEmail?: (id: number) => void;
}

export function InvoiceDetailDialog({
    invoice,
    onClose,
    transferEnabled,
    downloading,
    sendingEmail,
    onPay,
    onDownloadReceipt,
    onSendEmail,
}: InvoiceDetailDialogProps) {
    const {t, formatDate: formatLocalDate, formatCurrency} = useI18n();
    const formatDate = (value?: string) => (value ? formatLocalDate(value, {dateStyle: 'short'}) : '—');

    if (!invoice) return null;

    const description = invoice.missionTitle ?? (invoice.planName ? planName(invoice.planName) : invoice.notes ?? '—');

    return (
        <ModalDialog
            open={Boolean(invoice)}
            onClose={onClose}
            title={invoice.code}
            closeLabel={t('common.close')}
            maxWidth="md"
            badge={
                <StatusBadge
                    status={invoice.status === 'PAID' ? 'COMPLETED' : invoice.status}
                    label={t(`billingPage.status.${invoice.status}`)}
                    className={invoice.status === 'PAID' ? 'border-slate-900 bg-slate-900 text-white [&>span]:bg-white' : undefined}
                />
            }
            footer={
                <>
                    {onSendEmail && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            isLoading={sendingEmail}
                            aria-label={t('billingPage.sendEmail')}
                            title={t('billingPage.sendEmail')}
                            className="h-9 w-9 p-0"
                            onClick={() => onSendEmail(invoice.id)}
                        >
                            <Mail size={15} aria-hidden="true"/>
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        isLoading={downloading}
                        aria-label={t('billingPage.downloadPdf')}
                        title={t('billingPage.downloadPdf')}
                        className="h-9 w-9 p-0"
                        onClick={() => onDownloadReceipt(invoice.id, invoice.code)}
                    >
                        <Download size={15} aria-hidden="true"/>
                    </Button>
                    {invoice.status === 'PENDING' && transferEnabled && (
                        <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() => {
                                onClose();
                                onPay(invoice);
                            }}
                        >
                            {t('billingPage.viewPayment')}
                        </Button>
                    )}
                    {invoice.status === 'PENDING' && !transferEnabled && (
                        <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            aria-label={t('payment.contactAdminReconcile')}
                            title={t('payment.contactAdminReconcile')}
                            className="h-9 w-9 p-0"
                            onClick={() => {
                                onClose();
                                openPublicSupportWidget({
                                    topic: 'PRICING_PLAN',
                                    prompt: buildInvoiceSupportPrompt(invoice.code, formatCurrency(invoice.amount), transferEnabled),
                                });
                            }}
                        >
                            <MessageCircleMore size={15} aria-hidden="true"/>
                        </Button>
                    )}
                </>
            }
        >
            <dl className="m-0 divide-y divide-slate-100 text-sm tabular-nums">
                <div className="flex items-start justify-between gap-4 py-2.5">
                    <dt className="text-slate-500">{t('billingPage.description')}</dt>
                    <dd className="m-0 text-right font-semibold text-slate-900">{description}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-500">{t('billingPage.amount')}</dt>
                    <dd className="m-0 text-lg font-extrabold text-primary">{formatCurrency(invoice.amount)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-500">{t('billingPage.issuedOn')}</dt>
                    <dd className="m-0 font-medium text-slate-800">{formatDate(invoice.createdAt)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-500">{t('billingPage.dueDate')}</dt>
                    <dd className="m-0 font-medium text-slate-800">{formatDate(invoice.dueDate)}</dd>
                </div>
                {invoice.paidAt && (
                    <div className="flex items-center justify-between gap-4 py-2.5">
                        <dt className="text-slate-500">{t('billingPage.status.PAID')}</dt>
                        <dd className="m-0 font-medium text-slate-800">{formatDate(invoice.paidAt)}</dd>
                    </div>
                )}
                {invoice.lastEmailedTo && (
                    <div className="flex items-center justify-between gap-4 py-2.5">
                        <dt className="text-slate-500">Email</dt>
                        <dd className="m-0 font-medium text-slate-800">{invoice.lastEmailedTo}</dd>
                    </div>
                )}
            </dl>
        </ModalDialog>
    );
}
