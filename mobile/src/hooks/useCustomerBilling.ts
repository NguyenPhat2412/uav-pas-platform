import {useEffect, useRef, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {bankTransferService, customerBillingService} from '@/api/customer-billing.api';
import {ApiError} from '@/lib/api/core';
import {sessionStore} from '@/lib/api/session';
import {realtimeWs, type RealtimeServerFrame} from '@/lib/realtime/realtime-ws';
import {useAuth} from '@/providers/AuthContext';
import {billingKeys} from '@/shared/hooks/billing-query-keys';
import {queryKeys} from '@/shared/lib/query';
import type {BankTransferInstructions, CustomerRefund, InvoiceEmailDispatchResult} from '@/shared/types/billing.types';
import type {Invoice, InvoiceStatus, PageResponse} from '@/shared/types/customer';

export interface InvoiceSettlementEvent {
    invoiceId: number;
    invoiceCode: string;
    status: string;
    timestamp: string;
}

let lastBillingFrame: RealtimeServerFrame | null = null;

/** Live WebSocket listener for INVOICE_UPDATED events so VietQR bank transfers settle immediately on iOS. */
export function useBillingRealtime(watchInvoiceId?: number) {
    const {user} = useAuth();
    const client = useQueryClient();
    const userId = user?.id;

    const [wsConnected, setWsConnected] = useState<boolean>(() => realtimeWs.isConnected());
    const [lastSettledInvoice, setLastSettledInvoice] = useState<InvoiceSettlementEvent | null>(null);

    useEffect(() => {
        realtimeWs.syncAccessToken(sessionStore.read()?.accessToken ?? null);
    }, [userId]);

    useEffect(() => {
        if (userId == null) return;

        const unsubStatus = realtimeWs.subscribeStatus(setWsConnected);
        const unsubFrames = realtimeWs.subscribe(frame => {
            if (frame.type !== 'INVOICE_UPDATED') return;

            if (
                frame.status === 'PAID' &&
                (watchInvoiceId === undefined || frame.invoiceId === watchInvoiceId)
            ) {
                setLastSettledInvoice({
                    invoiceId: frame.invoiceId,
                    invoiceCode: frame.invoiceCode,
                    status: frame.status,
                    timestamp: frame.timestamp,
                });
            }

            if (lastBillingFrame === frame) return;
            lastBillingFrame = frame;

            client.setQueryData<BankTransferInstructions>(
                billingKeys.customer(userId, 'bank-transfer', frame.invoiceId),
                prev => (prev ? {...prev, status: frame.status} : prev),
            );
            client.setQueryData<PageResponse<Invoice>>(
                billingKeys.customer(userId, 'invoices'),
                prev =>
                    prev
                        ? {
                              ...prev,
                              content: prev.content.map(inv =>
                                  inv.id === frame.invoiceId
                                      ? {
                                            ...inv,
                                            status: frame.status as InvoiceStatus,
                                            escrowStatus:
                                                frame.status === 'PAID' &&
                                                (inv.providerId != null || inv.escrowStatus === 'UNFUNDED')
                                                    ? 'HELD'
                                                    : inv.escrowStatus,
                                        }
                                      : inv,
                              ),
                          }
                        : prev,
            );
            void client.invalidateQueries({queryKey: billingKeys.customer(userId)});
            void client.invalidateQueries({queryKey: queryKeys.feature(userId, 'customer')});
            void client.invalidateQueries({queryKey: queryKeys.feature(userId, 'marketplace')});
        });

        return () => {
            unsubFrames();
            unsubStatus();
        };
    }, [client, userId, watchInvoiceId]);

    return {wsConnected, lastSettledInvoice};
}

/** Lightweight query for the signed-in user's service plan and SAR/AI entitlement. */
export function useMyQuota(enabled = true) {
    const {user} = useAuth();
    return useQuery({
        queryKey: billingKeys.customer(user?.id, 'quota'),
        queryFn: ({signal}) => customerBillingService.quota(signal),
        enabled: !!user && enabled,
        staleTime: 60_000,
        retry: false,
    });
}

/** Quota, invoices, plans, and real-time payment settlement status of the signed-in customer. */
export function useBilling() {
    const {user} = useAuth();
    const enabled = !!user;
    const {wsConnected, lastSettledInvoice} = useBillingRealtime();
    return {
        quota: useQuery({queryKey: billingKeys.customer(user?.id, 'quota'), queryFn: ({signal}) => customerBillingService.quota(signal), enabled}),
        invoices: useQuery({queryKey: billingKeys.customer(user?.id, 'invoices'), queryFn: ({signal}) => customerBillingService.invoices(0, signal), enabled}),
        plans: useQuery({queryKey: billingKeys.customer(user?.id, 'plans'), queryFn: ({signal}) => customerBillingService.plans(signal), enabled}),
        wsConnected,
        lastSettledInvoice,
    };
}

export function isBankTransferUnconfiguredError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const status = 'status' in error ? (error as { status?: unknown }).status : undefined;
    const code = 'code' in error && typeof (error as { code?: unknown }).code === 'string'
        ? (error as { code: string }).code.toUpperCase()
        : '';
    const message = error instanceof Error ? error.message : '';
    return (
        code === 'PAYMENT_UNAVAILABLE' ||
        code === 'BANK_TRANSFER_NOT_CONFIGURED' ||
        (status === 503 && /not configured|chưa cấu hình|payment gateway/i.test(message))
    );
}

