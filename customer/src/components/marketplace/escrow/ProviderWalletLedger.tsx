'use client';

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
                    <div className="max-h-[calc(100dvh-20rem)] overflow-auto">
                        <table className="w-full border-collapse bg-transparent text-left text-[0.75rem]">
                            <thead className="sticky top-0 z-10 border-y border-border bg-background text-[0.6875rem] text-slate-500">
                                <tr>
                                    <th className="py-[0.5rem] pr-[0.75rem] pl-0 font-bold">Giao dịch</th>
                                    <th className="whitespace-nowrap px-[0.75rem] py-[0.5rem] font-bold">Thời gian</th>
                                    <th className="whitespace-nowrap py-[0.5rem] pr-0 pl-[0.75rem] text-right font-bold">Số tiền</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/70">
                                {wallet.recentTransactions.map(tx => (
                                    <tr key={tx.id} className="hover:bg-slate-900/[0.03]">
                                        <td className="max-w-[240px] px-3.5 py-2 align-middle">
                                            <strong className="block truncate font-bold text-slate-900">
                                                {walletTxLabel(tx.transactionType)}
                                            </strong>
                                            {tx.description && (
                                                <span className="block truncate text-[11px] text-slate-500" title={tx.description}>
                                                    {tx.description}
                                                </span>
                                            )}
                                        </td>
                                        <td className="whitespace-nowrap px-3.5 py-2 align-middle tabular-nums text-slate-500">
                                            {tx.createdAt ? formatDate(tx.createdAt) : '—'}
                                        </td>
                                        <td className="whitespace-nowrap px-3.5 py-2 text-right align-middle tabular-nums">
                                            <strong className="block font-extrabold text-primary">
                                                {formatVndCompact(tx.netAmountVnd)}
                                            </strong>
                                            {Number(tx.feeAmountVnd) > 0 && (
                                                <span className="block text-[11px] text-slate-400">
                                                    -{formatVndCompact(tx.feeAmountVnd)}
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <section className="space-y-[0.5rem] bg-transparent">
                <h2 className="m-0 text-[0.875rem] font-bold text-foreground">
                    Lịch sử rút tiền ({wallet.payouts.length})
                </h2>
                {wallet.payouts.length === 0 ? (
                    <p className="m-0 border-y border-border/70 py-[1rem] text-[0.75rem] text-slate-500">Chưa có lệnh rút tiền nào.</p>
                ) : (
                    <div className="max-h-[calc(100dvh-20rem)] overflow-auto">
                        <table className="w-full border-collapse bg-transparent text-left text-[0.75rem]">
                            <thead className="sticky top-0 z-10 border-y border-border bg-background text-[0.6875rem] text-slate-500">
                                <tr>
                                    <th className="whitespace-nowrap py-[0.5rem] pr-[0.75rem] pl-0 font-bold">Mã lệnh</th>
                                    <th className="px-[0.75rem] py-[0.5rem] font-bold">Ngân hàng</th>
                                    <th className="whitespace-nowrap px-[0.75rem] py-[0.5rem] text-right font-bold">Số tiền</th>
                                    <th className="whitespace-nowrap py-[0.5rem] pr-0 pl-[0.75rem] text-right font-bold">Trạng thái</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/70">
                                {wallet.payouts.map(po => (
                                    <tr key={po.id} className="hover:bg-slate-900/[0.03]">
                                        <td className="whitespace-nowrap px-3.5 py-2 align-middle">
                                            <strong className="block font-mono font-bold text-slate-900">{po.code}</strong>
                                            {po.bankTransferRef && (
                                                <span className="block font-mono text-[11px] text-slate-500">{po.bankTransferRef}</span>
                                            )}
                                        </td>
                                        <td className="px-3.5 py-2 align-middle text-slate-600">
                                            {po.bankName} · {po.bankAccountNumber}
                                        </td>
                                        <td className="whitespace-nowrap px-3.5 py-2 text-right align-middle font-extrabold tabular-nums text-slate-900">
                                            {formatVndCompact(po.amountVnd)}
                                        </td>
                                        <td className="whitespace-nowrap px-3.5 py-2 text-right align-middle">
                                            <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                                                {payoutStatusLabel(po.status)}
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
    );
}
