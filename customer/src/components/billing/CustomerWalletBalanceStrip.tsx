'use client';

import Link from 'next/link';
import {ArrowUpRight, Lock, Wallet} from 'lucide-react';
import {useQueryClientAvailable} from '@/hooks/useQueryClientAvailable';
import {useMyProviderProfile, useMyProviderWallet} from '@/hooks/useMarketplace';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';

function WalletBalanceContent() {
    const {formatCurrency} = useI18n();
    const {user} = useAuth();
    const profile = useMyProviderProfile().data;
    // Fleet pilots can read the fleet's profile, but only its owner may read the wallet (403 otherwise).
    const walletQuery = useMyProviderWallet(user != null && profile?.userId === user.id);
    const wallet = walletQuery.data;

    if (!wallet) return null;

    return (
        <div
            data-testid="billing-wallet-strip"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs"
        >
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                    <Wallet size={14} className="text-primary" aria-hidden="true"/>
                    Số dư ví khả dụng:
                    <strong className="text-sm font-semibold tabular-nums text-slate-900">
                        {formatCurrency(Number(wallet.availableBalanceVnd ?? 0))}
                    </strong>
                </span>
                <span className="inline-flex items-center gap-1 text-slate-600">
                    <Lock size={13} className="text-slate-400" aria-hidden="true"/>
                    Tạm giữ:
                    <strong className="font-bold tabular-nums text-slate-800">
                        {formatCurrency(Number(wallet.escrowHeldVnd ?? 0))}
                    </strong>
                </span>
                <span className="text-slate-600">
                    Tổng doanh thu:{' '}
                    <strong className="font-bold tabular-nums text-slate-800">
                        {formatCurrency(Number(wallet.totalEarnedVnd ?? 0))}
                    </strong>
                </span>
            </div>
            <Link
                href="/customer/provider/wallet"
                title="Mở ví đối soát & rút tiền"
                aria-label="Mở ví đối soát & rút tiền"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-border bg-white text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900"
            >
                <ArrowUpRight size={15} aria-hidden="true"/>
            </Link>
        </div>
    );
}

export function CustomerWalletBalanceStrip() {
    const hasQueryClient = useQueryClientAvailable();
    if (!hasQueryClient) return null;
    return <WalletBalanceContent/>;
}
