'use client';

import {useState} from 'react';
import Link from 'next/link';
import {Button} from '@/components/customer/CustomerUi';
import {handoverNoteFieldId, ProviderDirectOrderCard} from '@/components/marketplace/escrow/ProviderDirectOrderCard';
import {ProviderRfqSection} from '@/components/marketplace/provider/ProviderRfqSection';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {
    useMyProviderFleet,
    useMyProviderProfile,
    useMySubmittedBids,
    useOpenRfqMissions,
    useProviderOrderActions,
    useProviderOrders,
    useProviderPilots,
} from '@/hooks/useMarketplace';
import {useMissionActions} from '@/hooks/useCustomerMissions';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {extractActionableError} from '@/forms/marketplace-forms';

export default function ProviderOrdersView() {
    const {rfqEnabled, requireEscrowBeforeStart} = useSiteInfo();
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;
    const ordersQuery = useProviderOrders(Boolean(profile));
    const rfqQuery = useOpenRfqMissions(Boolean(profile));
    const bidsQuery = useMySubmittedBids(Boolean(profile));
    const fleetQuery = useMyProviderFleet(Boolean(profile));
    const pilotsQuery = useProviderPilots(Boolean(profile));
    const {respondToOrder, startOrder, completeOrder, submitBid} = useProviderOrderActions();
    const {upsertPermit} = useMissionActions();

    const [activeTab, setActiveTab] = useState<'orders' | 'rfq'>('orders');
    const [selectedUavByMission, setSelectedUavByMission] = useState<Record<number, number>>({});
    const [selectedPilotByMission, setSelectedPilotByMission] = useState<Record<number, number | undefined>>({});
    const [pilotErrorByMission, setPilotErrorByMission] = useState<Record<number, string>>({});
    const [handoverNoteByMission, setHandoverNoteByMission] = useState<Record<number, string>>({});
    const [noteErrorByMission, setNoteErrorByMission] = useState<Record<number, string>>({});
    const [errorMsg, setErrorMsg] = useState('');

    const orders = ordersQuery.data ?? [];
    const rfqs = rfqQuery.data ?? [];
    const myBids = bidsQuery.data ?? [];
    const myUavs = fleetQuery.data?.uavs ?? [];
    const availablePilots = (pilotsQuery.data ?? []).filter(p => p.status === 'AVAILABLE');

    const handleRespond = async (missionId: number, accept: boolean) => {
        setErrorMsg('');
        setPilotErrorByMission(s => ({...s, [missionId]: ''}));
        try {
            await respondToOrder.mutateAsync({
                missionId,
                payload: {
                    accept,
                    uavId: accept ? selectedUavByMission[missionId] : undefined,
                    pilotId: accept ? selectedPilotByMission[missionId] : undefined,
                    responseNote: accept
                        ? 'Đối tác đã xác nhận lịch bay & thiết bị.'
                        : 'Đối tác bận lịch khai thác trong khung giờ này.',
                },
            });
        } catch (err) {
            // OPERATOR_TIME_CONFLICT / PILOT_NOT_AVAILABLE come back on the pilotId field: show them by the picker.
            const pilotError = (err as {fields?: Record<string, string>} | null)?.fields?.pilotId;
            if (pilotError) setPilotErrorByMission(s => ({...s, [missionId]: pilotError}));
            else setErrorMsg(extractActionableError(err, 'Không thể phản hồi đơn đặt.'));
        }
    };

    const handleStart = async (missionId: number) => {
        setErrorMsg('');
        try {
            await startOrder.mutateAsync(missionId);
        } catch (err) {
            setErrorMsg(extractActionableError(err, 'Không thể bắt đầu thực hiện chuyến bay.'));
        }
    };

    const handleComplete = async (missionId: number) => {
        const note = (handoverNoteByMission[missionId] ?? '').trim();
        if (!note) {
            setNoteErrorByMission(s => ({...s, [missionId]: 'Vui lòng nhập biên bản kết quả bàn giao trước khi hoàn tất nhiệm vụ.'}));
            document.getElementById(handoverNoteFieldId(missionId))?.focus();
            return;
        }
        setErrorMsg('');
        setNoteErrorByMission(s => ({...s, [missionId]: ''}));
        try {
            await completeOrder.mutateAsync({
                missionId,
                payload: {completionNote: note, equipmentCondition: 'Tốt — An toàn sau bay'},
            });
        } catch (err) {
            setErrorMsg(extractActionableError(err, 'Không thể hoàn tất bàn giao.'));
        }
    };

    return (
        <ProviderStudioShell title="Đơn điều phối từ nền tảng UAV PAS">
            {profileQuery.isError ? (
                <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-panel border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-danger" role="alert">
                    <span>{extractActionableError(profileQuery.error, 'Không thể tải đơn điều phối đối tác.')}</span>
                    <Button type="button" variant="secondary" onClick={() => void profileQuery.refetch()}>Thử lại</Button>
                </div>
            ) : !profileQuery.isLoading && !profile ? (
                <div className="rounded-panel border border-border bg-surface-container-low p-6 text-center" role="status">
                    <p className="m-0 text-sm font-bold text-slate-900">Chưa khởi tạo Hồ sơ Đối tác</p>
                    <Link
                        href="/customer/provider/onboarding"
                        className="mt-3 inline-flex h-9 items-center justify-center rounded-control bg-primary px-4 text-xs font-bold text-primary-foreground"
                    >
                        Đăng ký Đối tác →
                    </Link>
                </div>
            ) : (
                <div className="mx-auto max-w-6xl space-y-5">
                    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Loại đơn hàng">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'orders'}
                            onClick={() => setActiveTab('orders')}
                            className={`h-9 rounded-control px-4 text-xs font-bold ${
                                activeTab === 'orders' ? 'bg-primary text-primary-foreground' : 'border border-slate-200 bg-white text-slate-700'
                            }`}
                        >
                            Đơn đặt trực tiếp ({orders.length})
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'rfq'}
                            onClick={() => setActiveTab('rfq')}
                            className={`h-9 rounded-control px-4 text-xs font-bold ${
                                activeTab === 'rfq' ? 'bg-primary text-primary-foreground' : 'border border-slate-200 bg-white text-slate-700'
                            }`}
                        >
                            Yêu cầu chờ điều phối ({rfqs.length})
                        </button>
                    </div>

                    {errorMsg && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-danger" role="alert">
                            {errorMsg}
                        </div>
                    )}

                    {activeTab === 'orders' ? (
                        orders.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500" role="status">
                                Chưa có đơn đặt dịch vụ nào gửi tới gian hàng của bạn.
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {orders.map(mission => (
                                    <ProviderDirectOrderCard
                                        key={mission.id}
                                        mission={mission}
                                        myUavs={myUavs}
                                        selectedUavId={selectedUavByMission[mission.id]}
                                        availablePilots={availablePilots}
                                        selectedPilotId={selectedPilotByMission[mission.id]}
                                        pilotError={pilotErrorByMission[mission.id]}
                                        handoverNote={handoverNoteByMission[mission.id] ?? ''}
                                        handoverNoteError={noteErrorByMission[mission.id]}
                                        requireEscrowBeforeStart={requireEscrowBeforeStart}
                                        isResponding={respondToOrder.isPending}
                                        isStarting={startOrder.isPending}
                                        isCompleting={completeOrder.isPending}
                                        onSelectUav={uavId => setSelectedUavByMission(s => ({...s, [mission.id]: uavId}))}
                                        onSelectPilot={pilotId => {
                                            setSelectedPilotByMission(s => ({...s, [mission.id]: pilotId}));
                                            setPilotErrorByMission(s => ({...s, [mission.id]: ''}));
                                        }}
                                        onChangeHandoverNote={note => {
                                            setHandoverNoteByMission(s => ({...s, [mission.id]: note}));
                                            setNoteErrorByMission(s => ({...s, [mission.id]: ''}));
                                        }}
                                        onRespond={accept => void handleRespond(mission.id, accept)}
                                        onStart={() => void handleStart(mission.id)}
                                        onComplete={() => void handleComplete(mission.id)}
                                        onUpsertPermit={payload => upsertPermit.mutateAsync({id: mission.id, payload})}
                                    />
                                ))}
                            </div>
                        )
                    ) : (
                        <ProviderRfqSection
                            rfqEnabled={rfqEnabled}
                            rfqs={rfqs}
                            myBids={myBids}
                            isSubmitting={submitBid.isPending}
                            onSubmitBid={(missionId, payload) => submitBid.mutateAsync({missionId, payload})}
                            onError={setErrorMsg}
                        />
                    )}
                </div>
            )}
        </ProviderStudioShell>
    );
}
