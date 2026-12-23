'use client';

import {useState} from 'react';
import Link from 'next/link';
import {AlertTriangle, Download, Lock, QrCode, RefreshCcw, ShieldCheck} from 'lucide-react';
import {BankTransferDialog} from '@/components/billing/BankTransferDialog';
import {Button} from '@/components/customer/CustomerUi';
import {CustomerMissionRfqBids} from '@/components/marketplace/escrow/CustomerMissionRfqBids';
import {useBankTransferStatus, useBilling, useDownloadInvoiceReceipt} from '@/hooks/useCustomerBilling';
import {useAcceptMissionBid, useMissionBids} from '@/hooks/useMarketplace';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {escrowStatusLabel, formatVndCompact, pricingUnitLabel, providerOrderStatusLabel} from '@/forms/marketplace-forms';
import {toast} from '@/providers/ToastContext';
import type {Mission} from '@/types/mission.types';

export function CustomerMissionMarketplaceCard({mission, isOwner}: { mission: Mission; isOwner: boolean }) {
    const isRfq = mission.providerResponseStatus === 'OPEN_RFQ';
    const hasMarketplaceContext = Boolean(mission.listingId || mission.providerId || isRfq || mission.quotedSubtotalVnd != null);

    const siteInfo = useSiteInfo();
    const {invoices} = useBilling();
    const transferStatus = useBankTransferStatus();
    const downloadReceipt = useDownloadInvoiceReceipt({
        onError: error => toast.error(error instanceof Error ? error.message : 'Không thể tải biên lai PDF.'),
    });
    const bidsQuery = useMissionBids(mission.id, hasMarketplaceContext);
    const acceptBid = useAcceptMissionBid(mission.id);
    const bids = bidsQuery.data ?? [];
    const [payDialogOpen, setPayDialogOpen] = useState(false);

    if (!hasMarketplaceContext && bids.length === 0) return null;

    const missionInvoice = isOwner ? (invoices.data?.content ?? []).find(inv => inv.missionId === mission.id) : undefined;
    // A closed order is never paid into, even while its invoice list is still refetching.
    const closed = mission.status === 'CANCELLED' || mission.status === 'REJECTED' || mission.status === 'FAILED';
    const rawEscrowStatus = missionInvoice?.escrowStatus;
    const escrowStatus = !closed && missionInvoice?.status === 'PENDING' && (!rawEscrowStatus || rawEscrowStatus === 'NONE')
        ? 'UNFUNDED'
        : closed && rawEscrowStatus === 'UNFUNDED' ? undefined : rawEscrowStatus;
    const canPayNow = !closed && missionInvoice?.status === 'PENDING';

    const badgeTone =
        escrowStatus === 'RELEASED' ? 'bg-slate-900 text-white'
        : escrowStatus === 'HELD' ? 'bg-slate-100 text-slate-800 ring-1 ring-slate-200'
        : escrowStatus === 'DISPUTED' ? 'bg-uav-red-light text-primary ring-1 ring-primary/25'
        : escrowStatus === 'REFUNDED' ? 'bg-rose-100 text-danger'
        : 'bg-slate-100 text-slate-700 ring-1 ring-slate-200';

    return (
        <section className="border-b border-border bg-slate-50/70 px-4 py-4 md:px-5" aria-label="Thông tin giao dịch Sàn UAV">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                            <ShieldCheck size={13} aria-hidden="true"/> Giao dịch Sàn UAV & Ký quỹ bảo vệ
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            {providerOrderStatusLabel(mission.providerResponseStatus)}
                        </span>
                        {missionInvoice && (
                            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeTone}`}>
                                <Lock size={11} aria-hidden="true"/> {escrowStatusLabel(escrowStatus)}
                            </span>
                        )}
                    </div>
                    {mission.listingTitle && <p className="m-0 text-sm font-semibold text-slate-900">Gói dịch vụ: {mission.listingTitle}</p>}
                    <p className="m-0 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <ShieldCheck size={13} className="text-primary" aria-hidden="true"/>
                        Đối tác đã xác minh · Điều phối bởi nền tảng UAV PAS
                    </p>
                    {mission.providerResponseNote && (
                        <p className="m-0 text-xs text-slate-600">Ghi chú điều phối: <em>{mission.providerResponseNote}</em></p>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {(missionInvoice || mission.quotedSubtotalVnd != null) && (
                        <div className="rounded-control border border-slate-200 bg-white px-3.5 py-2 text-right tabular-nums">
                            <span className="block text-xs font-bold uppercase text-slate-400">
                                {missionInvoice ? `Hóa đơn ${missionInvoice.code}` : 'Tạm tính'}
                            </span>
                            <strong className="text-sm font-semibold text-primary">
                                {formatVndCompact(missionInvoice ? missionInvoice.amount : mission.quotedSubtotalVnd)}
                            </strong>
                            {mission.bookingUnits != null && mission.unitPriceSnapshotVnd != null && (
                                <span className="block text-xs text-slate-500">
                                    {mission.bookingUnits} {pricingUnitLabel(mission.pricingModelSnapshot)} × {formatVndCompact(mission.unitPriceSnapshotVnd)}
                                </span>
                            )}
                        </div>
                    )}

                    {isOwner && canPayNow && missionInvoice && (
                        <Button onClick={() => setPayDialogOpen(true)}>
                            <QrCode size={14} className="mr-1.5 inline" aria-hidden="true"/> Quét VietQR Nạp Ký quỹ
                        </Button>
                    )}

                    {isOwner && missionInvoice?.status === 'PAID' && (
                        <Button variant="secondary" disabled={downloadReceipt.isPending} onClick={() => downloadReceipt.mutate({id: missionInvoice.id, code: missionInvoice.code})}>
                            <Download size={14} className="mr-1.5 inline" aria-hidden="true"/> Biên lai PDF
                        </Button>
                    )}

                    <Link href="/customer/billing" className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition-colors hover:border-primary hover:text-primary">
                        Sổ hóa đơn
                    </Link>
                </div>
            </div>

            {mission.status === 'DRAFT' && !missionInvoice && (
                <p className="m-0 mt-3 rounded-panel border border-border bg-white px-3.5 py-2 text-xs text-slate-700">
                    Nhấn <strong>Gửi xác nhận</strong> để phát hành hóa đơn (hạn {siteInfo.invoiceDueDays} ngày).
                </p>
            )}

            {siteInfo.requireEscrowBeforeStart && canPayNow && (
                <p className="m-0 mt-3 rounded-panel border border-border bg-white px-3.5 py-2 text-xs font-semibold text-slate-800">
                    Vui lòng thanh toán ký quỹ trước khi đối tác xuất phát bay.
                </p>
            )}

            {escrowStatus === 'DISPUTED' && (
                <div className="mt-3 flex items-start gap-2 rounded-panel border border-primary/25 bg-uav-red-light/60 px-3.5 py-2.5 text-xs text-slate-900 tabular-nums" role="status">
                    <AlertTriangle size={15} className="mt-0.5 shrink-0 text-primary" aria-hidden="true"/>
                    <span><strong>Đang khóa ký quỹ:</strong> {formatVndCompact(missionInvoice?.amount)} đang chờ xác nhận nghiệm thu.</span>
                </div>
            )}

            {escrowStatus === 'REFUNDED' && (
                <div className="mt-3 flex items-center gap-2 rounded-control border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-danger" role="status">
                    <RefreshCcw size={14} className="shrink-0" aria-hidden="true"/>
                    <span>Nhiệm vụ đã hủy hoặc từ chối — khoản Ký quỹ đã được ghi nhận hoàn trả vào sổ đối soát.</span>
                </div>
            )}

            {(isRfq || bids.length > 0) && (
                <CustomerMissionRfqBids
                    isRfq={isRfq}
                    isOwner={isOwner}
                    bids={bids}
                    isLoading={bidsQuery.isLoading}
                    acceptError={acceptBid.isError ? acceptBid.error : null}
                    isAccepting={acceptBid.isPending}
                    onAcceptBid={id => acceptBid.mutate(id)}
                />
            )}

            {payDialogOpen && missionInvoice && (
                <BankTransferDialog
                    invoiceId={missionInvoice.id}
                    invoice={missionInvoice}
                    transferConfigured={transferStatus.data?.enabled ?? true}
                    onClose={() => { setPayDialogOpen(false); void invoices.refetch(); }}
                />
            )}
        </section>
    );
}
