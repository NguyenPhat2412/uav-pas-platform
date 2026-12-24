'use client';

import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {
    Calendar,
    ExternalLink,
    MapPin,
    PackageCheck,
    PlaneTakeoff,
    RefreshCw,
    ShieldAlert,
    SlidersHorizontal,
    UserCheck,
} from 'lucide-react';
import {
    Alert,
    Button,
    ModalDialog,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTablePagination,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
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
    formatVndCompact,
    sanitizeEntityName,
    sanitizeMarketplaceText,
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
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(10);
    const [activeMissionId, setActiveMissionId] = useState<number | null>(null);
    const [selectedUavByMission, setSelectedUavByMission] = useState<Record<number, number | ''>>({});
    const [selectedPilotByMission, setSelectedPilotByMission] = useState<Record<number, number | ''>>({});
    const [now] = useState(() => Date.now());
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
    const pageCount = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
    const safePageIndex = Math.min(pageIndex, pageCount - 1);
    const pagedOrders = filteredOrders.slice(safePageIndex * pageSize, (safePageIndex + 1) * pageSize);
    const activeMission = activeMissionId != null ? orders.find(m => m.id === activeMissionId) ?? null : null;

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
            if (accept) {
                setActiveTab('WAITING_FLIGHT');
                setPageIndex(0);
                setActiveMissionId(null);
            }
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
            setPageIndex(0);
            setActiveMissionId(null);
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
            setPageIndex(0);
            setActiveMissionId(null);
        } catch (err) {
            setErrorMsg(extractActionableError(err, t('opsMarketplace.common.retry')));
        }
    };

    return (
        <ProviderStudioShell
            title={t('opsMarketplace.orders.title')}
            activeResource="providerOrders"
        >
            {profileQuery.isLoading || ordersQuery.isLoading ? (
                <div className="w-full space-y-[1rem]" role="status" aria-label={t('opsMarketplace.common.loading')}>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[1, 2, 3, 4].map(n => (
                            <div key={n} className="h-14 animate-pulse rounded-panel bg-slate-200/70"/>
                        ))}
                    </div>
                    <div className="h-56 animate-pulse rounded-panel bg-slate-200/70"/>
                </div>
            ) : !profile && orders.length === 0 && uavs.length === 0 ? (
                <div className="mx-auto max-w-xl rounded-panel border border-border bg-card p-6 text-center" role="status">
                    <PackageCheck size={28} className="mx-auto text-primary" aria-hidden="true"/>
                    <h2 className="m-0 mt-2 text-base font-semibold text-foreground">
                        {t('opsMarketplace.common.requiredOnboardingTitle')}
                    </h2>
                    <p className="m-0 mt-1 text-[0.8125rem] text-muted">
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
                <div className="mx-auto max-w-xl rounded-panel border border-border bg-card p-6 text-center" role="alert">
                    <ShieldAlert size={28} className="mx-auto text-danger" aria-hidden="true"/>
                    <p className="m-0 mt-2 text-sm font-semibold text-foreground">
                        {extractActionableError(ordersQuery.error, t('opsMarketplace.common.retry'))}
                    </p>
                    <Button type="button" variant="secondary" className="mt-4" onClick={() => void ordersQuery.refetch()}>
                        <RefreshCw size={14} className="mr-1.5 inline" aria-hidden="true"/>
                        {t('opsMarketplace.common.retry')}
                    </Button>
                </div>
            ) : (
                <div className="w-full space-y-[1rem]">
                    {/* Thanh 4 tab trạng thái đơn */}
                    <ProviderOrderTabsBar
                        activeTab={activeTab}
                        counts={counts}
                        onSelect={tab => {
                            setActiveTab(tab);
                            setPageIndex(0);
                        }}
                    />

                    {!activeMission && errorMsg && (
                        <Alert variant="error" className="py-[0.625rem] text-[0.75rem] font-semibold">
                            {errorMsg}
                        </Alert>
                    )}

                    <SystemTable
                        label={t('opsMarketplace.orders.title')}
                        caption={t('opsMarketplace.orders.title')}
                        minWidthClass="min-w-[54rem]"
                        isEmpty={filteredOrders.length === 0}
                        empty={
                            <div className="flex flex-col items-center justify-center gap-2 rounded-panel border border-dashed border-border bg-card px-[1.25rem] py-[2rem] text-center">
                                <PackageCheck size={22} className="text-slate-400" aria-hidden="true"/>
                                <p className="m-0 text-[0.8125rem] text-muted">{t('opsMarketplace.orders.empty')}</p>
                            </div>
                        }
                        footer={
                            <SystemTablePagination
                                pageIndex={safePageIndex}
                                pageCount={pageCount}
                                pageSize={pageSize}
                                totalCount={filteredOrders.length}
                                visibleCount={pagedOrders.length}
                                onPageChange={setPageIndex}
                                onPageSizeChange={size => {
                                    setPageSize(size);
                                    setPageIndex(0);
                                }}
                                labels={{
                                    showing: t('console.table.showing'),
                                    rowsPerPage: t('console.table.rowsPerPage'),
                                    previous: t('console.table.previous'),
                                    next: t('console.table.next'),
                                }}
                            />
                        }
                    >
                        <SystemTableHead>
                            <tr>
                                <SystemTableTh>{t('opsMarketplace.orders.col.orderService')}</SystemTableTh>
                                <SystemTableTh>{t('opsMarketplace.orders.col.scheduleArea')}</SystemTableTh>
                                <SystemTableTh>{t('opsMarketplace.orders.col.valueAssignment')}</SystemTableTh>
                                <SystemTableTh>{t('opsMarketplace.orders.col.status')}</SystemTableTh>
                                <SystemTableTh align="right">{t('opsMarketplace.orders.col.actions')}</SystemTableTh>
                            </tr>
                        </SystemTableHead>
                        <SystemTableBody>
                            {pagedOrders.map(mission => {
                                const tab = classifySellerOrderTab(mission);
                                const assignedUav = mission.uavId != null ? uavs.find(u => u.id === mission.uavId) : undefined;
                                const assignedPilot = matchPilot(pilots, mission.operatorId);

                                return (
                                    <SystemTableRow key={mission.id}>
                                        <SystemTableTd className="max-w-[22rem]">
                                            <div className="space-y-0.5">
                                                <span className="inline-block rounded-badge bg-slate-100 px-1.5 py-0.5 font-mono text-[0.6875rem] font-semibold whitespace-nowrap text-slate-800">
                                                    {t('opsMarketplace.orders.card.code', {code: mission.code || mission.id})}
                                                </span>
                                                <div className="line-clamp-1 font-semibold text-foreground">
                                                    {sanitizeMarketplaceText(mission.title)}
                                                </div>
                                                {tab === 'DELIVERED' && mission.completionNote && (
                                                    <div className="line-clamp-1 text-[0.6875rem] text-muted">
                                                        {mission.completionNote}
                                                    </div>
                                                )}
                                            </div>
                                        </SystemTableTd>
                                        <SystemTableTd>
                                            <div className="space-y-0.5">
                                                {mission.requestedDate && (
                                                    <div className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-foreground">
                                                        <Calendar size={12} className="shrink-0 text-muted" aria-hidden="true"/>
                                                        {mission.requestedDate}
                                                    </div>
                                                )}
                                                {mission.locationName && (
                                                    <div className="flex items-center gap-1 text-[0.6875rem] text-muted">
                                                        <MapPin size={12} className="shrink-0 text-primary" aria-hidden="true"/>
                                                        <span className="line-clamp-1">{sanitizeMarketplaceText(mission.locationName)}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </SystemTableTd>
                                        <SystemTableTd>
                                            <div className="space-y-0.5">
                                                <div className="font-semibold text-primary tabular-nums whitespace-nowrap">
                                                    {formatVndCompact(mission.quotedSubtotalVnd)}
                                                </div>
                                                <div className="flex flex-wrap items-center gap-1.5 text-[0.6875rem] text-muted">
                                                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                                        <PlaneTakeoff size={11} aria-hidden="true"/>
                                                        {assignedUav
                                                            ? sanitizeEntityName(assignedUav.model)
                                                            : t('opsMarketplace.orders.card.unassigned')}
                                                    </span>
                                                    <span>·</span>
                                                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                                        <UserCheck size={11} aria-hidden="true"/>
                                                        {assignedPilot
                                                            ? sanitizeEntityName(assignedPilot.fullName)
                                                            : t('opsMarketplace.orders.card.ownerPilot')}
                                                    </span>
                                                </div>
                                            </div>
                                        </SystemTableTd>
                                        <SystemTableTd className="whitespace-nowrap">
                                            <span
                                                className={`inline-flex rounded-badge border px-2 py-0.5 text-[0.6875rem] font-semibold whitespace-nowrap ${
                                                    tab === 'IN_FLIGHT'
                                                        ? 'border-primary/20 bg-primary/10 text-primary'
                                                        : tab === 'PENDING_ACCEPT'
                                                          ? 'border-amber-200 bg-amber-50 text-warning'
                                                          : 'border-border bg-[#fafafa] text-foreground'
                                                }`}
                                            >
                                                {t(`opsMarketplace.orders.tabs.${tab}`)}
                                            </span>
                                            {tab === 'WAITING_FLIGHT' && mission.startTime && new Date(mission.startTime).getTime() < now && (
                                                <span className="ml-1 inline-flex rounded-badge border border-primary/25 bg-uav-red-light px-2 py-0.5 text-[0.6875rem] font-semibold whitespace-nowrap text-primary">
                                                    {t('opsMarketplace.orders.overdue')}
                                                </span>
                                            )}
                                        </SystemTableTd>
                                        <SystemTableTd align="right">
                                            <div className="inline-flex items-center justify-end gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setErrorMsg('');
                                                        setActiveMissionId(mission.id);
                                                    }}
                                                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-control border border-border bg-card px-2.5 text-xs font-semibold whitespace-nowrap text-foreground transition-colors hover:border-primary hover:text-primary"
                                                    aria-label={`${t('opsMarketplace.orders.manage')} ${mission.code || mission.id}`}
                                                    title={t('opsMarketplace.orders.manage')}
                                                >
                                                    <SlidersHorizontal size={13} aria-hidden="true"/>
                                                    <span>{t('opsMarketplace.orders.manage')}</span>
                                                </button>
                                                <Link
                                                    href={`/operations/missions/${mission.id}`}
                                                    aria-label={t('opsMarketplace.orders.card.openDetail')}
                                                    title={t('opsMarketplace.orders.card.openDetail')}
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-control text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground"
                                                >
                                                    <ExternalLink size={14} aria-hidden="true"/>
                                                </Link>
                                            </div>
                                        </SystemTableTd>
                                    </SystemTableRow>
                                );
                            })}
                        </SystemTableBody>
                    </SystemTable>

                    {(() => {
                        if (!activeMission) return null;
                        const tab = classifySellerOrderTab(activeMission);
                        const matchedAssignedPilot = matchPilot(pilots, activeMission.operatorId);
                        const initialUavId: number | '' = activeMission.uavId ?? '';
                        const initialPilotId: number | '' = matchedAssignedPilot?.id ?? '';
                        const selectedUavId: number | '' =
                            activeMission.id in selectedUavByMission
                                ? selectedUavByMission[activeMission.id]
                                : tab === 'PENDING_ACCEPT'
                                  ? (activeMission.uavId ?? uavs[0]?.id ?? '')
                                  : initialUavId;
                        const selectedPilotId: number | '' =
                            activeMission.id in selectedPilotByMission
                                ? selectedPilotByMission[activeMission.id]
                                : initialPilotId;
                        const hasAssignmentChanged =
                            selectedUavId !== initialUavId || selectedPilotId !== initialPilotId;

                        return (
                            <ModalDialog
                                open
                                onClose={() => {
                                    setErrorMsg('');
                                    setActiveMissionId(null);
                                }}
                                title={t('opsMarketplace.orders.card.code', {code: activeMission.code || activeMission.id})}
                                closeLabel={t('opsShared.state.close')}
                                maxWidth="xl"
                            >
                                <div className="space-y-3">
                                    {errorMsg && (
                                        <Alert variant="error" className="py-2.5 text-xs font-semibold">
                                            {errorMsg}
                                        </Alert>
                                    )}
                                    <ProviderOrderCard
                                        mission={activeMission}
                                        tab={tab}
                                        uavs={uavs}
                                        pilots={pilots}
                                        selectedUavId={selectedUavId}
                                        selectedPilotId={selectedPilotId}
                                        pilotError={pilotErrorByMission[activeMission.id]}
                                        hasAssignmentChanged={hasAssignmentChanged}
                                        rejecting={rejectingMissionId === activeMission.id}
                                        rejectReason={rejectReasonByMission[activeMission.id] ?? ''}
                                        handoverNote={handoverNoteByMission[activeMission.id] ?? ''}
                                        handoverNoteError={noteErrorByMission[activeMission.id]}
                                        equipmentCondition={
                                            conditionByMission[activeMission.id] ??
                                            t('opsMarketplace.orders.card.equipmentConditionDefault')
                                        }
                                        uploading={uploadingMissionId === activeMission.id}
                                        uploadedNames={uploadedNamesByMission[activeMission.id] ?? []}
                                        responding={respondToOrder.isPending}
                                        assigning={assignOrder.isPending}
                                        starting={startOrder.isPending}
                                        completing={completeOrder.isPending}
                                        onSelectUav={nextUavId =>
                                            setSelectedUavByMission(s => ({...s, [activeMission.id]: nextUavId}))
                                        }
                                        onSelectPilot={nextPilotId => {
                                            setSelectedPilotByMission(s => ({...s, [activeMission.id]: nextPilotId}));
                                            setPilotErrorByMission(s => ({...s, [activeMission.id]: ''}));
                                        }}
                                        onToggleReject={() =>
                                            setRejectingMissionId(
                                                rejectingMissionId === activeMission.id ? null : activeMission.id,
                                            )
                                        }
                                        onRejectReasonChange={val =>
                                            setRejectReasonByMission(s => ({...s, [activeMission.id]: val}))
                                        }
                                        onRespond={accept => void handleRespond(activeMission, accept)}
                                        onAssign={() => void handleAssign(activeMission)}
                                        onStartSimulation={() => void handleStartSimulation(activeMission)}
                                        onHandoverNoteChange={val => {
                                            setHandoverNoteByMission(s => ({...s, [activeMission.id]: val}));
                                            setNoteErrorByMission(s => ({...s, [activeMission.id]: ''}));
                                        }}
                                        onEquipmentConditionChange={val =>
                                            setConditionByMission(s => ({...s, [activeMission.id]: val}))
                                        }
                                        onUploadDeliverable={file => void handleUploadDeliverable(activeMission.id, file)}
                                        onComplete={() => void handleComplete(activeMission)}
                                    />
                                </div>
                            </ModalDialog>
                        );
                    })()}

                </div>
            )}
        </ProviderStudioShell>
    );
}
export default ProviderOrdersView;
