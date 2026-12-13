'use client';

import {useState} from 'react';
import {AlertTriangle, CheckCircle2, Download, FilePlus2, Landmark, Mail, Radio, Settings2} from 'lucide-react';
import {
    ConfirmBankTransferDialog,
    CreateInvoiceDialog,
    PaymentGatewayModal,
} from '@/components/billing/invoices/AdminInvoiceDialogs';
import {Pagination} from '@/components/data/Pagination';
import {QueryState} from '@/components/data/WorkspaceState';
import {FilterSelect} from '@/components/shared/FilterSelect';
import {Alert, Badge, Button, StatusBadge} from '@/components/ui';
import {
    useAdminBillingRealtime,
    useAdminInvoices,
    useDownloadAdminInvoiceReceipt,
    usePaymentGatewayConfig,
    useSendAdminInvoiceEmail,
} from '@/hooks/useBillingAdmin';
import {formatShortDate} from '@/lib/format';
import {planName} from '@/lib/presentation';
import {cn} from '@/lib/utils';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {Invoice} from '@/types';
import type {InvoiceFilterKey, InvoiceFilters} from '@/types/billing.types';

const filters: InvoiceFilterKey[] = ['ALL', 'PENDING', 'OVERDUE', 'PAID', 'FAILED', 'CANCELLED'];

const toFilters = (key: InvoiceFilterKey): InvoiceFilters =>
    key === 'ALL' ? {} : key === 'OVERDUE' ? {overdue: true} : {status: key};

