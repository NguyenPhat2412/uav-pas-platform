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
    SEARCHING: 'bg-uav-blue-light text-uav-blue border-blue-200',
    SUSPENDED: 'bg-uav-amber-light text-amber-800 border-amber-200',
    TARGET_LOCATED: 'bg-uav-red-light text-primary border-rose-200',
    RESCUED: 'bg-uav-blue-light text-uav-blue border-blue-200',
};

export function SarCockpitPanel() {
    const {t} = useI18n();
    const {can} = useAuth();
    const missionsQuery = useSarMissions();
    const missions = useMemo(() => missionsQuery.data ?? [], [missionsQuery.data]);
    const [chosenId, setChosenId] = useState<number | null>(null);
    const mission = missions.find(m => m.missionId === chosenId) ?? missions[0] ?? null;

    if (missionsQuery.isPending) return <div className="flex min-h-[320px] items-center justify-center"><Spinner label={t('opsShared.sar.cockpit.loading')}/></div>;
    if (missionsQuery.isError) return (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-l-4 border-rose-200 border-l-primary bg-uav-red-light p-4 text-sm text-primary">
            <span>{t('opsShared.sar.cockpit.loadError')}</span>
            <button type="button" onClick={() => void missionsQuery.refetch()} className="rounded-control border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-primary hover:bg-rose-50 cursor-pointer">
                {t('common.retry')}
            </button>
        </div>
    );
    if (!mission) {
        const canDispatch = can('MISSION_CONFIRM') || can('MISSION_VIEW_ALL');
        return <div className="rounded-panel border border-border bg-card p-8 text-center">
            <LifeBuoy size={28} className="mx-auto text-slate-400" aria-hidden="true"/>
            <h2 className="mt-3 text-base font-bold text-slate-900">{t('opsShared.sar.cockpit.emptyTitle')}</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{t('opsShared.sar.cockpit.emptyBody')}</p>
            <Link
                href={canDispatch ? '/operations/dispatch/missions' : '/operations/assigned-missions'}
                className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline"
            >
                {canDispatch ? t('opsShared.sar.cockpit.openDispatch') : t('opsNav.assignedMissions')}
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

    return <div className="space-y-5">
        <div className="flex flex-col gap-4 rounded-panel border border-l-4 border-border border-l-primary bg-card p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    {(mission.priority === 'HIGH' || mission.priority === 'URGENT') &&
                        <span className="flex items-center gap-1.5 rounded-badge border border-rose-200 bg-uav-red-light px-2.5 py-0.5 text-[11px] font-bold text-primary">
                            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true"/>{t('opsShared.sar.cockpit.urgent')}</span>}
                    <span className={cn('rounded-badge border px-2.5 py-0.5 text-[11px] font-bold', sarStatusTone[mission.sarStatus])}>
                        {t(`opsShared.sar.status.${mission.sarStatus}`)}</span>
                    {missions.length > 1 ? <label className="flex items-center gap-1.5 text-xs text-slate-500">
                        <span className="sr-only">{t('opsShared.sar.cockpit.chooseMission')}</span>
                        <select value={mission.missionId} onChange={e => onChoose(Number(e.target.value))}
                                className="h-7 rounded-control border border-border bg-card px-2 text-xs font-semibold tabular-nums text-slate-800">
                            {missions.map(m => <option key={m.missionId} value={m.missionId}>{m.missionCode} · {m.missionTitle}</option>)}
                        </select>
                    </label> : <span className="text-xs font-semibold tabular-nums text-slate-500">{mission.missionCode}</span>}
                </div>
                <h2 className="truncate text-lg font-extrabold tracking-tight text-slate-900">{mission.missionTitle}</h2>
                <p className="mt-1 text-xs text-slate-500">
                    {t('opsShared.sar.cockpit.station')} <strong className="text-slate-800">{mission.stationName ?? '—'}</strong>
                    {' · '}{t('opsShared.sar.cockpit.pilot')} <strong className="text-slate-800">{mission.operatorName ?? t('opsShared.sar.cockpit.unassigned')}</strong>
                    {' · '}{t('opsShared.sar.cockpit.flightTime')} <FlightClock start={mission.startTime}/>
                    {mission.victimCountEstimated != null && <>{' · '}{t('opsShared.sar.cockpit.victims', {count: mission.victimCountEstimated})}</>}
                </p>
                {mission.updatedAt && <p className="mt-0.5 text-[11px] text-slate-400">{t('opsShared.sar.cockpit.updated', {at: formatDate(mission.updatedAt, {dateStyle: 'short', timeStyle: 'short'})})}</p>}
            </div>
            {canOperate && <div className="flex flex-wrap items-center gap-2.5">
                <button type="button" onClick={() => void onDispatch()} disabled={dispatch.isPending}
                        title={targetReady ? undefined : t('opsShared.sar.cockpit.selectTarget')}
                        className={cn('flex min-h-11 items-center gap-2 rounded-control px-4 py-2.5 text-xs font-bold text-white transition disabled:opacity-60',
                            targetReady ? 'bg-uav-blue hover:bg-uav-blue-hover' : 'bg-slate-400')}>
                    <Send size={15} aria-hidden="true"/>{t('opsShared.sar.cockpit.dispatchButton')}</button>
                <button type="button" onClick={() => void onRth()} disabled={rth.isPending || mission.uavId == null}
                        className="flex min-h-11 items-center gap-2 rounded-control bg-primary px-4 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover disabled:opacity-60">
                    <RotateCcw size={15} aria-hidden="true"/>{t('opsShared.sar.cockpit.rthButton')}</button>
            </div>}
        </div>

        <div className="grid grid-cols-1 gap-px border border-slate-200 bg-slate-200 [&>*]:border-0 xl:grid-cols-2">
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

        <div className="grid grid-cols-1 gap-px border border-slate-200 bg-slate-200 [&>*]:border-0 xl:grid-cols-2">
            <ErrorBoundary fallbackTitle={t('opsShared.sar.cockpit.hudError')}>
                <UavTelemetryHud mission={mission} telemetry={telemetry} loading={telemetryQuery.isPending && mission.uavId != null}/>
            </ErrorBoundary>
            <ErrorBoundary fallbackTitle={t('opsShared.sar.cockpit.kv260Error')}>
                <Kv260EdgeStatusCard task={latestTask} loading={tasksQuery.isPending}/>
            </ErrorBoundary>
        </div>

        <UavModelViewer
            serial={mission.uavSerialNumber ?? 'UAV-350-GNSS'}
            model={mission.uavModel ?? 'Enterprise GNSS Quadcopter'}
            status="IN_USE"
        />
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
