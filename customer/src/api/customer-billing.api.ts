import {apiClient, API_ROUTES} from '@/lib/api';
import type {CustomerRefund, InvoiceEmailDispatchResult} from '@/types/billing.types';
import type {Invoice, PageResponse, ServicePlan, UserQuota} from '@/types/customer';

export const customerBillingService = {
    quota: (signal?: AbortSignal) => apiClient.get<UserQuota>(API_ROUTES.billing.subscription, {signal}),
    plans: (signal?: AbortSignal) => apiClient.get<ServicePlan[]>(API_ROUTES.billing.plans, {signal}),
    invoices: (page = 0, signal?: AbortSignal) =>
        apiClient.get<PageResponse<Invoice>>(`${API_ROUTES.billing.invoices}?page=${page}&size=20`, {signal}),
    refunds: (signal?: AbortSignal) => apiClient.get<CustomerRefund[]>(API_ROUTES.billing.refunds, {signal}),
    chooseRefundAccount: (id: number, bankAccountId: number) =>
        apiClient.put<CustomerRefund>(API_ROUTES.billing.refundAccount(id), {bankAccountId}),
    payInvoice: (id: number) => apiClient.post(API_ROUTES.billing.payInvoice(id)),
    downloadReceipt: (id: number) => apiClient.getBlob(API_ROUTES.billing.invoiceReceipt(id)),
    sendInvoiceEmail: (id: number) => apiClient.post<InvoiceEmailDispatchResult>(API_ROUTES.billing.sendInvoiceEmail(id)),
};
