'use client';

import React, {useEffect, useMemo, useState} from 'react';
import Link from 'next/link';
import {LifeBuoy, RotateCcw, Send} from 'lucide-react';
import {ErrorBoundary, Spinner} from '@/components/ui';
import {AiViewfinder} from '@/components/sar/AiViewfinder';
import {SarTacticalMap} from '@/components/sar/SarTacticalMap';
import {UavTelemetryHud} from '@/components/sar/UavTelemetryHud';
import {Kv260EdgeStatusCard} from '@/components/sar/Kv260EdgeStatusCard';
import {UavModelViewer} from '@/components/visuals/UavModelViewer';
import {useSarDetections, useSarDispatchRescue, useSarMissions, useSarReturnToHome, useSarTasks} from '@/hooks/useSar';
import {useMissionTelemetry} from '@/hooks/useTelemetry';
import type {SarCockpitMission, SarDispatchResult} from '@/types/sar.types';
import {useAuth} from '@/providers/AuthContext';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import {cn} from '@/lib/utils';


const sarStatusTone: Record<string, string> = {
    SEARCHING: 'bg-slate-100 text-foreground border-border',
    SUSPENDED: 'bg-amber-50 text-warning border-amber-200',
    TARGET_LOCATED: 'bg-primary/10 text-primary border-primary/20',
    RESCUED: 'bg-slate-100 text-foreground border-border',
};

export function SarCockpitPanel() {
    const {t} = useI18n();
    const {can} = useAuth();
    const missionsQuery = useSarMissions();
    const missions = useMemo(() => missionsQuery.data ?? [], [missionsQuery.data]);
    const [chosenId, setChosenId] = useState<number | null>(null);
    const mission = missions.find(m => m.missionId === chosenId) ?? missions[0] ?? null;

    if (missionsQuery.isPending) return <div className="flex min-h-[20rem] items-center justify-center"><Spinner label={t('opsShared.sar.cockpit.loading')}/></div>;
    if (missionsQuery.isError) return (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-[0.75rem] rounded-panel border border-danger/30 bg-danger/10 p-[0.875rem] text-[0.8125rem] text-danger">
            <span>{t('opsShared.sar.cockpit.loadError')}</span>
            <button type="button" onClick={() => void missionsQuery.refetch()} className="rounded-control border border-border-input bg-card px-[0.75rem] py-[0.3125rem] text-[0.75rem] font-semibold text-foreground hover:bg-slate-50 cursor-pointer">
                {t('common.retry')}
            </button>
        </div>
    );
    if (!mission) {
        const canDispatch = can('MISSION_CONFIRM') || can('MISSION_VIEW_ALL');
        return <div className="rounded-panel border border-dashed border-border bg-card/60 px-[1.25rem] py-[2rem] text-center">
            <LifeBuoy size={24} className="mx-auto text-slate-400" aria-hidden="true"/>
            <h2 className="m-0 mt-[0.5rem] text-[0.9375rem] font-semibold text-foreground">{t('opsShared.sar.cockpit.emptyTitle')}</h2>
            <p className="mx-auto mt-[0.25rem] max-w-[26rem] text-[0.8125rem] text-muted">{t('opsShared.sar.cockpit.emptyBody')}</p>
            <Link
                href={canDispatch ? '/operations/dispatch/missions' : '/operations/assigned-missions'}
                className="mt-[0.75rem] inline-flex min-h-[1.875rem] items-center rounded-control border border-border-input bg-card px-[0.75rem] py-[0.25rem] text-[0.75rem] font-semibold text-foreground hover:bg-slate-50"
            >
                {canDispatch ? t('opsShared.sar.cockpit.openDispatch') : t('operationsNav.assignedMissions')}
            </Link>
        </div>;
    }

    return <MissionCockpit key={mission.missionId} mission={mission} missions={missions} onChoose={setChosenId}
                           canOperate={can('MISSION_STATUS_UPDATE') || can('MISSION_VIEW_ALL')}/>;
}

