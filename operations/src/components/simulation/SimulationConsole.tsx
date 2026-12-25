'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowLeft, ExternalLink, PlaneTakeoff, Radio, ScrollText, Wifi} from 'lucide-react';
import {Button, Card, CardContent, CardHeader, CardTitle} from '@/components/ui';
import type {DrawMode} from '@/components/simulation/SimulationMap';
import {SimulationRunHistoryCard} from '@/components/simulation/SimulationRunHistoryCard';
import {type SimulationParams, SimulationSetupCard} from '@/components/simulation/SimulationSetupCard';
import {SimulationTargetCard} from '@/components/simulation/SimulationTargetCard';
import {SimulationTelemetryHud} from '@/components/simulation/SimulationTelemetryHud';
import {useAirspaceZones} from '@/hooks/useAirspace';
import {useProviderOrders} from '@/hooks/useMarketplace';
import {useMissions} from '@/hooks/useOperationsMissions';
import {useSimulationMutations, useSimulationRuns, useSimulations} from '@/hooks/useSimulation';
import {useUavs} from '@/hooks/useUavs';
import {cn} from '@/lib/utils';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {LatLng, SimCommand, SimEventLevel, SimulationState, SurveyPlan} from '@/types/simulation.types';
import {readableErrorText} from '@/lib/api';

const SimulationMap = dynamic(() => import('@/components/simulation/SimulationMap').then(m => m.SimulationMap), {ssr: false});
const UavModelViewer = dynamic(
    () => import('@/components/visuals/UavModelViewer').then(m => m.UavModelViewer),
    {ssr: false, loading: () => <div className="h-[21.25rem] animate-pulse rounded-control bg-[#fafafa]"/>},
);

const EVENT_LEVEL_TONE: Record<SimEventLevel, string> = {
    INFO: 'text-slate-600',
    WARNING: 'text-amber-700',
    CRITICAL: 'text-primary font-semibold',
};

const DEFAULTS: SimulationParams = {
    altitudeMeters: 50,
    cruiseSpeedMs: 8,
    packetLossPct: 0,
    latencyMs: 150,
    batteryPct: 100,
    sideOverlapPercent: 65,
    windSpeedMs: 3.5,
    windDirectionDeg: 120,
    timeScale: 1,
};

function errorText(error: unknown, fallback: string) {
    return error instanceof Error && error.message ? readableErrorText(error.message) : fallback;
}

/**
 * Console for simulated flights & digital mission rehearsals: plan a route or a survey area, overlay active
 * civil airspace & NOTAM zones, tune wind vectors & time scale, inject GNSS/battery faults live, and audit
 * persisted rehearsal history.
 */