export function useBankTransferInstructions(invoiceId: number, enabled = true) {
    const {user} = useAuth();
    const client = useQueryClient();
    const previous = useRef<{ invoiceId: number; status?: string }>({invoiceId});
    useBillingRealtime(invoiceId);
    const query = useQuery({
        queryKey: billingKeys.customer(user?.id, 'bank-transfer', invoiceId),
        queryFn: ({signal}) => bankTransferService.instructions(invoiceId, signal),
        enabled: enabled && !!user && Number.isSafeInteger(invoiceId) && invoiceId > 0,
        retry: (failureCount, error) =>
            !isBankTransferUnconfiguredError(error) &&
            !(error instanceof ApiError && error.status === 404) &&
            failureCount < 1,
        refetchInterval: q => (q.state.data?.status === 'PENDING' ? 5000 : false),
    });
    const status = query.data?.status;
    useEffect(() => {
        if (previous.current.invoiceId === invoiceId && previous.current.status === 'PENDING' && status === 'PAID') {
            void client.invalidateQueries({queryKey: billingKeys.customer(user?.id)});
        }
        previous.current = {invoiceId, status};
    }, [client, invoiceId, status, user?.id]);
    return query;
}

export function useInvoiceRecord(invoiceId: number) {
    const {user} = useAuth();
    const query = useQuery({
        queryKey: billingKeys.customer(user?.id, 'invoices'),
        queryFn: ({signal}) => customerBillingService.invoices(0, signal),
        enabled: !!user && Number.isSafeInteger(invoiceId) && invoiceId > 0,
    });
    return query.data?.content.find(inv => inv.id === invoiceId) ?? null;
}

export function useBillingActions() {
    const {user} = useAuth();
    const client = useQueryClient();
    const refresh = () => client.invalidateQueries({queryKey: billingKeys.customer(user?.id)});
    return {
        refresh,
        subscribe: useMutation<Invoice | undefined, Error, string>({mutationFn: code => bankTransferService.subscribe(code), onSuccess: refresh, retry: false}),
        cancel: useMutation<Invoice, Error, number>({
            mutationFn: invoiceId => customerBillingService.cancel(invoiceId),
            onSuccess: refresh,
            retry: false,
        }),
        downloadReceipt: useMutation<string, Error, number>({
            mutationFn: (invoiceId: number) => customerBillingService.receiptDataUri(invoiceId),
            retry: false,
        }),
        sendEmail: useMutation<InvoiceEmailDispatchResult, Error, number>({
            mutationFn: (invoiceId: number) => customerBillingService.sendInvoiceEmail(invoiceId),
            onSuccess: result => {
                client.setQueryData<BankTransferInstructions>(
                    billingKeys.customer(user?.id, 'bank-transfer', result.invoiceId),
                    prev => (prev ? {...prev, lastEmailedTo: result.recipientEmail, lastEmailedAt: result.sentAt} : prev),
                );
                client.setQueryData<PageResponse<Invoice>>(
                    billingKeys.customer(user?.id, 'invoices'),
                    prev =>
                        prev
                            ? {
                                  ...prev,
                                  content: prev.content.map(inv =>
                                      inv.id === result.invoiceId
                                          ? {...inv, lastEmailedTo: result.recipientEmail, lastEmailedAt: result.sentAt}
                                          : inv,
                                  ),
                              }
                            : prev,
                );
                void refresh();
            },
            retry: false,
        }),
    };
}

/** The refund of one cancelled order; the billing status in the key reloads it when the order changes. */
export function useMissionRefund(missionId: number, billingStatus: string | undefined, enabled: boolean) {
    const {user} = useAuth();
    return useQuery({
        queryKey: billingKeys.customer(user?.id, 'refunds', billingStatus),
        queryFn: ({signal}) => customerBillingService.refunds(signal),
        enabled: !!user && enabled,
        select: refunds => refunds.find(refund => refund.missionId === missionId) ?? null,
    });
}

export function useChooseRefundAccount() {
    const {user} = useAuth();
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({refundId, bankAccountId}: { refundId: number; bankAccountId: number }) =>
            customerBillingService.chooseRefundAccount(refundId, bankAccountId),
        onSuccess: updated => client.setQueriesData<CustomerRefund[]>(
            {queryKey: billingKeys.customer(user?.id, 'refunds')},
            refunds => refunds?.map(refund => refund.id === updated.id ? updated : refund),
        ),
        retry: false,
    });
}