function MissionCockpit({mission, missions, onChoose, canOperate}: {
    mission: SarCockpitMission; missions: SarCockpitMission[]; onChoose: (id: number) => void; canOperate: boolean;
}) {
    const {t, formatDate} = useI18n();
    const [selectedId, setSelectedId] = useState<number | null>(null);

    const detectionsQuery = useSarDetections(mission.missionId);
    const tasksQuery = useSarTasks(mission.missionId);
    const telemetryQuery = useMissionTelemetry(mission.missionId, {enabled: mission.uavId != null});
    const detections = useMemo(() => detectionsQuery.data ?? [], [detectionsQuery.data]);
    const selected = detections.find(d => d.id === selectedId) ?? null;
    const telemetry = telemetryQuery.data ?? null;
    const latestTask = useMemo(() => [...(tasksQuery.data ?? [])]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null, [tasksQuery.data]);

    const report = (result: SarDispatchResult, queuedKey: string, unconfiguredKey: string) => {
        if (result.status === 'QUEUED') toast.success(t(queuedKey, {code: mission.missionCode}));
        else toast.warning(t(unconfiguredKey, {event: result.eventType}));
    };
    const fail = (error: unknown) => toast.error(error instanceof Error ? error.message : t('opsShared.sar.cockpit.actionFailed'));

    const dispatch = useSarDispatchRescue(mission.missionId, {
        onSuccess: r => report(r, 'opsShared.sar.cockpit.dispatchQueued', 'opsShared.sar.cockpit.dispatchUnconfigured'),
        onError: fail,
    });
    const rth = useSarReturnToHome(mission.missionId, {
        onSuccess: r => report(r, 'opsShared.sar.cockpit.rthQueued', 'opsShared.sar.cockpit.rthUnconfigured'),
        onError: fail,
    });

    const targetReady = selected?.latitude != null && selected.longitude != null;
    const onDispatch = async () => {
        if (!selected || !targetReady) {
            toast.info(t('opsShared.sar.cockpit.selectTarget'));
            return;
        }
        const coords = `${selected.latitude!.toFixed(5)}, ${selected.longitude!.toFixed(5)}`;
        if (!(await confirmDialog({
            description: t('opsShared.sar.cockpit.dispatchConfirm', {coords, code: mission.missionCode}),
            variant: 'primary',
        }))) return;
        dispatch.mutate(selected);
    };
    const onRth = async () => {
        if (!(await confirmDialog(t('opsShared.sar.cockpit.rthConfirm', {uav: mission.uavSerialNumber ?? ''})))) return;
        rth.mutate();
    };

    return <div className="space-y-[1rem]">
        <div className="flex flex-col gap-[0.75rem] bg-transparent pb-[0.25rem] lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
                <div className="mb-[0.375rem] flex flex-wrap items-center gap-[0.5rem]">
                    {(mission.priority === 'HIGH' || mission.priority === 'URGENT') &&
                        <span className="flex items-center gap-[0.375rem] rounded-badge border border-primary/20 bg-primary/10 px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold text-primary">
                            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true"/>{t('opsShared.sar.cockpit.urgent')}</span>}
                    <span className={cn('rounded-badge border px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold', sarStatusTone[mission.sarStatus])}>
                        {t(`opsShared.sar.status.${mission.sarStatus}`)}</span>
                    {missions.length > 1 ? <label className="flex items-center gap-[0.375rem] text-[0.75rem] text-muted">
                        <span className="sr-only">{t('opsShared.sar.cockpit.chooseMission')}</span>
                        <select value={mission.missionId} onChange={e => onChoose(Number(e.target.value))}
                                className="h-9 rounded-control border-0 bg-slate-900/[0.04] px-3 text-xs font-medium tabular-nums text-foreground outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15">
                            {missions.map(m => <option key={m.missionId} value={m.missionId}>{m.missionCode} · {m.missionTitle}</option>)}
                        </select>
                    </label> : <span className="text-[0.75rem] font-semibold tabular-nums text-muted">{mission.missionCode}</span>}
                </div>
                <h2 className="m-0 truncate text-[1rem] font-semibold tracking-tight text-foreground">{mission.missionTitle}</h2>
                <p className="m-0 mt-[0.25rem] text-[0.75rem] text-muted">
                    {t('opsShared.sar.cockpit.station')} <strong className="text-foreground">{mission.stationName ?? '—'}</strong>
                    {' · '}{t('opsShared.sar.cockpit.pilot')} <strong className="text-foreground">{mission.operatorName ?? t('opsShared.sar.cockpit.unassigned')}</strong>
                    {' · '}{t('opsShared.sar.cockpit.flightTime')} <FlightClock start={mission.startTime}/>
                    {mission.victimCountEstimated != null && <>{' · '}{t('opsShared.sar.cockpit.victims', {count: mission.victimCountEstimated})}</>}
                </p>
                {mission.updatedAt && <p className="m-0 mt-[0.125rem] text-[0.6875rem] text-muted">{t('opsShared.sar.cockpit.updated', {at: formatDate(mission.updatedAt, {dateStyle: 'short', timeStyle: 'short'})})}</p>}
            </div>
            {canOperate && <div className="flex flex-wrap items-center gap-[0.5rem]">
                <button type="button" onClick={() => void onDispatch()} disabled={dispatch.isPending}
                        title={targetReady ? undefined : t('opsShared.sar.cockpit.selectTarget')}
                        className={cn('inline-flex min-h-[2.125rem] items-center gap-[0.375rem] rounded-control px-[0.875rem] py-[0.375rem] text-[0.8125rem] font-semibold transition-colors disabled:opacity-60',
                            targetReady ? 'border border-border-input bg-card text-foreground hover:bg-slate-50' : 'border border-border bg-slate-100 text-muted')}>
                    <Send size={14} aria-hidden="true"/>{t('opsShared.sar.cockpit.dispatchButton')}</button>
                <button type="button" onClick={() => void onRth()} disabled={rth.isPending || mission.uavId == null}
                        className="inline-flex min-h-[2.125rem] items-center gap-[0.375rem] rounded-control bg-primary px-[0.875rem] py-[0.375rem] text-[0.8125rem] font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60">
                    <RotateCcw size={14} aria-hidden="true"/>{t('opsShared.sar.cockpit.rthButton')}</button>
            </div>}
        </div>

        <div className="grid grid-cols-1 gap-[0.75rem] xl:grid-cols-2">
            <ErrorBoundary fallbackTitle={t('opsShared.sar.cockpit.cameraError')}>
                <AiViewfinder missionId={mission.missionId} detections={detections} task={latestTask}
                              loading={detectionsQuery.isPending} failed={detectionsQuery.isError}
                              selectedId={selectedId} onSelect={setSelectedId} canVerify={canOperate}/>
            </ErrorBoundary>
            <ErrorBoundary fallbackTitle={t('opsShared.sar.cockpit.mapError')}>
                <SarTacticalMap mission={mission} detections={detections} telemetry={telemetry}
                                selectedId={selectedId} onSelect={setSelectedId}/>
            </ErrorBoundary>
        </div>

        <div className="grid grid-cols-1 gap-[0.75rem] xl:grid-cols-2">
            <ErrorBoundary fallbackTitle={t('opsShared.sar.cockpit.hudError')}>
                <UavTelemetryHud mission={mission} telemetry={telemetry} loading={telemetryQuery.isPending && mission.uavId != null}/>
            </ErrorBoundary>
            <ErrorBoundary fallbackTitle={t('opsShared.sar.cockpit.kv260Error')}>
                <Kv260EdgeStatusCard task={latestTask} loading={tasksQuery.isPending}/>
            </ErrorBoundary>
        </div>

        <div className="rounded-panel border border-border bg-card p-4">
            <UavModelViewer
                serial={mission.uavSerialNumber ?? 'UAV-350-GNSS'}
                model={mission.uavModel ?? 'Enterprise GNSS Quadcopter'}
                status="IN_USE"
            />
        </div>
    </div>;
}

/** Elapsed time since the mission started, ticking once a second. */
function FlightClock({start}: { start: string | null }) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!start) return;
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, [start]);
    const begin = start ? Date.parse(start) : NaN;
    if (!Number.isFinite(begin) || begin > now) return <strong className="tabular-nums text-slate-800">—</strong>;
    const s = Math.floor((now - begin) / 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return <strong className="tabular-nums font-bold text-slate-800">{pad(Math.floor(s / 3600))}:{pad(Math.floor(s / 60) % 60)}:{pad(s % 60)}</strong>;
}
