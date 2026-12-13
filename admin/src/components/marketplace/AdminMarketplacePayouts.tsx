'use client';

import {useState} from 'react';
import {CheckCircle2, Clock, Landmark, Layers, Wallet, XCircle} from 'lucide-react';
import {Alert, Button} from '@/components/ui';
import {
    MarketplaceCardListSkeleton,
    MarketplaceEmptyPanel,
    MarketplaceErrorPanel,
    MarketplacePagination,
    MarketplaceStatusTabs,
} from '@/components/marketplace/MarketplaceShared';
import {useAdminPayouts, useProcessPayout} from '@/hooks/useAdminMarketplace';
import {
    formatMarketplaceVnd,
    sanitizeMarketplaceText,
    validatePayoutProcessInput,
} from '@/forms/admin-marketplace-form';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {AdminProviderPayout, PayoutStatus} from '@/types/marketplace.types';

export function AdminMarketplacePayouts() {
    const {t} = useI18n();
    const {can} = useAuth();
    const canManagePayout = can('PAYOUT_MANAGE');

    const [status, setStatus] = useState<PayoutStatus | ''>('');
    const [page, setPage] = useState(0);
    const [refById, setRefById] = useState<Record<number, string>>({});
    const [noteById, setNoteById] = useState<Record<number, string>>({});
    const [localError, setLocalError] = useState<string | null>(null);

    const query = useAdminPayouts(status, page);
    const processPayout = useProcessPayout();
    const payouts = query.data?.content ?? [];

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
                    : t('common.all'),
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
                                ? processPayout.error.message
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
                        <div className={`relative max-h-[calc(100dvh-265px)] overflow-auto transition-opacity ${query.isPlaceholderData ? 'opacity-60' : ''}`}>
                            <table className="w-full min-w-[880px] border-collapse bg-transparent text-left text-[13px]">
                                <thead className="sticky top-0 z-10 border-y border-border bg-background text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="py-2.5 pr-3 pl-1">Mã lệnh</th>
                                        <th className="px-3 py-2.5">Đối tác</th>
                                        <th className="px-3 py-2.5">Ngân hàng nhận</th>
                                        <th className="px-3 py-2.5 text-right">Số tiền</th>
                                        <th className="px-3 py-2.5">Trạng thái</th>
                                        <th className="py-2.5 pr-1 pl-3 text-right">Xử lý</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {payouts.map(po => (
                                        <tr key={po.id} className="border-b border-border/70 align-middle transition-colors hover:bg-slate-900/[0.03]">
                                            <td className="py-2.5 pr-3 pl-1 font-mono text-xs font-semibold whitespace-nowrap text-on-surface">
                                                {po.code}
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <strong className="block max-w-44 truncate text-[13px] font-semibold text-on-surface">
                                                    {sanitizeMarketplaceText(po.providerDisplayName)}
                                                </strong>
                                                {po.providerNote && (
                                                    <span className="block max-w-44 truncate text-[11px] text-muted">{po.providerNote}</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2.5 text-xs text-muted tabular-nums">
                                                <span className="inline-flex items-center gap-1 font-medium text-on-surface">
                                                    <Landmark size={12} className="shrink-0 text-muted" aria-hidden="true"/>
                                                    {po.bankName} · {po.bankAccountNumber}
                                                </span>
                                                <span className="block text-[11px]">{sanitizeMarketplaceText(po.bankAccountHolder)}</span>
                                            </td>
                                            <td className="px-3 py-2.5 text-right font-bold whitespace-nowrap text-primary tabular-nums">
                                                {formatMarketplaceVnd(Number(po.amountVnd))}
                                            </td>
                                            <td className="px-3 py-2.5 whitespace-nowrap">
                                                <span className={`rounded-badge px-2 py-0.5 text-[11.5px] font-semibold ${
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
                                            </td>
                                            <td className="py-2.5 pr-1 pl-3 text-right">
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
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <MarketplacePagination
                        page={page}
                        size={query.data?.size ?? 20}
                        totalElements={query.data?.totalElements ?? 0}
                        onPageChange={setPage}
                    />
                </div>
            </section>
        </div>
    );
}
