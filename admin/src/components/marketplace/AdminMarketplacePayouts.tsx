'use client';

import {useMemo, useState} from 'react';
import {CheckCircle2, Clock, Landmark, Layers, Plus, Wallet, XCircle} from 'lucide-react';
import {Alert, Button, SystemTable, SystemTableBody, SystemTableHead, SystemTableRow, SystemTableTd, SystemTableTh} from '@/components/ui';
import {AdminCreatePayoutDialog} from '@/components/marketplace/AdminCreatePayoutDialog';
import {
    MarketplaceCardListSkeleton,
    MarketplaceEmptyPanel,
    MarketplaceErrorPanel,
    MarketplacePagination,
    MarketplaceStatusTabs,
} from '@/components/marketplace/MarketplaceShared';
import {useAdminPaymentStatistics} from '@/hooks/useAdminDashboard';
import {useAdminPayouts, useAdminPayoutSummary, useProcessPayout} from '@/hooks/useAdminMarketplace';
import {
    formatMarketplaceVnd,
    sanitizeMarketplaceText,
    validatePayoutProcessInput,
} from '@/forms/admin-marketplace-form';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {AdminProviderPayout, PayoutStatus} from '@/types/marketplace.types';
import {readableErrorText} from '@/lib/api';

const isoDay = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function AdminMarketplacePayouts() {
    const {t} = useI18n();
    const {can} = useAuth();
    const canManagePayout = can('PAYOUT_MANAGE');
    const canViewPayments = can('USER_MANAGE');

    const {from: paymentFrom, to: paymentTo} = useMemo(() => {
        const today = new Date();
        const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29);
        return {from: isoDay(start), to: isoDay(today)};
    }, []);

    const [status, setStatus] = useState<PayoutStatus | ''>('');
    const [page, setPage] = useState(0);
    const [refById, setRefById] = useState<Record<number, string>>({});
    const [noteById, setNoteById] = useState<Record<number, string>>({});
    const [localError, setLocalError] = useState<string | null>(null);
    const [createOpen, setCreateOpen] = useState(false);

    const query = useAdminPayouts(status, page);
    const summary = useAdminPayoutSummary();
    const paymentStats = useAdminPaymentStatistics(paymentFrom, paymentTo);
    const processPayout = useProcessPayout();
    const payouts = query.data?.content ?? [];
    const fmtOrDash = (value?: number | null) => (value != null ? formatMarketplaceVnd(Number(value)) : '—');
    const summaryCards = [
        {label: t('adminCommerce.marketplace.payouts.summary.collected30d'), value: canViewPayments ? fmtOrDash(paymentStats.data?.period?.collected) : '—', accent: false},
        {label: t('adminCommerce.marketplace.payouts.summary.escrowHeld'), value: fmtOrDash(summary.data?.totalEscrowHeldVnd), accent: false},
        {label: t('adminCommerce.marketplace.payouts.summary.available'), value: fmtOrDash(summary.data?.totalAvailableVnd), accent: true},
        {label: t('adminCommerce.marketplace.payouts.summary.withdrawn'), value: fmtOrDash(summary.data?.totalWithdrawnVnd), accent: false},
    ];

    const handleProcess = (payout: AdminProviderPayout, approve: boolean) => {
        setLocalError(null);
        const checked = validatePayoutProcessInput({
            approve,
            rawBankTransferRef: refById[payout.id],
            rawAdminNote: noteById[payout.id],
        });
        if (!checked.ok) {
            setLocalError(
                checked.code === 'TRANSFER_REF_REQUIRED'
                    ? t('adminCommerce.marketplace.payouts.errRefRequired')
                    : t('adminCommerce.marketplace.payouts.errNoteRequired'),
            );
            return;
        }
        processPayout.mutate(
            {id: payout.id, payload: checked.payload},
            {
                onSuccess: () => {
                    toast.success(t('adminCommerce.marketplace.payouts.processedToast', {code: payout.code}));
                },
            },
        );
    };

    const statusTabs: { value: PayoutStatus | ''; label: string; icon: React.ReactNode }[] = [
        {
            value: '',
            label:
                status === '' && query.data?.totalElements != null
                    ? t('adminCommerce.marketplace.payouts.allStatuses', {count: query.data.totalElements})
                    : t('adminCommerce.common.all'),
            icon: <Layers size={14} aria-hidden="true"/>,
        },
        {value: 'PENDING', label: t('adminCommerce.marketplace.payouts.statusPending'), icon: <Clock size={14} aria-hidden="true"/>},
        {value: 'PAID', label: t('adminCommerce.marketplace.payouts.statusPaid'), icon: <CheckCircle2 size={14} aria-hidden="true"/>},
        {value: 'REJECTED', label: t('adminCommerce.marketplace.payouts.statusRejected'), icon: <XCircle size={14} aria-hidden="true"/>},
    ];

    return (
        <div className="space-y-4">
            <section className="space-y-4">
                <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                            <h1 className="m-0 flex items-center gap-2 text-lg font-semibold text-on-surface">
                                <Wallet size={20} className="shrink-0 text-primary" aria-hidden="true"/>
                                <span className="truncate">{t('adminCommerce.marketplace.payouts.pageTitle')}</span>
                            </h1>
                        </div>
                        {canManagePayout && (
                            <Button type="button" size="sm" onClick={() => setCreateOpen(true)} className="shrink-0 gap-1.5">
                                <Plus size={15} aria-hidden="true"/>
                                {t('adminCommerce.marketplace.payouts.createBtn')}
                            </Button>
                        )}
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {summaryCards.map(card => (
                            <div key={card.label} className="rounded-control border border-border bg-card px-3 py-2.5">
                                <span className="block text-[0.6875rem] font-medium text-muted">{card.label}</span>
                                <strong className={`mt-1 block text-base font-semibold leading-tight tabular-nums ${card.accent ? 'text-primary' : 'text-on-surface'}`}>
                                    {card.value}
                                </strong>
                            </div>
                        ))}
                    </div>
                    <MarketplaceStatusTabs
                        ariaLabel={t('adminCommerce.marketplace.payouts.filterAria')}
                        value={status}
                        items={statusTabs}
                        onChange={next => {
                            setStatus(next);
                            setPage(0);
                        }}
                    />
                </div>

                {(localError || processPayout.isError) && (
                    <Alert variant="error" role="alert" className="text-xs">
                        {localError ??
                            (processPayout.error instanceof Error
                                ? readableErrorText(processPayout.error.message)
                                : t('adminCommerce.marketplace.payouts.processError'))}
                    </Alert>
                )}

                <div>
                    {query.isLoading ? (
                        <MarketplaceCardListSkeleton rows={3}/>
                    ) : query.isError ? (
                        <MarketplaceErrorPanel
                            message={t('adminCommerce.marketplace.payouts.loadError')}
                            error={query.error}
                            onRetry={() => void query.refetch()}
                        />
                    ) : payouts.length === 0 ? (
                        <MarketplaceEmptyPanel
                            icon={<Wallet size={20} aria-hidden="true"/>}
                            title={t('adminCommerce.marketplace.payouts.emptyTitle')}
                            detail={t('adminCommerce.marketplace.payouts.emptyDetail')}
                            hasFilter={Boolean(status)}
                            onClearFilter={() => {
                                setStatus('');
                                setPage(0);
                            }}
                            onRefresh={() => void query.refetch()}
                        />
                    ) : (
                        <SystemTable
                            minWidthClass="min-w-[55rem]"
                            maxHeightClass="max-h-[calc(100dvh-16.5625rem)]"
                            className={`relative transition-opacity ${query.isPlaceholderData ? 'opacity-60' : ''}`}
                        >
                            <SystemTableHead>
                                <tr>
                                    <SystemTableTh>{t('adminCommerce.marketplace.payouts.col.code')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.marketplace.payouts.col.partner')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.marketplace.payouts.col.bank')}</SystemTableTh>
                                    <SystemTableTh align="right">{t('adminCommerce.marketplace.payouts.col.amount')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.marketplace.payouts.col.status')}</SystemTableTh>
                                    <SystemTableTh align="right">{t('adminCommerce.marketplace.payouts.col.process')}</SystemTableTh>
                                </tr>
                            </SystemTableHead>
                            <SystemTableBody>
                                {payouts.map(po => (
                                    <SystemTableRow key={po.id}>
                                        <SystemTableTd className="font-mono font-semibold whitespace-nowrap text-on-surface">
                                            {po.code}
                                        </SystemTableTd>
                                        <SystemTableTd>
                                            <strong className="block max-w-44 truncate text-[0.8125rem] font-semibold text-on-surface">
                                                {sanitizeMarketplaceText(po.providerDisplayName)}
                                            </strong>
                                            {po.providerNote && (
                                                <span className="block max-w-44 truncate text-[0.6875rem] text-muted">{po.providerNote}</span>
                                            )}
                                        </SystemTableTd>
                                        <SystemTableTd className="text-muted tabular-nums">
                                            <span className="inline-flex items-center gap-1 font-medium text-on-surface">
                                                <Landmark size={12} className="shrink-0 text-muted" aria-hidden="true"/>
                                                {po.bankName} · {po.bankAccountNumber}
                                            </span>
                                            <span className="block text-[0.6875rem]">{sanitizeMarketplaceText(po.bankAccountHolder)}</span>
                                        </SystemTableTd>
                                        <SystemTableTd align="right" className="font-bold whitespace-nowrap text-primary tabular-nums">
                                            {formatMarketplaceVnd(Number(po.amountVnd))}
                                        </SystemTableTd>
                                        <SystemTableTd className="whitespace-nowrap">
                                            <span className={`rounded-badge px-2 py-0.5 text-[0.7188rem] font-semibold ${
                                                po.status === 'PAID'
                                                    ? 'bg-slate-900 text-white'
                                                    : po.status === 'PENDING'
                                                      ? 'bg-amber-100 text-amber-800'
                                                      : 'bg-rose-100 text-danger'
                                            }`}>
                                                {po.status === 'PAID'
                                                    ? t('adminCommerce.marketplace.payouts.statusPaid')
                                                    : po.status === 'PENDING'
                                                      ? t('adminCommerce.marketplace.payouts.statusPending')
                                                      : t('adminCommerce.marketplace.payouts.statusRejected')}
                                            </span>
                                        </SystemTableTd>
                                        <SystemTableTd align="right">
                                            {po.status === 'PENDING' && canManagePayout ? (
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <input
                                                        type="text"
                                                        aria-label={`${t('adminCommerce.marketplace.payouts.refInputLabel')} ${po.code}`}
                                                        value={refById[po.id] ?? ''}
                                                        onChange={e => setRefById(s => ({...s, [po.id]: e.target.value}))}
                                                        placeholder={t('adminCommerce.marketplace.payouts.refPlaceholder')}
                                                        className="h-8 w-36 rounded-control border border-border-input bg-transparent px-2 font-mono text-xs focus:bg-background"
                                                    />
                                                    <input
                                                        type="text"
                                                        aria-label={`${t('adminCommerce.marketplace.payouts.noteInputLabel')} ${po.code}`}
                                                        value={noteById[po.id] ?? ''}
                                                        onChange={e => setNoteById(s => ({...s, [po.id]: e.target.value}))}
                                                        placeholder={t('adminCommerce.marketplace.payouts.notePlaceholder')}
                                                        className="h-8 w-32 rounded-control border border-border-input bg-transparent px-2 text-xs focus:bg-background"
                                                    />
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        disabled={processPayout.isPending}
                                                        aria-label={t('adminCommerce.marketplace.payouts.approveBtn')}
                                                        title={t('adminCommerce.marketplace.payouts.approveBtn')}
                                                        onClick={() => handleProcess(po, true)}
                                                        className="h-8 w-8 shrink-0 px-0"
                                                    >
                                                        <CheckCircle2 size={14} aria-hidden="true"/>
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="danger"
                                                        disabled={processPayout.isPending}
                                                        aria-label={t('adminCommerce.marketplace.payouts.rejectBtn')}
                                                        title={t('adminCommerce.marketplace.payouts.rejectBtn')}
                                                        onClick={() => handleProcess(po, false)}
                                                        className="h-8 w-8 shrink-0 px-0"
                                                    >
                                                        <XCircle size={14} aria-hidden="true"/>
                                                    </Button>
                                                </div>
                                            ) : po.bankTransferRef ? (
                                                <span className="font-mono text-xs text-muted">
                                                    {t('adminCommerce.marketplace.payouts.transferRefDone', {
                                                        ref: po.bankTransferRef,
                                                        by: po.processedBy || '—',
                                                    })}
                                                </span>
                                            ) : '—'}
                                        </SystemTableTd>
                                    </SystemTableRow>
                                ))}
                            </SystemTableBody>
                        </SystemTable>
                    )}
                    <MarketplacePagination
                        page={page}
                        size={query.data?.size ?? 20}
                        totalElements={query.data?.totalElements ?? 0}
                        onPageChange={setPage}
                    />
                </div>
            </section>
            <AdminCreatePayoutDialog
                open={createOpen}
                onClose={() => setCreateOpen(false)}
                wallets={summary.data?.wallets ?? []}
            />
        </div>
    );
}
