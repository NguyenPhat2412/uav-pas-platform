'use client';

import Link from 'next/link';
import {
    ArrowUpRight,
    Clock,
    CreditCard,
    Landmark,
    Lock,
    RefreshCw,
    ShieldAlert,
    ShieldCheck,
    Wallet,
} from 'lucide-react';
import {Button} from '@/components/ui';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {useMyProviderProfile, useMyProviderWallet} from '@/hooks/useMarketplace';
import {
    extractActionableError,
    formatVndCompact,
    sanitizeEntityName,
} from '@/forms/marketplace-forms';
import {displayLabel} from '@/lib/presentation';
import {useI18n} from '@/providers/I18nContext';

export function ProviderWalletView() {
    const {t, formatDate} = useI18n();
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;
    const walletQuery = useMyProviderWallet(Boolean(profile));
    const wallet = walletQuery.data;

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
                <div className="mx-auto max-w-xl rounded-panel border border-slate-200 bg-white p-6 text-center" role="status">
                    <CreditCard size={28} className="mx-auto text-primary" aria-hidden="true"/>
                    <h2 className="m-0 mt-2 text-base font-semibold text-slate-900">
                        {t('opsMarketplace.common.requiredOnboardingTitle')}
                    </h2>
                    <p className="m-0 mt-1 text-[13px] text-slate-600">
                        {t('opsMarketplace.common.requiredOnboardingDesc')}
                    </p>
                    <Link
                        href="/operations/provider/onboarding"
                        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-5 text-xs font-semibold whitespace-nowrap text-white"
                    >
                        {t('opsMarketplace.common.goToOnboarding')}
                    </Link>
                </div>
            ) : walletQuery.isError || !wallet ? (
                <div className="mx-auto max-w-xl rounded-panel border border-rose-200 bg-white p-6 text-center" role="alert">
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
                <div className="w-full space-y-[1rem]">
                    <p className="sr-only">{t('opsMarketplace.wallet.readOnlyNotice')}</p>

                    {/* 4 thẻ số dư theo chuẩn KpiCard đồng nhất toàn cổng */}
                    <div className="grid grid-cols-1 gap-[0.75rem] sm:grid-cols-2 xl:grid-cols-4">
                        {balanceCards.map(card => {
                            const Icon = card.icon;
                            return (
                                <article
                                    key={card.label}
                                    className="flex items-start gap-[0.75rem] rounded-panel border border-border bg-card p-[1rem]"
                                >
                                    <span className="inline-flex h-[2.125rem] w-[2.125rem] shrink-0 items-center justify-center rounded-control border border-border bg-slate-100 text-slate-700">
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
                            <span className="inline-flex h-[2.125rem] w-[2.125rem] items-center justify-center rounded-control border border-border bg-slate-100 text-slate-700">
                                <Landmark size={16} aria-hidden="true"/>
                            </span>
                            <div>
                                <h2 className="m-0 text-[0.875rem] font-semibold text-foreground">
                                    {t('opsMarketplace.wallet.bankSection.title')}
                                </h2>
                                <p className="m-0 mt-[0.125rem] text-[0.75rem] text-muted tabular-nums">
                                    {wallet.bankName && wallet.bankAccountNumber
                                        ? `${wallet.bankName} · ${wallet.bankAccountNumber} · ${sanitizeEntityName(wallet.bankAccountHolder)}`
                                        : t('opsMarketplace.wallet.bankSection.empty')}
                                </p>
                            </div>
                        </div>
                        <Link
                            href="/operations/provider/onboarding"
                            aria-label={t('opsMarketplace.wallet.bankSection.updateLink')}
                            title={t('opsMarketplace.wallet.bankSection.updateLink')}
                            className="inline-flex h-[2rem] w-[2rem] items-center justify-center rounded-control border border-border-input bg-card text-foreground hover:bg-slate-50"
                        >
                            <ArrowUpRight size={15} aria-hidden="true"/>
                        </Link>
                    </section>

                    <div className="grid grid-cols-1 gap-[1.25rem] lg:grid-cols-2">
                        {/* Lịch sử giao dịch */}
                        <section className="space-y-[0.625rem] bg-transparent">
                            <div className="flex items-center justify-between gap-[0.5rem]">
                                <h2 className="m-0 text-[0.9375rem] font-semibold text-foreground">
                                    {t('opsMarketplace.wallet.transactions.title')}
                                </h2>
                            </div>

                            {wallet.recentTransactions.length === 0 ? (
                                <p className="m-0 rounded-panel border border-dashed border-border bg-card/60 py-[1.5rem] text-center text-[0.75rem] text-muted">
                                    {t('opsMarketplace.wallet.transactions.empty')}
                                </p>
                            ) : (
                                <div className="max-h-[18.75rem] overflow-auto bg-transparent">
                                    <table className="w-full border-collapse bg-transparent text-left text-[0.8125rem]">
                                        <thead className="sticky top-0 z-10 border-y border-border bg-background">
                                            <tr className="text-[0.6875rem] font-semibold text-muted">
                                                <th className="py-[0.5rem] pr-[0.75rem] pl-0">{t('opsMarketplace.wallet.transactions.title')}</th>
                                                <th className="py-[0.5rem] pr-0 pl-[0.75rem] text-right whitespace-nowrap">{t('opsMarketplace.wallet.transactions.net')}</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/70">
                                            {wallet.recentTransactions.map(tx => (
                                                <tr key={tx.id} className="hover:bg-slate-900/[0.03]">
                                                    <td className="py-[0.625rem] pr-[0.75rem] pl-0 align-middle">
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
                                                    </td>
                                                    <td className="py-[0.625rem] pr-0 pl-[0.75rem] text-right align-middle tabular-nums whitespace-nowrap">
                                                        <strong className="font-semibold text-foreground">
                                                            {formatVndCompact(tx.netAmountVnd)}
                                                        </strong>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>

                        {/* Lịch sử giải ngân */}
                        <section className="space-y-[0.625rem] bg-transparent">
                            <div className="flex items-center justify-between gap-[0.5rem]">
                                <h2 className="m-0 text-[0.9375rem] font-semibold text-foreground">
                                    {t('opsMarketplace.wallet.payouts.title')}
                                </h2>
                            </div>

                            {wallet.payouts.length === 0 ? (
                                <p className="m-0 rounded-panel border border-dashed border-border bg-card/60 py-[1.5rem] text-center text-[0.75rem] text-muted">
                                    {t('opsMarketplace.wallet.payouts.empty')}
                                </p>
                            ) : (
                                <div className="max-h-[18.75rem] overflow-auto bg-transparent">
                                    <table className="w-full border-collapse bg-transparent text-left text-[0.8125rem]">
                                        <thead className="sticky top-0 z-10 border-y border-border bg-background">
                                            <tr className="text-[0.6875rem] font-semibold text-muted">
                                                <th className="py-[0.5rem] pr-[0.75rem] pl-0">{t('opsMarketplace.wallet.payouts.title')}</th>
                                                <th className="px-[0.75rem] py-[0.5rem] text-right whitespace-nowrap">{t('opsMarketplace.wallet.transactions.net')}</th>
                                                <th className="py-[0.5rem] pr-0 pl-[0.75rem] text-right whitespace-nowrap">{t('opsAssets.shared.status')}</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/70">
                                            {wallet.payouts.map(payout => (
                                                <tr key={payout.id} className="hover:bg-slate-900/[0.03]">
                                                    <td className="py-[0.625rem] pr-[0.75rem] pl-0 align-middle">
                                                        <strong className="block font-mono font-semibold text-foreground">
                                                            {payout.code}
                                                        </strong>
                                                        <span className="block truncate text-[0.6875rem] text-muted">
                                                            {payout.bankName} · {payout.bankAccountNumber}
                                                        </span>
                                                    </td>
                                                    <td className="px-[0.75rem] py-[0.625rem] text-right align-middle tabular-nums whitespace-nowrap">
                                                        <strong className="font-semibold text-foreground">
                                                            {formatVndCompact(payout.amountVnd)}
                                                        </strong>
                                                    </td>
                                                    <td className="py-[0.625rem] pr-0 pl-[0.75rem] text-right align-middle whitespace-nowrap">
                                                        <span className="rounded-badge bg-slate-200/70 px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold text-foreground">
                                                            {t(`opsMarketplace.wallet.payouts.status.${payout.status}`)}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    </div>

                </div>
            )}
        </ProviderStudioShell>
    );
}
export default ProviderWalletView;
