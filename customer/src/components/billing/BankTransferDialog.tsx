'use client';

import {useEffect, useRef} from 'react';
import {Landmark, X} from 'lucide-react';
import {BankTransferBody} from '@/components/billing/BankTransferBody';
import {BankTransferUnconfiguredState} from '@/components/billing/BankTransferUnconfiguredState';
import {Alert, Button, Spinner} from '@/components/ui';
import {
    isBankTransferUnconfiguredError,
    useBankTransferInstructions,
} from '@/hooks/useCustomerBilling';
import {useDialogFocusTrap} from '@/hooks/useDialogFocusTrap';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {Invoice} from '@/types/customer';
import {readableErrorText} from '@/lib/api';

export interface BankTransferDialogProps {
    invoiceId: number;
    invoice?: Invoice | null;
    transferConfigured?: boolean;
    onClose: () => void;
}

/** VietQR / NAPAS 247 payment for one invoice with instant WebSocket confirmation and 1-click Admin support. */
export function BankTransferDialog({
    invoiceId,
    invoice,
    transferConfigured = true,
    onClose,
}: BankTransferDialogProps) {
    const {t} = useI18n();
    const dialogRef = useRef<HTMLElement>(null);
    useDialogFocusTrap(dialogRef, true, onClose);
    const query = useBankTransferInstructions(invoiceId, transferConfigured);
    const prevStatusRef = useRef<{invoiceId: number; status?: string}>({invoiceId});

    const settledNow =
        query.lastSettledInvoice?.invoiceId === invoiceId && query.lastSettledInvoice.status === 'PAID';
    const effectiveStatus = settledNow ? 'PAID' : query.data?.status;

    useEffect(() => {
        if (
            prevStatusRef.current.invoiceId === invoiceId &&
            prevStatusRef.current.status === 'PENDING' &&
            effectiveStatus === 'PAID'
        ) {
            toast.success(t('payment.paidSuccess'));
        }
        prevStatusRef.current = {invoiceId, status: effectiveStatus};
    }, [effectiveStatus, invoiceId, t]);

    const handleCheckNow = async () => {
        const result = await query.refetch();
        if (result.data?.status === 'PENDING' && !settledNow) {
            toast.info(t('payment.stillPending'));
        }
    };

    const unconfigured =
        !transferConfigured ||
        (query.isError && isBankTransferUnconfiguredError(query.error)) ||
        (Boolean(query.data) && !query.data?.accountNumber && !query.data?.qrPayload && effectiveStatus === 'PENDING');

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4"
            role="presentation"
            onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
            <section
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="bank-transfer-title"
                tabIndex={-1}
                className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[51.25rem] flex-col overflow-hidden rounded-dialog bg-card text-card-foreground shadow-2xl"
            >
                <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <h2 id="bank-transfer-title" className="m-0 flex items-center gap-2 text-base font-semibold text-slate-900">
                            <Landmark size={18} className="shrink-0 text-primary" aria-hidden="true" />
                            <span className="truncate">{t('payment.title')}</span>
                        </h2>
                        {(query.data?.invoiceCode || invoice?.code) && (
                            <span className="hidden rounded-control border border-border bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600 sm:inline-block">
                                {query.data?.invoiceCode || invoice?.code}
                            </span>
                        )}
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onClose}
                        aria-label={t('payment.close')}
                        data-autofocus="true"
                        className="h-8 w-8 shrink-0 p-0 text-slate-400 hover:text-slate-700"
                    >
                        <X size={18} />
                    </Button>
                </header>

                <div className="min-h-0 flex-1 overflow-y-auto">
                {unconfigured ? (
                    <BankTransferUnconfiguredState invoiceId={invoiceId} invoice={invoice} onClose={onClose} />
                ) : query.isPending ? (
                    <div className="grid gap-0 md:grid-cols-[16.25rem_minmax(0,1fr)]">
                        <Spinner size="sm" label={t('payment.loading')} className="sr-only" />
                        <div className="flex flex-col items-center justify-center gap-3 border-b border-border bg-slate-50 p-5 md:border-b-0 md:border-r">
                            <div className="h-48 w-48 animate-pulse rounded-card bg-slate-200" />
                            <div className="h-6 w-32 animate-pulse rounded-control bg-slate-200" />
                            <div className="h-3.5 w-40 animate-pulse rounded-control bg-slate-200" />
                        </div>
                        <div className="space-y-3 p-5">
                            <div className="h-9 animate-pulse rounded-control bg-slate-100" />
                            <div className="space-y-1.5">
                                {[0, 1, 2, 3, 4].map((i) => (
                                    <div key={i} className="h-8 animate-pulse rounded-control bg-slate-100" />
                                ))}
                            </div>
                            <div className="h-9 animate-pulse rounded-control bg-slate-100" />
                        </div>
                    </div>
                ) : query.isError ? (
                    <Alert variant="error" className="rounded-none border-0 border-l-4">
                        {query.error instanceof Error ? readableErrorText(query.error.message) : t('payment.loadError')}
                    </Alert>
                ) : (
                    <BankTransferBody
                        data={{...query.data, status: effectiveStatus ?? query.data.status}}
                        wsConnected={query.wsConnected}
                        isChecking={query.isFetching}
                        onCheckNow={handleCheckNow}
                        onClose={onClose}
                    />
                )}
                </div>
            </section>
        </div>
    );
}
