'use client';

import {Fragment, useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {
    CheckCircle2,
    ClipboardCheck,
    ExternalLink,
    FileUp,
    Gamepad2,
    PackageCheck,
    PlaneTakeoff,
    ShieldAlert,
} from 'lucide-react';
import {MissionPreflightCard} from '@/components/mission/operations/MissionPreflightCard';
import {
    Button,
    OptionalMark,
    RequiredMark,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTablePagination,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {
    extractActionableError,
    formatProviderConflictError,
    sanitizeMarketplaceText,
} from '@/forms/marketplace-forms';
import {usePilotTodayActions} from '@/hooks/useMarketplace';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import type {Mission} from '@/types/mission.types';
import {MEDIA_ACCEPT} from '@/utils/media-policy';

type PilotTaskTab = 'ACTIVE' | 'IN_FLIGHT' | 'COMPLETED';

function classifyPilotTaskTab(mission: Mission): PilotTaskTab {
    if (mission.status === 'IN_PROGRESS') return 'IN_FLIGHT';
    if (
        mission.status === 'COMPLETED' ||
        mission.status === 'CANCELLED' ||
        mission.status === 'REJECTED' ||
        mission.status === 'FAILED'
    ) {
        return 'COMPLETED';
    }
    return 'ACTIVE';
}

export function PilotTodayWorkspace({
    missions,
    loading,
    error,
    onRefresh,
}: {
    missions: Mission[];
    loading: boolean;
    error?: string | null;
    onRefresh: () => void;
}) {
    const {t} = useI18n();
    const router = useRouter();
    const {user, can} = useAuth();
    const {startTask, uploadDeliverable, completeTask} = usePilotTodayActions();

    const [pickedTab, setActiveTab] = useState<PilotTaskTab | null>(null);
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(10);
    const [openPreflightId, setOpenPreflightId] = useState<number | null>(null);
    const [openCompleteId, setOpenCompleteId] = useState<number | null>(null);
    const [uploadingMissionId, setUploadingMissionId] = useState<number | null>(null);
    const [uploadedNamesByMission, setUploadedNamesByMission] = useState<Record<number, string[]>>({});
    const [handoverNoteByMission, setHandoverNoteByMission] = useState<Record<number, string>>({});
    const [conditionByMission, setConditionByMission] = useState<Record<number, string>>({});
    const [busyMissionId, setBusyMissionId] = useState<number | null>(null);
    const [errorMsg, setErrorMsg] = useState('');

    // Filter to missions assigned to the current operator if any match, otherwise show the operator's visible missions
    const ownMissions =
        user?.id != null && missions.some(m => m.operatorId === user.id)
            ? missions.filter(m => m.operatorId === user.id)
            : missions;

    const counts: Record<PilotTaskTab, number> = {
        ACTIVE: ownMissions.filter(m => classifyPilotTaskTab(m) === 'ACTIVE').length,
        IN_FLIGHT: ownMissions.filter(m => classifyPilotTaskTab(m) === 'IN_FLIGHT').length,
        COMPLETED: ownMissions.filter(m => classifyPilotTaskTab(m) === 'COMPLETED').length,
    };

    const activeTab: PilotTaskTab =
        pickedTab ??
        (counts.ACTIVE > 0
            ? 'ACTIVE'
            : counts.IN_FLIGHT > 0
              ? 'IN_FLIGHT'
              : 'ACTIVE');

    const visibleMissions = ownMissions.filter(m => classifyPilotTaskTab(m) === activeTab);
    const pageCount = Math.max(1, Math.ceil(visibleMissions.length / pageSize));
    const safePageIndex = Math.min(pageIndex, pageCount - 1);
    const pagedMissions = visibleMissions.slice(safePageIndex * pageSize, (safePageIndex + 1) * pageSize);

    const handleStartSimulation = async (mission: Mission) => {
        if (!mission.providerId && mission.status !== 'READY') {
            router.push(`/operations/missions/${mission.id}`);
            return;
        }
        setErrorMsg('');
        setBusyMissionId(mission.id);
        try {
            await startTask.mutateAsync(mission);
            onRefresh();
            router.push(
                `/operations/simulation?missionId=${mission.id}${mission.uavId ? `&uavId=${mission.uavId}` : ''}`,
            );
        } catch (err) {
            setErrorMsg(formatProviderConflictError(err, t));
        } finally {
            setBusyMissionId(null);
        }
    };

    const handleUploadDeliverable = async (mission: Mission, file: File) => {
        setErrorMsg('');
        setUploadingMissionId(mission.id);
        try {
            const uploadedName = await uploadDeliverable.mutateAsync({missionId: mission.id, file});
            setUploadedNamesByMission(prev => ({
                ...prev,
                [mission.id]: [...(prev[mission.id] ?? []), uploadedName],
            }));
        } catch (err) {
            setErrorMsg(extractActionableError(err, t('opsMissions.detail.errors.uploadUnconfirmed')));
        } finally {
            setUploadingMissionId(null);
        }
    };

    const handleCompleteMission = async (mission: Mission) => {
        setErrorMsg('');
        const note = (handoverNoteByMission[mission.id] ?? '').trim();
        if (!note) {
            setErrorMsg(t('opsMissions.errors.completionRequired'));
            return;
        }
        const condition =
            (conditionByMission[mission.id] ?? '').trim() ||
            t('opsMarketplace.pilotToday.equipmentConditionDefault');
        setBusyMissionId(mission.id);
        try {
            await completeTask.mutateAsync({
                mission,
                completionNote: note,
                equipmentCondition: condition,
            });
            setOpenCompleteId(null);
            setActiveTab('COMPLETED');
            onRefresh();
        } catch (err) {
            setErrorMsg(formatProviderConflictError(err, t));
        } finally {
            setBusyMissionId(null);
        }
    };

    return (
        <section className="space-y-[0.875rem]">
            <div className="flex flex-wrap items-center justify-between gap-[0.75rem]">
                <div className="flex min-w-0 flex-wrap items-center gap-[0.625rem]">
                    <h2 className="m-0 text-[1rem] font-semibold text-foreground">
                        {t('opsMarketplace.pilotToday.title')}
                    </h2>
                    <span className="inline-flex items-center gap-[0.375rem] rounded-badge border border-border bg-card px-[0.5rem] py-[0.125rem] text-[0.75rem] font-medium whitespace-nowrap text-muted">
                        <PlaneTakeoff size={13} aria-hidden="true"/>
                        {t('opsMarketplace.pilotToday.badge')}
                    </span>
                </div>

                {/* 3 Tab Việc hôm nay của Kỹ sư */}
                <div className="inline-flex w-fit flex-wrap items-center gap-[0.125rem] rounded-control bg-slate-200/70 p-[0.1875rem]" role="tablist">
                    {([
                        {key: 'ACTIVE' as const, icon: ClipboardCheck},
                        {key: 'IN_FLIGHT' as const, icon: PlaneTakeoff},
                        {key: 'COMPLETED' as const, icon: PackageCheck},
                    ]).map(tab => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setActiveTab(tab.key)}
                                className={`inline-flex items-center gap-[0.375rem] rounded-control px-[0.625rem] py-[0.3125rem] text-[0.8125rem] font-medium whitespace-nowrap transition-colors ${
                                    active
                                        ? 'bg-card text-foreground'
                                        : 'text-muted hover:text-foreground'
                                }`}
                            >
                                <Icon size={14} className="shrink-0" aria-hidden="true"/>
                                <span>{t(`opsMarketplace.pilotToday.tabs.${tab.key}`)}</span>
                                <span className="rounded-badge bg-slate-200/80 px-[0.375rem] py-[0.0625rem] text-[0.6875rem] font-semibold tabular-nums text-foreground">
                                    {counts[tab.key]}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {(error || errorMsg) && (
                <div className="flex items-center justify-between gap-[0.5rem] rounded-panel border border-danger/30 bg-danger/10 px-[0.875rem] py-[0.625rem] text-[0.8125rem] font-medium text-danger" role="alert">
                    <span className="inline-flex items-center gap-[0.375rem]">
                        <ShieldAlert size={15} aria-hidden="true"/>
                        {errorMsg || error}
                    </span>
                    <Button type="button" size="sm" variant="outline" onClick={onRefresh}>
                        {t('opsMarketplace.common.retry')}
                    </Button>
                </div>
            )}

            {loading ? (
                <div className="space-y-[0.75rem]" role="status" aria-label={t('opsMarketplace.common.loading')}>
                    {[1, 2].map(n => (
                        <div key={n} className="h-[4rem] animate-pulse rounded-panel bg-slate-200/70"/>
                    ))}
                </div>
            ) : (
                <SystemTable
                    label={t('opsMarketplace.pilotToday.title')}
                    caption={t('opsMarketplace.pilotToday.title')}
                    minWidthClass="min-w-[46rem]"
                    isEmpty={visibleMissions.length === 0}
                    empty={
                        <div className="rounded-panel border border-dashed border-border bg-card px-[1.25rem] py-[1.75rem] text-center">
                            <CheckCircle2 size={22} className="mx-auto text-slate-400" aria-hidden="true"/>
                            <p className="m-0 mt-[0.5rem] text-[0.8125rem] text-muted">
                                {t('opsMarketplace.pilotToday.empty')}
                            </p>
                        </div>
                    }
                    footer={
                        <SystemTablePagination
                            pageIndex={safePageIndex}
                            pageCount={pageCount}
                            pageSize={pageSize}
                            totalCount={visibleMissions.length}
                            visibleCount={pagedMissions.length}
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
                            <SystemTableTh>{t('opsMissions.list.col.code')}</SystemTableTh>
                            <SystemTableTh>{t('opsMissions.list.col.title')}</SystemTableTh>
                            <SystemTableTh>{t('opsMissions.list.col.location')}</SystemTableTh>
                            <SystemTableTh>{t('opsMissions.list.col.start')}</SystemTableTh>
                            <SystemTableTh>{t('opsMissions.list.col.status')}</SystemTableTh>
                            <SystemTableTh align="right">{t('opsMissions.overview.fleet.actions')}</SystemTableTh>
                        </tr>
                    </SystemTableHead>
                    <SystemTableBody>
                        {pagedMissions.map(mission => {
                            const tab = classifyPilotTaskTab(mission);
                            const preflightOpen = openPreflightId === mission.id;
                            const completeOpen = openCompleteId === mission.id || tab === 'IN_FLIGHT';
                            const uploadedFiles = uploadedNamesByMission[mission.id] ?? [];
                            const hasExpanded = preflightOpen || (tab !== 'COMPLETED' && completeOpen);

                            return (
                                <Fragment key={mission.id}>
                                    <SystemTableRow>
                                        <SystemTableTd className="whitespace-nowrap font-mono font-semibold text-foreground">
                                            <Link
                                                href={`/operations/missions/${mission.id}`}
                                                className="text-foreground hover:text-primary hover:underline"
                                            >
                                                #{mission.code || mission.id}
                                            </Link>
                                        </SystemTableTd>
                                        <SystemTableTd className="max-w-[22rem]">
                                            <Link
                                                href={`/operations/missions/${mission.id}`}
                                                className="line-clamp-2 font-semibold text-foreground hover:text-primary"
                                            >
                                                {sanitizeMarketplaceText(mission.title)}
                                            </Link>
                                        </SystemTableTd>
                                        <SystemTableTd className="max-w-[12rem] text-muted">
                                            <span className="line-clamp-1">{sanitizeMarketplaceText(mission.locationName)}</span>
                                        </SystemTableTd>
                                        <SystemTableTd className="whitespace-nowrap tabular-nums text-muted">
                                            {mission.requestedDate}
                                        </SystemTableTd>
                                        <SystemTableTd className="whitespace-nowrap">
                                            <span className="inline-flex items-center rounded-badge bg-slate-100 px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold text-foreground">
                                                {t(`opsMarketplace.pilotToday.tabs.${tab}`)}
                                            </span>
                                        </SystemTableTd>
                                        <SystemTableTd align="right" className="whitespace-nowrap">
                                            <div className="inline-flex items-center justify-end gap-1.5">
                                                {tab !== 'COMPLETED' && (
                                                    <button
                                                        type="button"
                                                        aria-label={t('opsMarketplace.pilotToday.preflightToggle')}
                                                        title={t('opsMarketplace.pilotToday.preflightToggle')}
                                                        aria-pressed={preflightOpen}
                                                        onClick={() =>
                                                            setOpenPreflightId(preflightOpen ? null : mission.id)
                                                        }
                                                        className={`inline-flex h-8 w-8 items-center justify-center rounded-control border transition-colors ${
                                                            preflightOpen
                                                                ? 'border-foreground bg-slate-100 text-foreground'
                                                                : 'border-border bg-card text-slate-600 hover:bg-[#fafafa] hover:text-foreground'
                                                        }`}
                                                    >
                                                        <ClipboardCheck size={14} aria-hidden="true"/>
                                                    </button>
                                                )}

                                                {tab === 'ACTIVE' && (
                                                    <button
                                                        type="button"
                                                        disabled={busyMissionId === mission.id}
                                                        aria-label={t('opsMarketplace.pilotToday.startSimulation')}
                                                        title={t('opsMarketplace.pilotToday.startSimulation')}
                                                        onClick={() => void handleStartSimulation(mission)}
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-control bg-primary text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
                                                    >
                                                        <PlaneTakeoff size={14} aria-hidden="true"/>
                                                    </button>
                                                )}

                                                {tab === 'IN_FLIGHT' && (
                                                    <Link
                                                        href={`/operations/simulation?missionId=${mission.id}${mission.uavId ? `&uavId=${mission.uavId}` : ''}`}
                                                        aria-label={t('opsMarketplace.pilotToday.openSimulation')}
                                                        title={t('opsMarketplace.pilotToday.openSimulation')}
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-control bg-slate-900 text-white transition-colors hover:bg-slate-800"
                                                    >
                                                        <Gamepad2 size={14} aria-hidden="true"/>
                                                    </Link>
                                                )}

                                                {tab !== 'COMPLETED' && (
                                                    <button
                                                        type="button"
                                                        aria-label={t('opsMarketplace.pilotToday.completeToggle')}
                                                        title={t('opsMarketplace.pilotToday.completeToggle')}
                                                        aria-pressed={completeOpen}
                                                        onClick={() =>
                                                            setOpenCompleteId(
                                                                openCompleteId === mission.id ? null : mission.id,
                                                            )
                                                        }
                                                        className={`inline-flex h-8 w-8 items-center justify-center rounded-control border transition-colors ${
                                                            completeOpen
                                                                ? 'border-foreground bg-slate-100 text-foreground'
                                                                : 'border-border bg-card text-slate-600 hover:bg-[#fafafa] hover:text-foreground'
                                                        }`}
                                                    >
                                                        <PackageCheck size={14} aria-hidden="true"/>
                                                    </button>
                                                )}

                                                <Link
                                                    href={`/operations/missions/${mission.id}`}
                                                    aria-label={t('opsMarketplace.orders.card.openDetail')}
                                                    title={t('opsMarketplace.orders.card.openDetail')}
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-border bg-card text-muted transition-colors hover:bg-[#fafafa] hover:text-foreground"
                                                >
                                                    <ExternalLink size={13} aria-hidden="true"/>
                                                </Link>
                                            </div>
                                        </SystemTableTd>
                                    </SystemTableRow>

                                    {hasExpanded && (
                                        <tr className="bg-[#fafafa]">
                                            <td colSpan={6} className="p-0">
                                                {preflightOpen && (
                                                    <MissionPreflightCard
                                                        embedded
                                                        mission={mission}
                                                        canSign={can('MISSION_STATUS_UPDATE') || can('MISSION_VIEW')}
                                                        onSigned={onRefresh}
                                                    />
                                                )}

                                                {tab !== 'COMPLETED' && completeOpen && (
                                                    <div className="space-y-3 border-t border-border bg-[#fafafa] p-4">
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-control border border-dashed border-border-input bg-card px-3 text-xs font-semibold whitespace-nowrap text-foreground hover:border-primary hover:text-primary">
                                                                <FileUp size={14} aria-hidden="true"/>
                                                                <span>
                                                                    {uploadingMissionId === mission.id
                                                                        ? t('opsMarketplace.pilotToday.uploading')
                                                                        : t('opsMarketplace.pilotToday.uploadDeliverable')}
                                                                </span>
                                                                <input
                                                                    type="file"
                                                                    accept={MEDIA_ACCEPT}
                                                                    className="sr-only"
                                                                    disabled={uploadingMissionId === mission.id}
                                                                    onChange={e => {
                                                                        const file = e.target.files?.[0];
                                                                        if (file) void handleUploadDeliverable(mission, file);
                                                                        e.target.value = '';
                                                                    }}
                                                                />
                                                            </label>

                                                            {uploadedFiles.length > 0 && (
                                                                <span className="text-xs font-semibold text-slate-700">
                                                                    {t('opsMarketplace.pilotToday.uploadedFiles', {
                                                                        count: uploadedFiles.length,
                                                                    })}
                                                                    : {uploadedFiles.join(', ')}
                                                                </span>
                                                            )}
                                                        </div>

                                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                            <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                                                <span>
                                                                    {t('opsMarketplace.pilotToday.handoverNote')}
                                                                    <RequiredMark/>
                                                                </span>
                                                                <input
                                                                    className="h-9 w-full rounded-control border border-border-input bg-card px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                                                                    value={handoverNoteByMission[mission.id] ?? ''}
                                                                    onChange={e =>
                                                                        setHandoverNoteByMission(s => ({
                                                                            ...s,
                                                                            [mission.id]: e.target.value,
                                                                        }))
                                                                    }
                                                                    placeholder={t('opsMarketplace.pilotToday.handoverPlaceholder')}
                                                                />
                                                            </label>

                                                            <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                                                <span>
                                                                    {t('opsMarketplace.pilotToday.equipmentCondition')}
                                                                    <OptionalMark/>
                                                                </span>
                                                                <input
                                                                    className="h-9 w-full rounded-control border border-border-input bg-card px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                                                                    value={
                                                                        conditionByMission[mission.id] ??
                                                                        t('opsMarketplace.pilotToday.equipmentConditionDefault')
                                                                    }
                                                                    onChange={e =>
                                                                        setConditionByMission(s => ({
                                                                            ...s,
                                                                            [mission.id]: e.target.value,
                                                                        }))
                                                                    }
                                                                />
                                                            </label>
                                                        </div>

                                                        <div className="flex justify-end">
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                disabled={busyMissionId === mission.id}
                                                                onClick={() => void handleCompleteMission(mission)}
                                                                className="whitespace-nowrap"
                                                            >
                                                                <PackageCheck size={14} className="mr-1.5 inline" aria-hidden="true"/>
                                                                {t('opsMarketplace.pilotToday.submitComplete')}
                                                            </Button>
                                                        </div>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            );
                        })}
                    </SystemTableBody>
                </SystemTable>
            )}
        </section>
    );
}
