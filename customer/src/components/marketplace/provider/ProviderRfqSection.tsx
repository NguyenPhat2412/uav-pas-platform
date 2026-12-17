'use client';

import {useState} from 'react';
import {Gavel, Send} from 'lucide-react';
import {Button} from '@/components/customer/CustomerUi';
import {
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
import {
    bidStatusLabel,
    extractActionableError,
    formatVndCompact,
    initialBidForm,
} from '@/forms/marketplace-forms';
import {displayLabel, formatDate} from '@/lib/presentation';
import type {MissionBid, MissionBidCreateInput} from '@/types/marketplace.types';
import type {Mission} from '@/types/mission.types';

export function ProviderRfqSection({
    rfqEnabled,
    rfqs,
    myBids,
    isSubmitting,
    onSubmitBid,
    onError,
}: {
    rfqEnabled: boolean;
    rfqs: Mission[];
    myBids: MissionBid[];
    isSubmitting: boolean;
    onSubmitBid: (missionId: number, payload: MissionBidCreateInput) => Promise<unknown>;
    onError: (msg: string) => void;
}) {
    const [biddingMissionId, setBiddingMissionId] = useState<number | null>(null);
    const [bidForm, setBidForm] = useState(initialBidForm);

    const handleBidSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!biddingMissionId || isSubmitting) return;
        onError('');
        try {
            await onSubmitBid(biddingMissionId, bidForm);
            setBiddingMissionId(null);
            setBidForm(initialBidForm());
        } catch (err) {
            onError(extractActionableError(err, 'Không thể gửi đề xuất điều phối.'));
        }
    };

    return (
        <div className="space-y-6">
            {!rfqEnabled && (
                <div className="rounded-panel border border-border bg-surface-container-low px-4 py-3 text-xs text-slate-700" role="status">
                    Chế độ đề xuất mở đang tạm đóng.
                </div>
            )}
            {rfqs.length === 0 ? (
                <div className="rounded-panel border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500" role="status">
                    Hiện chưa có yêu cầu bổ sung nào đang chờ điều phối.
                </div>
            ) : (
                <SystemTable
                    label="Yêu cầu bổ sung chờ điều phối"
                    maxHeightClass="max-h-[21.25rem]"
                    minWidthClass="min-w-[37.5rem]"
                >
                    <SystemTableHead>
                        <tr>
                            <SystemTableTh>Mã & Loại</SystemTableTh>
                            <SystemTableTh>Nhiệm vụ & Địa điểm</SystemTableTh>
                            <SystemTableTh>Thời gian</SystemTableTh>
                            <SystemTableTh align="right">Thao tác</SystemTableTh>
                        </tr>
                    </SystemTableHead>
                    <SystemTableBody>
                        {rfqs.map(rfq => (
                            <SystemTableRow key={rfq.id}>
                                <SystemTableTd className="whitespace-nowrap">
                                    <span className="block font-mono font-bold text-primary">{rfq.code}</span>
                                    <span className="text-[0.6875rem] text-slate-500">{displayLabel(rfq.missionType)}</span>
                                </SystemTableTd>
                                <SystemTableTd className="max-w-[18.75rem]">
                                    <strong className="block truncate text-slate-900" title={rfq.title}>{rfq.title}</strong>
                                    <span className="block truncate text-[0.6875rem] text-slate-500">{rfq.locationName}</span>
                                    {rfq.description && <p className="m-0 mt-0.5 line-clamp-1 text-[0.6875rem] text-slate-500">{rfq.description}</p>}
                                </SystemTableTd>
                                <SystemTableTd className="whitespace-nowrap text-slate-600 tabular-nums">{formatDate(rfq.startTime)}</SystemTableTd>
                                <SystemTableTd align="right" className="whitespace-nowrap">
                                    <Button
                                        onClick={() => setBiddingMissionId(rfq.id)}
                                        aria-label="Gửi phương án thực hiện"
                                        title="Gửi phương án thực hiện"
                                        className="h-8 w-8 p-0"
                                    >
                                        <Gavel size={14} aria-hidden="true"/>
                                    </Button>
                                </SystemTableTd>
                            </SystemTableRow>
                        ))}
                    </SystemTableBody>
                </SystemTable>
            )}

            <ModalDialog
                open={biddingMissionId !== null}
                onClose={() => { if (!isSubmitting) setBiddingMissionId(null); }}
                title="Gửi phương án thực hiện"
                maxWidth="lg"
            >
                <form onSubmit={handleBidSubmit} className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                    <label className="grid gap-1 text-xs font-bold text-slate-700">
                        <span>Giá trọn gói đề xuất (VNĐ)<RequiredMark/></span>
                        <input
                            required
                            type="number"
                            min={50000}
                            step={50000}
                            value={bidForm.proposedPriceVnd}
                            onChange={e =>
                                setBidForm(s => ({...s, proposedPriceVnd: Number(e.target.value)}))
                            }
                            className="h-10 rounded-control border border-slate-300 bg-white px-3 text-xs tabular-nums"
                        />
                    </label>
                    <label className="grid gap-1 text-xs font-bold text-slate-700">
                        <span>Thời gian bàn giao (giờ)<OptionalMark/></span>
                        <input
                            type="number"
                            min={1}
                            value={bidForm.estimatedDeliveryHours ?? 24}
                            onChange={e =>
                                setBidForm(s => ({...s, estimatedDeliveryHours: Number(e.target.value)}))
                            }
                            className="h-10 rounded-control border border-slate-300 bg-white px-3 text-xs tabular-nums"
                        />
                    </label>
                    <label className="grid gap-1 text-xs font-bold text-slate-700">
                        <span>Dòng máy bay dự kiến<OptionalMark/></span>
                        <input
                            value={bidForm.proposedUavModel ?? ''}
                            onChange={e =>
                                setBidForm(s => ({...s, proposedUavModel: e.target.value}))
                            }
                            placeholder="VD: DJI Matrice 350"
                            className="h-10 rounded-control border border-slate-300 bg-white px-3 text-xs"
                        />
                    </label>
                    <label className="grid gap-1 text-xs font-bold text-slate-700 sm:col-span-3">
                        <span>Phương án thực hiện & Cam kết kỹ thuật<RequiredMark/></span>
                        <input
                            required
                            value={bidForm.proposalNote}
                            onChange={e => setBidForm(s => ({...s, proposalNote: e.target.value}))}
                            placeholder="Nêu rõ độ phân giải, thiết bị mang theo và đầu ra dữ liệu bàn giao..."
                            className="h-10 rounded-control border border-slate-300 bg-white px-3 text-xs"
                        />
                    </label>
                    <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 sm:col-span-3">
                        <Button type="button" variant="secondary" disabled={isSubmitting} onClick={() => setBiddingMissionId(null)}>
                            Huỷ
                        </Button>
                        <Button type="submit" disabled={isSubmitting}>
                            <Send size={13} className="mr-1 inline" aria-hidden="true"/>
                            Gửi phương án
                        </Button>
                    </div>
                </form>
            </ModalDialog>

            {myBids.length > 0 && (
                <section className="overflow-hidden rounded-panel border border-slate-200 bg-white">
                    <h3 className="m-0 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm font-semibold text-slate-900">
                        Phương án bạn đã gửi ({myBids.length})
                    </h3>
                    <SystemTable
                        label="Phương án bạn đã gửi"
                        maxHeightClass="max-h-[21.25rem]"
                        minWidthClass="min-w-[33.75rem]"
                        className="rounded-none border-0"
                    >
                        <SystemTableHead>
                            <tr>
                                <SystemTableTh>Mã nhiệm vụ</SystemTableTh>
                                <SystemTableTh>Phương án</SystemTableTh>
                                <SystemTableTh align="right">Đề xuất</SystemTableTh>
                                <SystemTableTh align="right">Trạng thái</SystemTableTh>
                            </tr>
                        </SystemTableHead>
                        <SystemTableBody>
                            {myBids.map(bid => (
                                <SystemTableRow key={bid.id}>
                                    <SystemTableTd className="whitespace-nowrap font-mono font-bold text-primary">
                                        {bid.missionCode}
                                    </SystemTableTd>
                                    <SystemTableTd className="max-w-[17.5rem]">
                                        <strong className="block truncate text-slate-900">{bid.missionTitle}</strong>
                                        <span className="block truncate text-[0.6875rem] text-slate-500">{bid.proposalNote}</span>
                                    </SystemTableTd>
                                    <SystemTableTd align="right" className="whitespace-nowrap font-semibold text-primary tabular-nums">
                                        {formatVndCompact(bid.proposedPriceVnd)}
                                    </SystemTableTd>
                                    <SystemTableTd align="right" className="whitespace-nowrap">
                                        <span className="rounded-badge bg-slate-100 px-2.5 py-0.5 text-[0.6875rem] font-bold text-slate-700">
                                            {bidStatusLabel(bid.status)}
                                        </span>
                                    </SystemTableTd>
                                </SystemTableRow>
                            ))}
                        </SystemTableBody>
                    </SystemTable>
                </section>
            )}
        </div>
    );
}
