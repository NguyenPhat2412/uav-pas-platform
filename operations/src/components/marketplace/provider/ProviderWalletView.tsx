'use client';

import {type FormEvent, useState} from 'react';
import Link from 'next/link';
import {
    ArrowUpRight,
    Banknote,
    Clock,
    CreditCard,
    Landmark,
    Lock,
    RefreshCw,
    ShieldAlert,
    ShieldCheck,
    Wallet,
} from 'lucide-react';
import {
    Alert,
    Button,
    ModalDialog,
    OptionalMark,
    RequiredMark,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {
    useMyProviderProfile,
    useMyProviderWallet,
    useRequestProviderPayout,
} from '@/hooks/useMarketplace';
import {
    extractActionableError,
    formatVndCompact,
    sanitizeEntityName,
} from '@/forms/marketplace-forms';
import {displayLabel} from '@/lib/presentation';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';

const INPUT_CLASS =
    'h-[2.25rem] w-full rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20';

export function ProviderWalletView() {
    const {t, formatDate} = useI18n();
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;
    const walletQuery = useMyProviderWallet(Boolean(profile));
    const wallet = walletQuery.data;
    const requestPayout = useRequestProviderPayout();

    const [withdrawOpen, setWithdrawOpen] = useState(false);
    const [withdrawAmount, setWithdrawAmount] = useState('');
    const [withdrawNote, setWithdrawNote] = useState('');
    const [withdrawError, setWithdrawError] = useState('');

    const hasBank = Boolean(wallet?.bankName && wallet?.bankAccountNumber);
    const canWithdraw = Boolean(wallet && hasBank && wallet.availableBalanceVnd > 0);
    const bankSummary =
        wallet && hasBank
            ? `${wallet.bankName} · ${wallet.bankAccountNumber}${wallet.bankAccountHolder ? ` · ${sanitizeEntityName(wallet.bankAccountHolder)}` : ''}`
            : '';

    const openWithdrawModal = () => {
        setWithdrawAmount('');
        setWithdrawNote('');
        setWithdrawError('');
        setWithdrawOpen(true);
    };

    const closeWithdrawModal = () => {
        if (requestPayout.isPending) return;
        setWithdrawOpen(false);
        setWithdrawAmount('');
        setWithdrawNote('');
        setWithdrawError('');
    };

    const handlePresetHalf = () => {
        if (!wallet) return;
        const half = Math.floor(wallet.availableBalanceVnd / 2);
        const rounded = half >= 1000 ? Math.floor(half / 1000) * 1000 : half;
        setWithdrawAmount(String(rounded));
        setWithdrawError('');
    };

    const handlePresetMax = () => {
        if (!wallet) return;
        setWithdrawAmount(String(Math.floor(wallet.availableBalanceVnd)));
        setWithdrawError('');
    };

    const handleWithdrawSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!wallet) return;
        const amountVnd = Number(withdrawAmount);
        if (!Number.isFinite(amountVnd) || amountVnd < 1000 || amountVnd > wallet.availableBalanceVnd) {
            setWithdrawError(t('opsMarketplace.wallet.withdraw.invalidAmountError'));
            return;
        }
        setWithdrawError('');
        try {
            await requestPayout.mutateAsync({
                amountVnd: Math.trunc(amountVnd),
                providerNote: withdrawNote.trim() || undefined,
            });
            toast.success(t('opsMarketplace.wallet.withdraw.successToast'));
            setWithdrawOpen(false);
            setWithdrawAmount('');
            setWithdrawNote('');
            setWithdrawError('');
        } catch (err) {
            setWithdrawError(extractActionableError(err, t('opsMarketplace.common.retry')));
        }
    };

    const balanceCards = wallet
        ? [
              {
                  icon: Wallet,
                  label: t('opsMarketplace.wallet.cards.available'),
                  amount: wallet.availableBalanceVnd,
              },
              {
                  icon: Lock,
                  label: t('opsMarketplace.wallet.cards.escrowHeld'),
                  amount: wallet.escrowHeldVnd,
              },
              {
                  icon: Clock,
                  label: t('opsMarketplace.wallet.cards.pendingPayout'),
                  amount: wallet.pendingPayoutVnd,
              },
              {
                  icon: ShieldCheck,
                  label: t('opsMarketplace.wallet.cards.totalEarned'),
                  amount: wallet.totalEarnedVnd,
              },
          ]
        : [];

    return (
        <ProviderStudioShell
            title={t('opsMarketplace.wallet.title')}
            activeResource="providerWallet"
        >
            {profileQuery.isLoading || (Boolean(profile) && walletQuery.isLoading) ? (
                <div className="w-full space-y-[1rem]" role="status" aria-label={t('opsMarketplace.common.loading')}>
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        {[1, 2, 3, 4].map(n => (
                            <div key={n} className="h-28 animate-pulse rounded-panel bg-slate-200/70"/>
                        ))}
                    </div>
                    <div className="h-56 animate-pulse rounded-panel bg-slate-200/70"/>
                </div>
            ) : !profile ? (
                <div className="mx-auto max-w-xl rounded-panel border border-border bg-card p-6 text-center" role="status">
                    <CreditCard size={28} className="mx-auto text-primary" aria-hidden="true"/>
                    <h2 className="m-0 mt-2 text-base font-semibold text-slate-900">
                        {t('opsMarketplace.common.requiredOnboardingTitle')}
                    </h2>
                    <p className="m-0 mt-1 text-[0.8125rem] text-slate-600">
                        {t('opsMarketplace.common.requiredOnboardingDesc')}
                    </p>
                    <Link
                        href="/operations/provider/onboarding"
                        className="mt-4 inline-flex h-9 items-center justify-center rounded-control bg-primary px-4 text-xs font-semibold whitespace-nowrap text-white"
                    >
                        {t('opsMarketplace.common.goToOnboarding')}
                    </Link>
                </div>
            ) : walletQuery.isError || !wallet ? (
                <div className="mx-auto max-w-xl rounded-panel border border-border bg-card p-6 text-center" role="alert">
                    <ShieldAlert size={28} className="mx-auto text-danger" aria-hidden="true"/>
                    <p className="m-0 mt-2 text-sm font-semibold text-slate-900">
                        {extractActionableError(walletQuery.error, t('opsMarketplace.common.retry'))}
                    </p>
                    <Button type="button" variant="secondary" className="mt-4" onClick={() => void walletQuery.refetch()}>
                        <RefreshCw size={14} className="mr-1.5 inline" aria-hidden="true"/>
                        {t('opsMarketplace.common.retry')}
                    </Button>
                </div>
            ) : (
                <div className="flex w-full flex-col gap-4">
                    {/* 4 thẻ số dư theo chuẩn KpiCard đồng nhất toàn cổng */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {balanceCards.map(card => {
                            const Icon = card.icon;
                            return (
                                <article
                                    key={card.label}
                                    className="flex items-start gap-3 rounded-panel border border-border bg-card p-4"
                                >
                                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-slate-900/[0.04] text-slate-700">
                                        <Icon size={15} aria-hidden="true"/>
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <span className="block truncate text-[0.75rem] font-medium text-muted">
                                            {card.label}
                                        </span>
                                        <strong className="mt-[0.25rem] block text-[1.25rem] font-semibold text-foreground tabular-nums leading-tight">
                                            {formatVndCompact(card.amount)}
                                        </strong>
                                    </div>
                                </article>
                            );
                        })}
                    </div>

                    {/* Tài khoản ngân hàng thụ hưởng */}
                    <section className="flex flex-wrap items-center justify-between gap-[0.75rem] rounded-panel border border-border bg-card px-[1rem] py-[0.875rem]">
                        <div className="flex items-center gap-[0.75rem]">
                            <span className="inline-flex h-[2.125rem] w-[2.125rem] items-center justify-center rounded-control bg-slate-900/[0.04] text-slate-700">
                                <Landmark size={16} aria-hidden="true"/>
                            </span>
                            <div>
                                <h2 className="m-0 text-[0.875rem] font-semibold text-foreground">
                                    {t('opsMarketplace.wallet.bankSection.title')}
                                </h2>
                                <p className="m-0 mt-[0.125rem] text-[0.75rem] text-muted tabular-nums">
                                    {hasBank ? bankSummary : t('opsMarketplace.wallet.bankSection.empty')}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-[0.5rem]">
                            <Button
                                type="button"
                                size="sm"
                                disabled={!canWithdraw}
                                title={!canWithdraw ? t('opsMarketplace.wallet.withdraw.bankRequiredHint') : undefined}
                                leftIcon={<Banknote size={14} aria-hidden="true"/>}
                                onClick={openWithdrawModal}
                            >
                                {t('opsMarketplace.wallet.withdraw.openBtn')}
                            </Button>
                            <Link
                                href="/operations/provider/onboarding"
                                aria-label={t('opsMarketplace.wallet.bankSection.updateLink')}
                                title={t('opsMarketplace.wallet.bankSection.updateLink')}
                                className="inline-flex h-[2rem] w-[2rem] items-center justify-center rounded-control border border-border-input bg-card text-foreground transition-colors hover:bg-[#fafafa]"
                            >
                                <ArrowUpRight size={15} aria-hidden="true"/>
                            </Link>
                        </div>
                    </section>

                    <div className="grid grid-cols-1 gap-[1.25rem] lg:grid-cols-2">
                        {/* Lịch sử giao dịch */}
                        <section className="space-y-[0.625rem] bg-transparent">
                            <div className="flex items-center justify-between gap-[0.5rem]">
                                <h2 className="m-0 text-[0.9375rem] font-semibold text-foreground">
                                    {t('opsMarketplace.wallet.transactions.title')}
                                </h2>
                            </div>

                            <SystemTable
                                isEmpty={wallet.recentTransactions.length === 0}
                                empty={
                                    <p className="m-0 rounded-panel border border-dashed border-border bg-card/60 py-[1.5rem] text-center text-[0.75rem] text-muted">
                                        {t('opsMarketplace.wallet.transactions.empty')}
                                    </p>
                                }
                            >
                                <SystemTableHead>
                                    <tr>
                                        <SystemTableTh>{t('opsMarketplace.wallet.transactions.title')}</SystemTableTh>
                                        <SystemTableTh align="right">{t('opsMarketplace.wallet.transactions.net')}</SystemTableTh>
                                    </tr>
                                </SystemTableHead>
                                <SystemTableBody>
                                    {wallet.recentTransactions.map(tx => (
                                        <SystemTableRow key={tx.id}>
                                            <SystemTableTd>
                                                <strong className="block line-clamp-2 font-semibold text-foreground">
                                                    {tx.description
                                                        ? sanitizeEntityName(tx.description)
                                                        : displayLabel(tx.transactionType)}
                                                </strong>
                                                {tx.createdAt && (
                                                    <span className="text-[0.6875rem] text-muted tabular-nums">
                                                        {formatDate(tx.createdAt)}
                                                    </span>
                                                )}
                                            </SystemTableTd>
                                            <SystemTableTd align="right" className="tabular-nums whitespace-nowrap">
                                                <strong className="font-semibold text-foreground">
                                                    {formatVndCompact(tx.netAmountVnd)}
                                                </strong>
                                            </SystemTableTd>
                                        </SystemTableRow>
                                    ))}
                                </SystemTableBody>
                            </SystemTable>
                        </section>

                        {/* Lịch sử giải ngân */}
                        <section className="space-y-[0.625rem] bg-transparent">
                            <div className="flex items-center justify-between gap-[0.5rem]">
                                <h2 className="m-0 text-[0.9375rem] font-semibold text-foreground">
                                    {t('opsMarketplace.wallet.payouts.title')}
                                </h2>
                            </div>

                            <SystemTable
                                isEmpty={wallet.payouts.length === 0}
                                empty={
                                    <p className="m-0 rounded-panel border border-dashed border-border bg-card/60 py-[1.5rem] text-center text-[0.75rem] text-muted">
                                        {t('opsMarketplace.wallet.payouts.empty')}
                                    </p>
                                }
                            >
                                <SystemTableHead>
                                    <tr>
                                        <SystemTableTh>{t('opsMarketplace.wallet.payouts.title')}</SystemTableTh>
                                        <SystemTableTh align="right">{t('opsMarketplace.wallet.transactions.net')}</SystemTableTh>
                                        <SystemTableTh align="right">{t('opsAssets.shared.status')}</SystemTableTh>
                                    </tr>
                                </SystemTableHead>
                                <SystemTableBody>
                                    {wallet.payouts.map(payout => (
                                        <SystemTableRow key={payout.id}>
                                            <SystemTableTd>
                                                <strong className="block font-mono font-semibold text-foreground">
                                                    {payout.code}
                                                </strong>
                                                <span className="block truncate text-[0.6875rem] text-muted">
                                                    {payout.bankName} · {payout.bankAccountNumber}
                                                </span>
                                            </SystemTableTd>
                                            <SystemTableTd align="right" className="tabular-nums whitespace-nowrap">
                                                <strong className="font-semibold text-foreground">
                                                    {formatVndCompact(payout.amountVnd)}
                                                </strong>
                                            </SystemTableTd>
                                            <SystemTableTd align="right" className="whitespace-nowrap">
                                                <span className="rounded-badge bg-slate-200/70 px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold text-foreground">
                                                    {t(`opsMarketplace.wallet.payouts.status.${payout.status}`)}
                                                </span>
                                            </SystemTableTd>
                                        </SystemTableRow>
                                    ))}
                                </SystemTableBody>
                            </SystemTable>
                        </section>
                    </div>

                    <ModalDialog
                        open={withdrawOpen}
                        onClose={closeWithdrawModal}
                        title={t('opsMarketplace.wallet.withdraw.title')}
                        closeLabel={t('opsShared.state.close')}
                        maxWidth="md"
                        footer={
                            <>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={requestPayout.isPending}
                                    onClick={closeWithdrawModal}
                                >
                                    {t('opsMarketplace.common.cancel')}
                                </Button>
                                <Button
                                    type="submit"
                                    form="provider-withdraw-form"
                                    isLoading={requestPayout.isPending}
                                    disabled={requestPayout.isPending}
                                >
                                    {t('opsMarketplace.wallet.withdraw.submitBtn')}
                                </Button>
                            </>
                        }
                    >
                        <form
                            id="provider-withdraw-form"
                            noValidate
                            onSubmit={handleWithdrawSubmit}
                            className="flex flex-col gap-4"
                        >
                            <div className="rounded-control border border-border bg-slate-50 p-3.5">
                                <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-xs font-medium text-muted">
                                        {t('opsMarketplace.wallet.withdraw.availableLabel')}
                                    </span>
                                    <strong className="text-base font-semibold text-foreground tabular-nums">
                                        {formatVndCompact(wallet.availableBalanceVnd)}
                                    </strong>
                                </div>
                                <p className="m-0 mt-1.5 text-xs text-muted tabular-nums">
                                    {bankSummary}
                                </p>
                            </div>

                            {withdrawError && (
                                <Alert variant="error" className="py-2.5 text-xs font-semibold">
                                    {withdrawError}
                                </Alert>
                            )}

                            <div className="grid gap-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <label
                                        htmlFor="provider-withdraw-amount"
                                        className="text-xs font-semibold text-slate-700"
                                    >
                                        {t('opsMarketplace.wallet.withdraw.amountLabel')}
                                        <RequiredMark/>
                                    </label>
                                    <div className="flex items-center gap-1.5">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={handlePresetHalf}
                                        >
                                            {t('opsMarketplace.wallet.withdraw.presetHalf')}
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={handlePresetMax}
                                        >
                                            {t('opsMarketplace.wallet.withdraw.presetMax')}
                                        </Button>
                                    </div>
                                </div>
                                <input
                                    id="provider-withdraw-amount"
                                    type="number"
                                    min={1000}
                                    max={wallet.availableBalanceVnd}
                                    step={1000}
                                    required
                                    className={INPUT_CLASS}
                                    value={withdrawAmount}
                                    onChange={e => {
                                        setWithdrawAmount(e.target.value);
                                        if (withdrawError) setWithdrawError('');
                                    }}
                                    placeholder={t('opsMarketplace.wallet.withdraw.amountPlaceholder')}
                                />
                            </div>

                            <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                <span>
                                    {t('opsMarketplace.wallet.withdraw.noteLabel')}
                                    <OptionalMark/>
                                </span>
                                <input
                                    type="text"
                                    maxLength={500}
                                    className={INPUT_CLASS}
                                    value={withdrawNote}
                                    onChange={e => setWithdrawNote(e.target.value)}
                                    placeholder={t('opsMarketplace.wallet.withdraw.notePlaceholder')}
                                />
                            </label>
                        </form>
                    </ModalDialog>
                </div>
            )}
        </ProviderStudioShell>
    );
}
export default ProviderWalletView;