export function SimulationConsole({initialMissionId}: { initialMissionId?: number } = {}) {
    const {t, formatNumber, formatDate} = useI18n();
    const {can, permissionsReady, isAuthenticated} = useAuth();
    const canFly = can('UAV_UPDATE');
    const canViewMissions = permissionsReady && (can('MISSION_VIEW') || can('MISSION_VIEW_ALL'));
    const [modelInView, setModelInView] = useState(false);
    const modelAnchorRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (modelInView) return;
        const node = modelAnchorRef.current;
        if (!node || typeof IntersectionObserver === 'undefined') {
            setModelInView(true);
            return;
        }
        const observer = new IntersectionObserver(
            entries => {
                if (entries.some(e => e.isIntersecting)) {
                    setModelInView(true);
                    observer.disconnect();
                }
            },
            {rootMargin: '160px 0px'},
        );
        observer.observe(node);
        return () => observer.disconnect();
    }, [modelInView]);

    const uavs = useUavs(0);
    const sims = useSimulations();
    const runs = useSimulationRuns();
    const airspace = useAirspaceZones(true);
    const {missions: opsMissions} = useMissions(undefined, canViewMissions);
    const providerOrdersQuery = useProviderOrders(isAuthenticated);
    const missions = useMemo(() => {
        const byId = new Map<number, (typeof opsMissions)[number]>();
        for (const m of opsMissions) byId.set(m.id, m);
        for (const m of providerOrdersQuery.data ?? []) {
            if (!byId.has(m.id)) byId.set(m.id, m);
        }
        return Array.from(byId.values());
    }, [opsMissions, providerOrdersQuery.data]);
    const {start, rehearseMission, command, stop, surveyPlan} = useSimulationMutations();

    const fleet = useMemo(() => uavs.data?.content ?? [], [uavs.data]);
    const [picked, setPicked] = useState<number | null>(() => {
        if (typeof window === 'undefined') return null;
        const raw = new URLSearchParams(window.location.search).get('uavId');
        const parsed = raw ? Number(raw) : NaN;
        return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
    });
    const [selectedMissionId, setSelectedMissionId] = useState<number | ''>(() => {
        if (initialMissionId && Number.isSafeInteger(initialMissionId) && initialMissionId > 0) {
            return initialMissionId;
        }
        if (typeof window === 'undefined') return '';
        const raw = new URLSearchParams(window.location.search).get('missionId');
        const parsed = raw ? Number(raw) : NaN;
        return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : '';
    });

    const boundMission = useMemo(
        () => (selectedMissionId !== '' ? missions.find(m => m.id === selectedMissionId) ?? null : null),
        [missions, selectedMissionId],
    );
    const uavId = picked ?? boundMission?.uavId ?? sims.data?.[0]?.uavId ?? fleet[0]?.id ?? null;
    const selectedUav = fleet.find(u => u.id === uavId) ?? null;
    const active: SimulationState | null = sims.data?.find(s => s.uavId === uavId) ?? null;

    const [drawMode, setDrawMode] = useState<DrawMode>('waypoints');
    const [route, setRoute] = useState<LatLng[]>([]);
    const [area, setArea] = useState<LatLng[]>([]);
    const [sweep, setSweep] = useState<SurveyPlan | null>(null);
    const [params, setParams] = useState<SimulationParams>(DEFAULTS);

    const plannedRoute = drawMode === 'area' ? sweep?.waypoints ?? [] : route;
    const num = (v: number, digits = 0) => formatNumber(v, {maximumFractionDigits: digits, minimumFractionDigits: digits});

    const pick = (p: LatLng) => {
        if (active) return;
        if (drawMode === 'waypoints') setRoute(r => [...r, p]);
        if (drawMode === 'area') {
            setArea(a => [...a, p]);
            setSweep(null);
        }
    };

    const generateSweep = () => surveyPlan.mutate(
        {
            vertices: area,
            altitudeMeters: params.altitudeMeters,
            sideOverlapPercent: params.sideOverlapPercent,
            cruiseSpeedMs: params.cruiseSpeedMs,
        },
        {onSuccess: setSweep, onError: e => toast.error(errorText(e, t('simulation.failed')))},
    );

    const launch = () => {
        if (uavId == null) return;
        start.mutate({
            uavId,
            waypoints: plannedRoute,
            altitudeMeters: params.altitudeMeters,
            cruiseSpeedMs: params.cruiseSpeedMs,
            packetLossPct: params.packetLossPct,
            latencyMs: params.latencyMs,
            batteryPct: params.batteryPct,
            windSpeedMs: params.windSpeedMs,
            windDirectionDeg: params.windDirectionDeg,
            timeScale: params.timeScale,
        }, {
            onSuccess: () => toast.success(t('simulation.started')),
            onError: e => toast.error(errorText(e, t('simulation.failed'))),
        });
    };

    const launchMissionRehearsal = () => {
        if (selectedMissionId === '') return;
        rehearseMission.mutate({
            missionId: selectedMissionId,
            windSpeedMs: params.windSpeedMs,
            windDirectionDeg: params.windDirectionDeg,
            timeScale: params.timeScale,
        }, {
            onSuccess: started => {
                setPicked(started.uavId);
                toast.success(t('simulation.rehearseStarted', {code: started.missionCode ?? `#${selectedMissionId}`}));
            },
            onError: e => toast.error(errorText(e, t('simulation.failed'))),
        });
    };

    const send = (c: SimCommand) => active && command.mutate({uavId: active.uavId, command: c}, {
        onError: e => toast.error(errorText(e, t('simulation.failed'))),
    });

    const end = () => active && stop.mutate(active.uavId, {
        onError: e => toast.error(errorText(e, t('simulation.failed'))),
    });

    const handleUndoPoint = () => drawMode === 'area' ? (setArea(a => a.slice(0, -1)), setSweep(null)) : setRoute(r => r.slice(0, -1));
    const handleClearPoints = () => drawMode === 'area' ? (setArea([]), setSweep(null)) : setRoute([]);

    const busy = start.isPending || rehearseMission.isPending || command.isPending || stop.isPending;
    const airspaceZones = airspace.data ?? [];

    return (
        <div className="space-y-4">
            {!!sims.data?.length && (
                <div className="flex max-w-full min-w-0 flex-wrap justify-end gap-1.5" aria-label={t('simulation.running')}>
                    {sims.data.map(s => (
                        <Button
                            key={s.uavId}
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setPicked(s.uavId)}
                            leftIcon={<Radio size={12} aria-hidden="true"/>}
                            className={cn(
                                'h-[1.75rem] max-w-full shrink min-w-0 rounded-badge px-[0.625rem] text-[0.6875rem] font-semibold',
                                s.uavId === uavId
                                    ? 'border-foreground bg-slate-100 text-foreground hover:bg-slate-100'
                                    : 'bg-card text-muted',
                            )}
                        >
                            <span className="truncate">
                                {s.uavCode}{s.missionCode ? ` · ${s.missionCode}` : ''}
                            </span>
                        </Button>
                    ))}
                </div>
            )}

            {selectedMissionId !== '' && (
                <section className="flex flex-wrap items-center justify-between gap-[0.75rem] rounded-panel border border-border bg-card px-[1rem] py-[0.625rem]">
                    <div className="flex flex-wrap items-center gap-[0.625rem] min-w-0">
                        <span className="inline-flex items-center gap-[0.375rem] rounded-badge border border-border bg-[#fafafa] px-[0.5rem] py-[0.125rem] text-[0.75rem] font-semibold whitespace-nowrap text-foreground">
                            <PlaneTakeoff size={13} aria-hidden="true"/>
                            {t('opsMarketplace.simulation.orderBannerBadge')}
                        </span>
                        <strong className="truncate text-[0.875rem] font-semibold text-foreground">
                            {boundMission
                                ? `${boundMission.code} · ${boundMission.title}`
                                : t('opsMarketplace.simulation.orderCode', {code: selectedMissionId})}
                        </strong>
                        <span className="inline-flex items-center gap-[0.25rem] rounded-badge bg-slate-900/[0.04] px-[0.5rem] py-[0.125rem] text-[0.75rem] font-medium whitespace-nowrap text-muted">
                            <Wifi size={12} className="text-foreground" aria-hidden="true"/>
                            {t('opsMarketplace.simulation.linkStatus')}:{' '}
                            {active
                                ? `${num(active.link.averageLatencyMs)} ms · ${num(active.batteryPct)}%`
                                : t('opsMarketplace.simulation.linkOnline')}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-[0.375rem]">
                        <Link
                            href="/operations/provider/orders"
                            aria-label={t('opsMarketplace.simulation.backToOrders')}
                            title={t('opsMarketplace.simulation.backToOrders')}
                            className="inline-flex h-[2rem] w-[2rem] items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground"
                        >
                            <ArrowLeft size={14} aria-hidden="true"/>
                        </Link>
                        <Link
                            href={`/operations/missions/${selectedMissionId}`}
                            aria-label={t('opsMarketplace.simulation.orderDetail')}
                            title={t('opsMarketplace.simulation.orderDetail')}
                            className="inline-flex h-[2rem] w-[2rem] items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground"
                        >
                            <ExternalLink size={14} aria-hidden="true"/>
                        </Link>
                    </div>
                </section>
            )}

            <div className="grid gap-4 lg:grid-cols-[22.5rem_minmax(0,1fr)]">
                <aside className="space-y-4">
                    <SimulationTargetCard
                        fleet={fleet}
                        isLoadingUavs={uavs.isLoading}
                        uavId={uavId}
                        onSelectUav={setPicked}
                        canViewMissions={canViewMissions}
                        missions={missions}
                        selectedMissionId={selectedMissionId}
                        onSelectMission={setSelectedMissionId}
                        onRehearseMission={launchMissionRehearsal}
                        canFly={canFly}
                        busy={busy}
                    />

                    {active ? (
                        <SimulationTelemetryHud
                            state={active}
                            busy={busy}
                            canFly={canFly}
                            onCommand={send}
                            onToggleGpsFault={() => send('SIMULATE_GPS_DEGRADE')}
                            onInjectBatteryDrop={() => send('SIMULATE_BATTERY_DROP')}
                            onStop={end}
                            num={num}
                        />
                    ) : (
                        <SimulationSetupCard
                            uavId={uavId}
                            canFly={canFly}
                            busy={busy}
                            isGeneratingSweep={surveyPlan.isPending}
                            drawMode={drawMode}
                            onChangeDrawMode={setDrawMode}
                            routeCount={route.length}
                            areaCount={area.length}
                            plannedRouteCount={plannedRoute.length}
                            sweep={sweep}
                            onUndoPoint={handleUndoPoint}
                            onClearPoints={handleClearPoints}
                            onGenerateSweep={generateSweep}
                            params={params}
                            onChangeParams={setParams}
                            onClearSweep={() => setSweep(null)}
                            onLaunch={launch}
                            num={num}
                        />
                    )}
                </aside>

                <div className="space-y-4">
                    <div className="h-[35rem]">
                        <SimulationMap
                            state={active}
                            draftRoute={active ? [] : plannedRoute}
                            draftArea={active ? [] : area}
                            drawMode={active ? 'none' : drawMode}
                            airspaceZones={airspaceZones}
                            airspaceBadgeLabel={airspaceZones.length ? t('simulation.airspaceZonesOverlay', {count: airspaceZones.length}) : undefined}
                            onPick={pick}
                        />
                    </div>
                    <div ref={modelAnchorRef} className="min-h-[21.25rem] rounded-panel border border-border bg-card p-4">
                        {modelInView ? (
                            <UavModelViewer
                                serial={selectedUav?.serialNumber ?? active?.uavCode ?? 'UAV-350-GNSS'}
                                model={selectedUav?.model ?? 'Enterprise GNSS Quadcopter'}
                                status={active && active.mode !== 'LANDED' ? 'IN_USE' : (selectedUav?.status ?? 'AVAILABLE')}
                            />
                        ) : (
                            <div className="h-[21.25rem] animate-pulse rounded-control bg-[#fafafa]" aria-hidden="true"/>
                        )}
                    </div>
                    {active && (
                        <Card>
                            <CardHeader className="px-4 py-2.5">
                                <CardTitle className="flex items-center gap-2 text-xs font-semibold text-foreground">
                                    <ScrollText size={15} className="text-primary" aria-hidden="true"/>
                                    {t('simulation.events')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-4">
                                <ol className="m-0 max-h-48 list-none space-y-1 overflow-y-auto p-0 text-xs">
                                    {active.events.map((e, i) => (
                                        <li key={`${e.at}-${i}`} className="flex gap-2">
                                            <time className="shrink-0 tabular-nums text-slate-400">{e.at.slice(11, 19)}</time>
                                            <span className={EVENT_LEVEL_TONE[e.level]}>{e.message}</span>
                                        </li>
                                    ))}
                                </ol>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>

            <SimulationRunHistoryCard runs={runs.data ?? []} num={num} formatDate={formatDate}/>
        </div>
    );
}