export function AdminInvoicesPanel() {
    const {t, formatDate, formatCurrency} = useI18n();
    const [filter, setFilter] = useState<InvoiceFilterKey>('ALL');
    const [page, setPage] = useState(0);
    const [creating, setCreating] = useState(false);
    const [configuringGateway, setConfiguringGateway] = useState(false);
    const [confirmingInvoice, setConfirmingInvoice] = useState<Invoice | null>(null);
    const [notice, setNotice] = useState('');

    const {wsConnected} = useAdminBillingRealtime(true);
    const gatewayQuery = usePaymentGatewayConfig();
    const gateway = gatewayQuery.data;

    const downloadReceipt = useDownloadAdminInvoiceReceipt({
        onError: error => toast.error(error instanceof Error ? error.message : t('admin.invoices.downloadPdfFailed')),
    });
    const sendInvoiceEmail = useSendAdminInvoiceEmail({
        onSuccess: res => toast.success(t('admin.invoices.sendEmailSent', {invoiceCode: res.invoiceCode, recipientEmail: res.recipientEmail})),
        onError: error => toast.error(error instanceof Error ? error.message : t('admin.invoices.sendEmailFailed')),
    });

    const query = useAdminInvoices(page, toFilters(filter));
    const [now] = useState(() => Date.now());
    const isOverdue = (inv: Invoice) => inv.status === 'PENDING' && !!inv.dueDate && new Date(inv.dueDate).getTime() < now;
    const date = (value?: string) => formatShortDate(value, formatDate);

    return (
        <div className="space-y-4">
            {gateway && !gateway.bankTransferConfigured && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-amber-300 bg-amber-50/75 px-4 py-3 text-xs text-amber-900">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <AlertTriangle size={17} className="shrink-0 text-amber-600"/>
                        <div>
                            <strong className="font-bold">Tài khoản nhận chuyển khoản VietQR chưa được thiết lập</strong>
                            <p className="m-0 mt-0.5 text-amber-800">
                                Thiết lập mã BIN ngân hàng, số tài khoản và chủ tài khoản để khách hàng quét mã VietQR trực tiếp trên hóa đơn.
                            </p>
                        </div>
                    </div>
                    <Button type="button" variant="primary" size="sm" leftIcon={<Landmark size={14}/>}
                            onClick={() => setConfiguringGateway(true)}>
                        Thiết lập VietQR ngay
                    </Button>
                </div>
            )}

            {gateway && gateway.bankTransferConfigured && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border bg-card px-4 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2 text-slate-700">
                        <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                            <CheckCircle2 size={15} className="text-uav-blue"/>
                            VietQR / NAPAS 247:
                        </span>
                        <span className="font-semibold">{gateway.bankName || gateway.bankBin}</span>
                        <span className="text-slate-300">·</span>
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-900">{gateway.accountNumber}</code>
                        <span className="text-slate-300">·</span>
                        <span className="font-medium text-slate-600">{gateway.accountName}</span>
                        <Badge variant="outline" size="sm">GTGT {Math.round(gateway.vatRate * 1000) / 10}%</Badge>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                            <Radio size={12} className={cn(wsConnected ? 'text-primary' : 'text-slate-400')}/>
                            {wsConnected ? 'Đồng bộ thời gian thực' : 'Đang kết nối lại'}
                        </span>
                        <Button type="button" variant="ghost" size="sm"
                                aria-label="Cấu hình thanh toán"
                                title="Cấu hình thanh toán"
                                onClick={() => setConfiguringGateway(true)}
                                className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground">
                            <Settings2 size={13} aria-hidden="true"/>
                        </Button>
                    </div>
                </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
                <FilterSelect
                    label={t('admin.invoices.col.status')}
                    value={filter}
                    onChange={key => {
                        setFilter(key);
                        setPage(0);
                    }}
                    options={filters.map(key => ({value: key, label: t(`admin.invoices.filter.${key}`)}))}
                />
                <div className="ml-auto flex flex-wrap items-center gap-2">
                    {!gateway && (
                        <Button type="button" variant="ghost" size="sm"
                                aria-label="Cổng thanh toán VietQR"
                                title="Cổng thanh toán VietQR"
                                onClick={() => setConfiguringGateway(true)}
                                className="h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground">
                            <Landmark size={14} aria-hidden="true"/>
                        </Button>
                    )}
                    <Button type="button" variant="primary" size="sm" leftIcon={<FilePlus2 size={15} aria-hidden="true"/>}
                            onClick={() => setCreating(true)}>
                        {t('admin.invoices.create')}
                    </Button>
                </div>
            </div>

            {notice && <Alert variant="info" role="status">{notice}</Alert>}

            <div className="bg-transparent">
                <QueryState query={query}>{query.data && <>
                    {query.data.content.length ? (
                        <div className="max-h-[calc(100dvh-290px)] overflow-auto" tabIndex={0} aria-label={t('admin.invoices.table')}>
                            <table className="w-full min-w-[760px] table-fixed border-collapse bg-transparent text-left text-[13px]">
                                <thead className="sticky top-0 z-10 border-y border-border bg-background text-[11px] font-semibold uppercase tracking-wide text-slate-500 [&_th]:whitespace-nowrap">
                                <tr>
                                    <th className="w-[172px] px-3 py-2.5">{t('admin.invoices.col.code')} / {t('admin.invoices.col.customer')}</th>
                                    <th className="px-3 py-2.5">{t('admin.invoices.col.item')}</th>
                                    <th className="w-[116px] px-3 py-2.5 text-right">{t('admin.invoices.col.amount')}</th>
                                    <th className="w-[132px] px-3 py-2.5">{t('admin.invoices.col.status')}</th>
                                    <th className="w-[92px] px-3 py-2.5">{t('admin.invoices.col.dueAndPaid')}</th>
                                    <th className="sticky right-0 w-[180px] bg-background px-3 py-2.5 text-right">{t('admin.invoices.col.actions')}</th>
                                </tr>
                                </thead>
                                <tbody>
                                {query.data.content.map(inv => (
                                    <tr key={inv.id} className="group border-b border-border/70 align-top hover:bg-slate-900/[0.03]">
                                            <td className="px-3 py-2.5">
                                                <span className="block truncate font-mono text-xs font-semibold text-slate-900">{inv.code}</span>
                                                <span className="mt-0.5 block truncate text-xs text-slate-600">@{inv.username}</span>
                                                {inv.notes && (
                                                    <span className="mt-0.5 block truncate font-sans text-[11px] font-normal text-slate-400" title={inv.notes}>
                                                        {inv.notes}
                                                    </span>
                                                )}
                                                {inv.lastEmailedTo && (
                                                    <span
                                                        className="mt-0.5 flex items-center gap-1 text-[11px] font-normal text-slate-500"
                                                        title={inv.lastEmailedAt ? formatDate(inv.lastEmailedAt, {dateStyle: 'short', timeStyle: 'short'}) : undefined}
                                                    >
                                                        <Mail size={11} className="shrink-0 text-uav-blue" aria-hidden="true"/>
                                                        <span className="truncate">{t('admin.invoices.emailedTo', {email: inv.lastEmailedTo})}</span>
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2.5 text-slate-600">
                                                <span className="line-clamp-2">{inv.missionTitle || (inv.planName ? planName(inv.planName) : '—')}</span>
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                                                <span>{formatCurrency(inv.amount)}</span>
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <div className="flex flex-wrap items-center gap-1">
                                                    <StatusBadge
                                                        status={inv.status === 'PAID' ? 'COMPLETED' : inv.status}
                                                        label={t(`admin.invoices.status.${inv.status}`)}
                                                        className={inv.status === 'PAID' ? 'border-slate-900 bg-slate-900 text-white [&>span]:bg-white' : undefined}
                                                    />
                                                    {isOverdue(inv) && (
                                                        <Badge variant="error" size="sm" icon={<AlertTriangle size={12} aria-hidden="true"/>}>
                                                            {t('admin.invoices.overdue')}
                                                        </Badge>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-2.5 text-xs tabular-nums">
                                                <span className={cn('block', isOverdue(inv) ? 'font-semibold text-red-700' : 'text-slate-700')}>{date(inv.dueDate)}</span>
                                                {inv.paidAt && <span className="mt-0.5 block text-[11px] text-slate-500">{date(inv.paidAt)}</span>}
                                            </td>
                                            <td className="sticky right-0 bg-background px-3 py-2.5 text-right">
                                                <div className="flex flex-wrap items-center justify-end gap-1">
                                                    {inv.status === 'PENDING' && (
                                                        <Button type="button" variant="primary" size="sm"
                                                                onClick={() => setConfirmingInvoice(inv)} className="h-7 whitespace-nowrap px-2 text-xs">
                                                            {t('admin.invoices.confirm')}
                                                        </Button>
                                                    )}
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        isLoading={sendInvoiceEmail.isPending && sendInvoiceEmail.variables === inv.id}
                                                        leftIcon={<Mail size={13} aria-hidden="true"/>}
                                                        onClick={() => sendInvoiceEmail.mutate(inv.id)}
                                                        aria-label={t('admin.invoices.sendEmailAria', {code: inv.code})}
                                                        title={t('admin.invoices.sendEmailAria', {code: inv.code})}
                                                        className="h-7 w-7 shrink-0 justify-center border-0 bg-transparent px-0 text-xs text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                                    />
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        isLoading={downloadReceipt.isPending && downloadReceipt.variables?.id === inv.id}
                                                        leftIcon={<Download size={13} aria-hidden="true"/>}
                                                        onClick={() => downloadReceipt.mutate({id: inv.id, code: inv.code})}
                                                        aria-label={t('admin.invoices.downloadPdfAria', {code: inv.code})}
                                                        title={t('admin.invoices.downloadPdfAria', {code: inv.code})}
                                                        className="h-7 w-7 shrink-0 justify-center border-0 bg-transparent px-0 text-xs text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                                    />
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p className="px-6 py-12 text-center text-[13px] text-slate-500">
                                {t(filter === 'ALL' ? 'admin.invoices.empty' : 'admin.invoices.emptyFilter')}
                            </p>
                        )}
                    <Pagination page={page} totalPages={query.data.totalPages} total={query.data.totalElements} onChange={setPage}/>
                </>}</QueryState>
            </div>

            {creating && (
                <CreateInvoiceDialog
                    onClose={() => setCreating(false)}
                    onCreated={code => {
                        setCreating(false);
                        setNotice(t('admin.invoices.created', {code}));
                    }}
                />
            )}

            {confirmingInvoice && (
                <ConfirmBankTransferDialog
                    invoice={confirmingInvoice}
                    onClose={() => setConfirmingInvoice(null)}
                />
            )}

            {configuringGateway && (
                <PaymentGatewayModal onClose={() => setConfiguringGateway(false)}/>
            )}
        </div>
    );
}
