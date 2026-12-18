'use client';

import {useState} from 'react';
import Link from 'next/link';
import {ArrowDownToLine, Landmark, Lock, ShieldCheck, Wallet} from 'lucide-react';
import {Button} from '@/components/customer/CustomerUi';
import {ModalDialog, OptionalMark, RequiredMark} from '@/components/ui';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {ProviderWalletLedger} from '@/components/marketplace/escrow/ProviderWalletLedger';
import {useMyProviderProfile, useMyProviderWallet, useRequestPayout} from '@/hooks/useMarketplace';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {extractActionableError, formatVndCompact} from '@/forms/marketplace-forms';

export default function ProviderWalletView() {
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;
    const walletQuery = useMyProviderWallet(Boolean(profile));
    const requestPayout = useRequestPayout();
    const {minPayoutVnd, maxPayoutVnd} = useSiteInfo();

    const [withdrawOpen, setWithdrawOpen] = useState(false);
    const [amountVnd, setAmountVnd] = useState<string | null>(null);
    const [providerNote, setProviderNote] = useState('');
    const [msg, setMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');

    const wallet = walletQuery.data;
    const effectiveAmountInput = amountVnd ?? String(minPayoutVnd);

    const openWithdraw = () => {
        setErrorMsg('');
        setMsg('');
        setWithdrawOpen(true);
    };

    const handleWithdraw = async (e: React.FormEvent) => {
        e.preventDefault();
        if (requestPayout.isPending) return;
        setMsg('');
        setErrorMsg('');
        if (!wallet?.bankName?.trim() || !wallet?.bankAccountNumber?.trim() || !wallet?.bankAccountHolder?.trim()) {
            setErrorMsg('Vui lòng cập nhật tài khoản ngân hàng thụ hưởng tại mục Hồ sơ & xác minh đối tác trước khi tạo lệnh rút tiền.');
            return;
        }
        const numericAmount = Math.round(Number(effectiveAmountInput));
        const available = Number(wallet.availableBalanceVnd || 0);
        if (!Number.isFinite(numericAmount) || numericAmount < minPayoutVnd) {
            setErrorMsg(`Số tiền rút tối thiểu theo cấu hình sàn hiện tại là ${formatVndCompact(minPayoutVnd)}.`);
            return;
        }
        if (numericAmount > maxPayoutVnd) {
            setErrorMsg(`Số tiền rút tối đa mỗi lệnh theo cấu hình sàn hiện tại là ${formatVndCompact(maxPayoutVnd)}.`);
            return;
        }
        if (numericAmount > available) {
            setErrorMsg(`Số tiền yêu cầu vượt quá số dư khả dụng (${formatVndCompact(available)}).`);
            return;
        }
        try {
            await requestPayout.mutateAsync({amountVnd: numericAmount, providerNote: providerNote.trim() || undefined});
            setMsg('Đã tạo lệnh rút tiền thành công! Bộ phận tài chính sẽ đối soát và chuyển khoản.');
            setProviderNote('');
            setWithdrawOpen(false);
        } catch (err) {
            setErrorMsg(extractActionableError(err, 'Không thể tạo lệnh rút tiền.'));
        }
    };

    const balanceCards = wallet ? [
        {icon: Wallet, title: 'Số dư khả dụng', amount: wallet.availableBalanceVnd, sub: `Phí sàn ${(Number(wallet.platformFeeRate || 0) * 100).toFixed(1)}%`, tone: 'text-on-surface'},
        {icon: Lock, title: 'Đang tạm giữ', amount: wallet.escrowHeldVnd, sub: 'Chờ nghiệm thu', tone: 'text-primary'},
        {icon: Landmark, title: 'Chờ giải ngân', amount: wallet.pendingPayoutVnd, sub: `Đã rút: ${formatVndCompact(wallet.totalWithdrawnVnd)}`, tone: 'text-on-surface'},
        {icon: ShieldCheck, title: 'Tổng doanh thu ròng', amount: wallet.totalEarnedVnd, sub: '', tone: 'text-on-surface'},
    ] : [];

    return (
        <ProviderStudioShell title="Sổ cái Đối soát & Giải ngân">
            {profileQuery.isError || walletQuery.isError ? (
                <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-panel border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-danger" role="alert">
                    <span>{extractActionableError(walletQuery.error ?? profileQuery.error, 'Không thể tải dữ liệu ví đối soát.')}</span>
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                            void profileQuery.refetch();
                            void walletQuery.refetch();
                        }}
                    >
                        Thử lại
                    </Button>
                </div>
            ) : !profileQuery.isLoading && !profile ? (
                <div className="rounded-panel border border-border bg-surface-container-low p-6 text-center" role="status">
                    <p className="m-0 text-sm font-semibold text-on-surface">Chưa khởi tạo Hồ sơ Đối tác</p>
                    <Link href="/customer/provider/onboarding" className="mt-3 inline-flex min-h-9 items-center justify-center rounded-control bg-primary px-4 text-xs font-semibold whitespace-nowrap text-primary-foreground">
                        Đăng ký Đối tác →
                    </Link>
                </div>
            ) : walletQuery.isLoading || !wallet ? (
                <div className="h-64 animate-pulse rounded-panel bg-slate-200/70" role="status" aria-label="Đang tải dữ liệu ví ký quỹ"/>
            ) : (
                <div className="mx-auto max-w-6xl space-y-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {balanceCards.map(card => {
                            const Icon = card.icon;
                            return (
                                <div key={card.title} className="uav-bezel">
                                    <div className={`uav-bezel-core h-full p-5 tabular-nums ${card.tone}`}>
                                        <span className="flex items-center gap-1.5 text-xs font-semibold">
                                            <Icon size={15} aria-hidden="true"/>
                                            {card.title}
                                        </span>
                                        <strong className="mt-2 block text-2xl font-bold">{formatVndCompact(card.amount)}</strong>
                                        {card.sub && <span className="mt-1 block text-xs text-muted">{card.sub}</span>}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-slate-200 bg-card px-5 py-3.5 text-xs">
                        <div className="min-w-0 tabular-nums">
                            <span className="text-muted">Tài khoản nhận giải ngân: </span>
                            {wallet.bankName && wallet.bankAccountNumber ? (
                                <strong className="text-on-surface">{wallet.bankName} · {wallet.bankAccountNumber} ({wallet.bankAccountHolder})</strong>
                            ) : (
                                <Link href="/customer/provider/onboarding" className="font-semibold text-primary underline">Cập nhật tại Hồ sơ Đối tác →</Link>
                            )}
                        </div>
                        <Button type="button" onClick={openWithdraw}>
                            <ArrowDownToLine size={14} className="mr-1.5 inline" aria-hidden="true"/>
                            Tạo lệnh rút tiền
                        </Button>
                    </div>

                    {msg && <div className="rounded-panel border border-slate-300 bg-surface-container-low px-4 py-3 text-xs font-semibold text-on-surface" role="status">{msg}</div>}

                    <ProviderWalletLedger wallet={wallet}/>

                    <ModalDialog
                        open={withdrawOpen}
                        onClose={() => { if (!requestPayout.isPending) setWithdrawOpen(false); }}
                        title="Tạo lệnh rút tiền về Ngân hàng"
                        maxWidth="md"
                    >
                        <div className="space-y-4 text-xs">
                            <div className="rounded-control border border-slate-200 bg-slate-50 px-3.5 py-2.5 tabular-nums">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-muted">Số dư khả dụng</span>
                                    <strong className="text-sm text-primary">{formatVndCompact(wallet.availableBalanceVnd)}</strong>
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-2">
                                    <span className="text-muted">Hạn mức mỗi lệnh</span>
                                    <strong className="text-on-surface">{formatVndCompact(minPayoutVnd)} – {formatVndCompact(maxPayoutVnd)}</strong>
                                </div>
                            </div>

                            {errorMsg && <div className="rounded-control border border-rose-200 bg-rose-50 px-3.5 py-2.5 font-semibold text-danger" role="alert">{errorMsg}</div>}

                            {Number(wallet.availableBalanceVnd) >= minPayoutVnd && (
                                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chọn nhanh mức rút tiền">
                                    <button type="button" onClick={() => setAmountVnd(String(minPayoutVnd))} className="min-h-8 cursor-pointer rounded-badge border border-slate-200 bg-surface-container-low px-2.5 py-0.5 font-semibold whitespace-nowrap text-on-surface hover:border-slate-400">Tối thiểu</button>
                                    <button type="button" onClick={() => setAmountVnd(String(Math.max(minPayoutVnd, Math.min(maxPayoutVnd, Math.floor(Number(wallet.availableBalanceVnd) / 2)))))} className="min-h-8 cursor-pointer rounded-badge border border-slate-200 bg-surface-container-low px-2.5 py-0.5 font-semibold whitespace-nowrap text-on-surface hover:border-slate-400">50% khả dụng</button>
                                    <button type="button" onClick={() => setAmountVnd(String(Math.min(maxPayoutVnd, Math.floor(Number(wallet.availableBalanceVnd)))))} className="min-h-8 cursor-pointer rounded-badge border border-slate-900 bg-slate-900 px-2.5 py-0.5 font-semibold whitespace-nowrap text-white hover:bg-slate-800">Rút tối đa khả dụng</button>
                                </div>
                            )}

                            <form onSubmit={handleWithdraw} className="space-y-3.5">
                                <label className="grid gap-1 font-semibold text-on-surface">
                                    <span>Số tiền rút (VNĐ)<RequiredMark/></span>
                                    <input required type="number" aria-label="Số tiền rút (VNĐ)" min={minPayoutVnd} max={maxPayoutVnd} step={10000} value={effectiveAmountInput} onChange={e => setAmountVnd(e.target.value)} placeholder={`Tối thiểu ${formatVndCompact(minPayoutVnd)}`} className="h-10 rounded-control border border-border-input bg-card px-3 text-xs font-semibold text-on-surface tabular-nums"/>
                                </label>
                                <label className="grid gap-1 font-semibold text-on-surface">
                                    <span>Ghi chú đối soát<OptionalMark/></span>
                                    <input type="text" aria-label="Ghi chú đối soát" value={providerNote} onChange={e => setProviderNote(e.target.value)} placeholder="Ghi chú đối soát" className="h-10 rounded-control border border-border-input bg-card px-3 text-xs font-normal text-on-surface"/>
                                </label>
                                <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
                                    <Button type="button" variant="secondary" disabled={requestPayout.isPending} onClick={() => setWithdrawOpen(false)}>Huỷ</Button>
                                    <Button type="submit" disabled={requestPayout.isPending || Number(wallet.availableBalanceVnd) < minPayoutVnd}>
                                        <ArrowDownToLine size={14} className="mr-1 inline" aria-hidden="true"/>
                                        Gửi yêu cầu rút tiền
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </ModalDialog>
                </div>
            )}
        </ProviderStudioShell>
    );
}
