'use client';

import {
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {
    formatVndCompact,
    payoutStatusLabel,
    walletTxLabel,
} from '@/forms/marketplace-forms';
import {formatDate} from '@/lib/presentation';
import type {ProviderWallet} from '@/types/marketplace.types';

export function ProviderWalletLedger({wallet}: { wallet: ProviderWallet }) {
    return (
        <div className="grid grid-cols-1 gap-[1.5rem] lg:grid-cols-2">
            <section className="space-y-[0.5rem] bg-transparent">
                <h2 className="m-0 text-[0.875rem] font-bold text-foreground">
                    Biến động số dư ({wallet.recentTransactions.length})
                </h2>
                {wallet.recentTransactions.length === 0 ? (
                    <p className="m-0 border-y border-border/70 py-[1rem] text-[0.75rem] text-slate-500">Chưa phát sinh giao dịch ký quỹ nào.</p>
                ) : (
                    <SystemTable
                        label="Biến động số dư"
                        maxHeightClass="max-h-[calc(100dvh-20rem)]"
                    >
                        <SystemTableHead>
                            <tr>
                                <SystemTableTh>Giao dịch</SystemTableTh>
                                <SystemTableTh>Thời gian</SystemTableTh>
                                <SystemTableTh align="right">Số tiền</SystemTableTh>
                            </tr>
                        </SystemTableHead>
                        <SystemTableBody>
                            {wallet.recentTransactions.map(tx => (
                                <SystemTableRow key={tx.id}>
                                    <SystemTableTd className="max-w-[15rem]">
                                        <strong className="block truncate font-bold text-slate-900">
                                            {walletTxLabel(tx.transactionType)}
                                        </strong>
                                        {tx.description && (
                                            <span className="block truncate text-[0.6875rem] text-slate-500" title={tx.description}>
                                                {tx.description}
                                            </span>
                                        )}
                                    </SystemTableTd>
                                    <SystemTableTd className="whitespace-nowrap tabular-nums text-slate-500">
                                        {tx.createdAt ? formatDate(tx.createdAt) : '—'}
                                    </SystemTableTd>
                                    <SystemTableTd align="right" className="whitespace-nowrap tabular-nums">
                                        <strong className="block font-semibold text-primary">
                                            {formatVndCompact(tx.netAmountVnd)}
                                        </strong>
                                        {Number(tx.feeAmountVnd) > 0 && (
                                            <span className="block text-[0.6875rem] text-slate-400">
                                                -{formatVndCompact(tx.feeAmountVnd)}
                                            </span>
                                        )}
                                    </SystemTableTd>
                                </SystemTableRow>
                            ))}
                        </SystemTableBody>
                    </SystemTable>
                )}
            </section>

            <section className="space-y-[0.5rem] bg-transparent">
                <h2 className="m-0 text-[0.875rem] font-bold text-foreground">
                    Lịch sử rút tiền ({wallet.payouts.length})
                </h2>
                {wallet.payouts.length === 0 ? (
                    <p className="m-0 border-y border-border/70 py-[1rem] text-[0.75rem] text-slate-500">Chưa có lệnh rút tiền nào.</p>
                ) : (
                    <SystemTable
                        label="Lịch sử rút tiền"
                        maxHeightClass="max-h-[calc(100dvh-20rem)]"
                    >
                        <SystemTableHead>
                            <tr>
                                <SystemTableTh>Mã lệnh</SystemTableTh>
                                <SystemTableTh>Ngân hàng</SystemTableTh>
                                <SystemTableTh align="right">Số tiền</SystemTableTh>
                                <SystemTableTh align="right">Trạng thái</SystemTableTh>
                            </tr>
                        </SystemTableHead>
                        <SystemTableBody>
                            {wallet.payouts.map(po => (
                                <SystemTableRow key={po.id}>
                                    <SystemTableTd className="whitespace-nowrap">
                                        <strong className="block font-mono font-bold text-slate-900">{po.code}</strong>
                                        {po.bankTransferRef && (
                                            <span className="block font-mono text-[0.6875rem] text-slate-500">{po.bankTransferRef}</span>
                                        )}
                                    </SystemTableTd>
                                    <SystemTableTd className="text-slate-600">
                                        {po.bankName} · {po.bankAccountNumber}
                                    </SystemTableTd>
                                    <SystemTableTd align="right" className="whitespace-nowrap font-semibold tabular-nums text-slate-900">
                                        {formatVndCompact(po.amountVnd)}
                                    </SystemTableTd>
                                    <SystemTableTd align="right" className="whitespace-nowrap">
                                        <span className="inline-block rounded-badge bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-bold text-slate-700">
                                            {payoutStatusLabel(po.status)}
                                        </span>
                                    </SystemTableTd>
                                </SystemTableRow>
                            ))}
                        </SystemTableBody>
                    </SystemTable>
                )}
            </section>
        </div>
    );
}
