'use client';

import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {PackageCheck, RefreshCw, ShieldAlert} from 'lucide-react';
import {Button} from '@/components/ui';
import {matchPilot, ProviderOrderCard} from '@/components/marketplace/provider/ProviderOrderCard';
import {handoverNoteFieldId} from '@/components/marketplace/provider/ProviderOrderInFlightSection';
import {ProviderOrderTabsBar} from '@/components/marketplace/provider/ProviderOrderTabsBar';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {
    useMyProviderFleet,
    useMyProviderProfile,
    usePilotTodayActions,
    useProviderOrderActions,
    useProviderOrders,
    useProviderPilots,
} from '@/hooks/useMarketplace';
import {
    classifySellerOrderTab,
    extractActionableError,
    formatProviderConflictError,
    type SellerOrderTab,
} from '@/forms/marketplace-forms';
import {useI18n} from '@/providers/I18nContext';
import type {Mission} from '@/types/mission.types';

export function ProviderOrdersView() {
    const {t} = useI18n();
    const router = useRouter();
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;
    const ordersQuery = useProviderOrders(true);
    const fleetQuery = useMyProviderFleet(true);
    const pilotsQuery = useProviderPilots(true);
    const {respondToOrder, assignOrder, startOrder, completeOrder} = useProviderOrderActions();
    const {uploadDeliverable} = usePilotTodayActions();

    const [pickedTab, setActiveTab] = useState<SellerOrderTab | null>(null);
    const [selectedUavByMission, setSelectedUavByMission] = useState<Record<number, number | ''>>({});
    const [selectedPilotByMission, setSelectedPilotByMission] = useState<Record<number, number | ''>>({});
    const [rejectingMissionId, setRejectingMissionId] = useState<number | null>(null);
    const [rejectReasonByMission, setRejectReasonByMission] = useState<Record<number, string>>({});
    const [pilotErrorByMission, setPilotErrorByMission] = useState<Record<number, string>>({});
    const [handoverNoteByMission, setHandoverNoteByMission] = useState<Record<number, string>>({});
    const [noteErrorByMission, setNoteErrorByMission] = useState<Record<number, string>>({});
    const [conditionByMission, setConditionByMission] = useState<Record<number, string>>({});
    const [uploadingMissionId, setUploadingMissionId] = useState<number | null>(null);
    const [uploadedNamesByMission, setUploadedNamesByMission] = useState<Record<number, string[]>>({});
    const [errorMsg, setErrorMsg] = useState('');

    const orders = ordersQuery.data ?? [];
    const uavs = fleetQuery.data?.uavs ?? [];
    const pilots = pilotsQuery.data ?? [];

    const counts: Record<SellerOrderTab, number> = {
        PENDING_ACCEPT: orders.filter(m => classifySellerOrderTab(m) === 'PENDING_ACCEPT').length,
        WAITING_FLIGHT: orders.filter(m => classifySellerOrderTab(m) === 'WAITING_FLIGHT').length,
        IN_FLIGHT: orders.filter(m => classifySellerOrderTab(m) === 'IN_FLIGHT').length,
        DELIVERED: orders.filter(m => classifySellerOrderTab(m) === 'DELIVERED').length,
    };

    const activeTab: SellerOrderTab =
        pickedTab ??
        (counts.PENDING_ACCEPT > 0
            ? 'PENDING_ACCEPT'
            : counts.WAITING_FLIGHT > 0
              ? 'WAITING_FLIGHT'
              : counts.IN_FLIGHT > 0
                ? 'IN_FLIGHT'
                : 'PENDING_ACCEPT');

    const filteredOrders = orders.filter(m => classifySellerOrderTab(m) === activeTab);

    const handleRespond = async (mission: Mission, accept: boolean) => {
        setErrorMsg('');
        setPilotErrorByMission(s => ({...s, [mission.id]: ''}));
        const rawChosenUav =
            mission.id in selectedUavByMission
                ? selectedUavByMission[mission.id]
                : (mission.uavId ?? uavs[0]?.id ?? '');
        const chosenUavId = typeof rawChosenUav === 'number' ? rawChosenUav : undefined;
        const matchedAssignedPilot = matchPilot(pilots, mission.operatorId);
        const rawChosenPilot =
            mission.id in selectedPilotByMission
                ? selectedPilotByMission[mission.id]
                : (matchedAssignedPilot?.id ?? '');
        const chosenPilotId = typeof rawChosenPilot === 'number' ? rawChosenPilot : undefined;
        const matchedPilot = matchPilot(pilots, chosenPilotId);
        const reasonText = (rejectReasonByMission[mission.id] ?? '').trim();
        try {
            await respondToOrder.mutateAsync({
                missionId: mission.id,
                payload: {
                    accept,
                    uavId: accept ? chosenUavId : undefined,
                    pilotId: accept ? chosenPilotId : undefined,
                    reason: accept ? undefined : reasonText || 'Đội bay từ chối nhận đơn',
                    responseNote: accept
                        ? 'Đội bay đã tiếp nhận đơn.'
                        : reasonText || 'Đội bay bận lịch khai thác.',
                },
            });
            if (accept && chosenUavId) {
                try {
                    await assignOrder.mutateAsync({
                        missionId: mission.id,
                        payload: {
                            uavId: chosenUavId,
                            pilotId: matchedPilot?.id ?? chosenPilotId,
                            pilotUserId:
                                matchedPilot?.pilotUserId ?? matchedPilot?.userId ?? chosenPilotId,
                        },
                    });
                } catch {
                    // Best-effort inline assignment right after accept
                }
            }
            setRejectingMissionId(null);
            if (accept) setActiveTab('WAITING_FLIGHT');
        } catch (err) {
            // OPERATOR_TIME_CONFLICT / PILOT_NOT_AVAILABLE come back on the pilotId field: show them by the picker.
            const pilotError = (err as {fields?: Record<string, string>} | null)?.fields?.pilotId;
            if (pilotError) setPilotErrorByMission(s => ({...s, [mission.id]: pilotError}));
            else setErrorMsg(formatProviderConflictError(err, t));
        }
    };

    const handleAssign = async (mission: Mission) => {
        setErrorMsg('');
        const rawUavId =
            mission.id in selectedUavByMission
                ? selectedUavByMission[mission.id]
                : (mission.uavId ?? '');
        if (typeof rawUavId !== 'number') return;
        const matchedAssignedPilot = matchPilot(pilots, mission.operatorId);
        const rawPilotId =
            mission.id in selectedPilotByMission
                ? selectedPilotByMission[mission.id]
                : (matchedAssignedPilot?.id ?? '');
        const pilotId = typeof rawPilotId === 'number' ? rawPilotId : undefined;
        const matchedPilot = matchPilot(pilots, pilotId);
        try {
            await assignOrder.mutateAsync({
                missionId: mission.id,
                payload: {
                    uavId: rawUavId,
                    pilotId: matchedPilot?.id ?? pilotId,
                    pilotUserId: matchedPilot?.pilotUserId ?? matchedPilot?.userId ?? pilotId,
                },
            });
            setSelectedUavByMission(prev => {
                const next = {...prev};
                delete next[mission.id];
                return next;
            });
            setSelectedPilotByMission(prev => {
                const next = {...prev};
                delete next[mission.id];
                return next;
            });
        } catch (err) {
            setErrorMsg(formatProviderConflictError(err, t));
        }
    };

    const handleStartSimulation = async (mission: Mission) => {
        setErrorMsg('');
        const rawUavId =
            mission.id in selectedUavByMission
                ? selectedUavByMission[mission.id]
                : (mission.uavId ?? uavs[0]?.id ?? '');
        const uavId = typeof rawUavId === 'number' ? rawUavId : undefined;
        try {
            const started = await startOrder.mutateAsync(mission.id);
            const targetUavId = started?.uavId ?? uavId;
            setActiveTab('IN_FLIGHT');
            router.push(
                `/operations/simulation?missionId=${mission.id}${targetUavId ? `&uavId=${targetUavId}` : ''}`,
            );
        } catch (err) {
            setErrorMsg(formatProviderConflictError(err, t));
        }
    };

    const handleUploadDeliverable = async (missionId: number, file: File) => {
        setErrorMsg('');
        setUploadingMissionId(missionId);
        try {
            const uploadedName = await uploadDeliverable.mutateAsync({missionId, file});
            setUploadedNamesByMission(prev => ({
                ...prev,
                [missionId]: [...(prev[missionId] ?? []), uploadedName],
            }));
        } catch (err) {
            setErrorMsg(extractActionableError(err, t('opsMissions.detail.errors.uploadUnconfirmed')));
        } finally {
            setUploadingMissionId(null);
        }
    };

    const handleComplete = async (mission: Mission) => {
        setErrorMsg('');
        const note = (handoverNoteByMission[mission.id] ?? '').trim();
        if (!note) {
            setNoteErrorByMission(s => ({...s, [mission.id]: t('opsMarketplace.orders.card.handoverNoteRequired')}));
            document.getElementById(handoverNoteFieldId(mission.id))?.focus();
            return;
        }
        setNoteErrorByMission(s => ({...s, [mission.id]: ''}));
        const condition =
            (conditionByMission[mission.id] ?? '').trim() ||
            t('opsMarketplace.orders.card.equipmentConditionDefault');
        try {
            await completeOrder.mutateAsync({
                missionId: mission.id,
                payload: {
                    completionNote: note,
                    equipmentCondition: condition,
                },
            });
            setActiveTab('DELIVERED');
        } catch (err) {
            setErrorMsg(extractActionableError(err, t('opsMarketplace.common.retry')));
        }
    };

    return (
        <ProviderStudioShell
            title={t('opsMarketplace.orders.title')}
            subtitle={t('opsMarketplace.orders.subtitle')}
            activeResource="providerOrders"
        >
            {profileQuery.isLoading || ordersQuery.isLoading ? (
                <div className="mx-auto max-w-6xl space-y-4" role="status" aria-label={t('opsMarketplace.common.loading')}>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[1, 2, 3, 4].map(n => (
                            <div key={n} className="h-14 animate-pulse rounded-2xl bg-slate-200/70"/>
                        ))}
                    </div>
                    <div className="space-y-4">
                        {[1, 2].map(n => (
                            <div key={n} className="h-52 animate-pulse rounded-2xl bg-slate-200/70"/>
                        ))}
                    </div>
                </div>
            ) : !profile && orders.length === 0 && uavs.length === 0 ? (
                <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-center" role="status">
                    <PackageCheck size={28} className="mx-auto text-primary" aria-hidden="true"/>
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
            ) : ordersQuery.isError ? (
                <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-6 text-center" role="alert">
                    <ShieldAlert size={28} className="mx-auto text-danger" aria-hidden="true"/>
                    <p className="m-0 mt-2 text-sm font-semibold text-slate-900">
                        {extractActionableError(ordersQuery.error, t('opsMarketplace.common.retry'))}
                    </p>
                    <Button type="button" variant="secondary" className="mt-4" onClick={() => void ordersQuery.refetch()}>
                        <RefreshCw size={14} className="mr-1.5 inline" aria-hidden="true"/>
                        {t('opsMarketplace.common.retry')}
                    </Button>
                </div>
            ) : (
                <div className="mx-auto max-w-6xl space-y-5">
                    {/* Thanh 4 tab trạng thái đơn kiểu Shopee Seller */}
                    <ProviderOrderTabsBar activeTab={activeTab} counts={counts} onSelect={setActiveTab}/>

                    {errorMsg && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-danger" role="alert">
                            {errorMsg}
                        </div>
                    )}

                    {filteredOrders.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                            <PackageCheck size={28} className="mx-auto text-slate-400" aria-hidden="true"/>
                            <p className="m-0 mt-2 text-sm text-slate-500">{t('opsMarketplace.orders.empty')}</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {filteredOrders.map(mission => {
                                const tab = classifySellerOrderTab(mission);
                                const matchedAssignedPilot = matchPilot(pilots, mission.operatorId);
                                const initialUavId: number | '' = mission.uavId ?? '';
                                const initialPilotId: number | '' = matchedAssignedPilot?.id ?? '';
                                const selectedUavId: number | '' =
                                    mission.id in selectedUavByMission
                                        ? selectedUavByMission[mission.id]
                                        : tab === 'PENDING_ACCEPT'
                                          ? (mission.uavId ?? uavs[0]?.id ?? '')
                                          : initialUavId;
                                const selectedPilotId: number | '' =
                                    mission.id in selectedPilotByMission
                                        ? selectedPilotByMission[mission.id]
                                        : initialPilotId;
                                const hasAssignmentChanged =
                                    selectedUavId !== initialUavId || selectedPilotId !== initialPilotId;

                                return (
                                    <ProviderOrderCard
                                        key={mission.id}
                                        mission={mission}
                                        tab={tab}
                                        uavs={uavs}
                                        pilots={pilots}
                                        selectedUavId={selectedUavId}
                                        selectedPilotId={selectedPilotId}
                                        pilotError={pilotErrorByMission[mission.id]}
                                        hasAssignmentChanged={hasAssignmentChanged}
                                        rejecting={rejectingMissionId === mission.id}
                                        rejectReason={rejectReasonByMission[mission.id] ?? ''}
                                        handoverNote={handoverNoteByMission[mission.id] ?? ''}
                                        handoverNoteError={noteErrorByMission[mission.id]}
                                        equipmentCondition={
                                            conditionByMission[mission.id] ??
                                            t('opsMarketplace.orders.card.equipmentConditionDefault')
                                        }
                                        uploading={uploadingMissionId === mission.id}
                                        uploadedNames={uploadedNamesByMission[mission.id] ?? []}
                                        responding={respondToOrder.isPending}
                                        assigning={assignOrder.isPending}
                                        starting={startOrder.isPending}
                                        completing={completeOrder.isPending}
                                        onSelectUav={nextUavId =>
                                            setSelectedUavByMission(s => ({...s, [mission.id]: nextUavId}))
                                        }
                                        onSelectPilot={nextPilotId => {
                                            setSelectedPilotByMission(s => ({...s, [mission.id]: nextPilotId}));
                                            setPilotErrorByMission(s => ({...s, [mission.id]: ''}));
                                        }}
                                        onToggleReject={() =>
                                            setRejectingMissionId(rejectingMissionId === mission.id ? null : mission.id)
                                        }
                                        onRejectReasonChange={val =>
                                            setRejectReasonByMission(s => ({...s, [mission.id]: val}))
                                        }
                                        onRespond={accept => void handleRespond(mission, accept)}
                                        onAssign={() => void handleAssign(mission)}
                                        onStartSimulation={() => void handleStartSimulation(mission)}
                                        onHandoverNoteChange={val => {
                                            setHandoverNoteByMission(s => ({...s, [mission.id]: val}));
                                            setNoteErrorByMission(s => ({...s, [mission.id]: ''}));
                                        }}
                                        onEquipmentConditionChange={val =>
                                            setConditionByMission(s => ({...s, [mission.id]: val}))
                                        }
                                        onUploadDeliverable={file => void handleUploadDeliverable(mission.id, file)}
                                        onComplete={() => void handleComplete(mission)}
                                    />
                                );
                            })}
                        </div>
                    )}

                </div>
            )}
        </ProviderStudioShell>
    );
}
export default ProviderOrdersView;
