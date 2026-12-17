'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import {useEffect, useMemo, useRef, useState} from 'react';
import {ExternalLink, MapPin, Navigation} from 'lucide-react';
import {
    Badge,
    Card,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui';
import {displayLabel} from '@/lib/presentation';
import {useI18n} from '@/providers/I18nContext';
import type {AdminAnalytics as Analytics} from '@/types/admin';
import {cn} from '@/lib/utils';
import {resolvePortalHref} from '@/utils/auth-entry';

const MissionMap = dynamic(
    () => import('@/components/dashboard/overview/MissionMap').then(m => m.MissionMap),
    {ssr: false},
);

// Strict Red & White shades so every status group stays in the red-white palette.
export const statusGroups = [
    {key: 'waiting', color: '#a1a1aa', states: ['PENDING_CONFIRMATION']},
    {key: 'scheduled', color: '#71717a', states: ['CONFIRMED', 'RESOURCE_RESERVED', 'READY']},
    {key: 'active', color: '#c43a4a', states: ['IN_PROGRESS']},
    {key: 'completed', color: '#3f3f46', states: ['COMPLETED']},
    {key: 'stopped', color: '#7f1d1d', states: ['CANCELLED', 'REJECTED', 'FAILED']},
    {key: 'draft', color: '#fecaca', states: ['DRAFT']},
] as const;

export function groupOf(status: string) {
    return (
        statusGroups.find(group => (group.states as readonly string[]).includes(status)) ??
        statusGroups[5]
    );
}

export function AdminAnalyticsMapSection({
    locations,
}: {
    locations: Analytics['missionLocations'];
}) {
    const {t} = useI18n();
    const [mapFilter, setMapFilter] = useState<string>('all');
    const [selectedMissionCode, setSelectedMissionCode] = useState<string | null>(null);
    const [mapInView, setMapInView] = useState(false);
    const mapAnchorRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (mapInView) return;
        const node = mapAnchorRef.current;
        if (!node || typeof IntersectionObserver === 'undefined') {
            setMapInView(true);
            return;
        }
        const observer = new IntersectionObserver(
            entries => {
                if (entries.some(e => e.isIntersecting)) {
                    setMapInView(true);
                    observer.disconnect();
                }
            },
            {rootMargin: '200px 0px'},
        );
        observer.observe(node);
        return () => observer.disconnect();
    }, [mapInView]);

    const allMapPoints = useMemo(
        () =>
            locations.map(p => {
                const g = groupOf(p.status);
                return {
                    ...p,
                    color: g.color,
                    label: displayLabel(p.status),
                    statusKey: g.key,
                    pulse: g.key === 'active' || g.key === 'waiting' || g.key === 'stopped',
                };
            }),
        [locations],
    );

    const filteredMapPoints = useMemo(
        () =>
            mapFilter === 'all'
                ? allMapPoints
                : allMapPoints.filter(p => p.statusKey === mapFilter),
        [allMapPoints, mapFilter],
    );

    const mapGroupCounts = useMemo(() => {
        const counts: Record<string, number> = {all: allMapPoints.length};
        for (const g of statusGroups) {
            counts[g.key] = allMapPoints.filter(p => p.statusKey === g.key).length;
        }
        return counts;
    }, [allMapPoints]);

    const activeMissionPoint = useMemo(
        () =>
            filteredMapPoints.find(p => p.code === selectedMissionCode) ??
            filteredMapPoints[0] ??
            null,
        [filteredMapPoints, selectedMissionCode],
    );

    return (
        <Card id="admin-mission-map" className="col-span-full min-w-0 rounded-panel border border-border bg-card">
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-5 py-3.5">
                <div className="flex items-start gap-2.5">
                    <MapPin size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                    <div className="flex flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <CardTitle className="m-0 text-[0.9375rem] font-semibold tracking-tight text-foreground">
                                {t('admin.analytics.mapTitle')}
                            </CardTitle>
                            <Badge variant="default" size="sm" className="tabular-nums">
                                {filteredMapPoints.length}/{allMapPoints.length} điểm bay
                            </Badge>
                        </div>
                        <CardDescription className="m-0 text-xs text-muted">
                            Nhấp vào bộ lọc trạng thái hoặc chọn trực tiếp từng nhiệm vụ bên phải để định vị tọa độ trên bản đồ.
                        </CardDescription>
                    </div>
                </div>
                <Link
                    href="/admin/fleet-map"
                    className="inline-flex h-8 items-center gap-1.5 rounded-control bg-primary px-3 text-xs font-semibold text-white transition hover:opacity-90"
                >
                    <span>Mở Bản đồ Đội bay Toàn màn hình</span>
                    <ExternalLink size={13} aria-hidden="true" />
                </Link>
            </CardHeader>

            <div className="flex flex-wrap items-center gap-1.5 border-b border-border/70 bg-slate-50/50 px-5 py-2.5" role="group" aria-label="Lọc điểm nhiệm vụ trên bản đồ">
                <button
                    type="button"
                    aria-pressed={mapFilter === 'all'}
                    onClick={() => setMapFilter('all')}
                    className={cn(
                        'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-control px-2.5 text-xs font-semibold transition-colors',
                        mapFilter === 'all'
                            ? 'bg-slate-900 text-white'
                            : 'bg-card text-foreground hover:bg-slate-900/[0.06]',
                    )}
                >
                    <span>Tất cả</span>
                    <span className="tabular-nums opacity-80">{mapGroupCounts.all ?? 0}</span>
                </button>
                {statusGroups.slice(0, 5).map(g => {
                    const isActive = mapFilter === g.key;
                    return (
                        <button
                            key={g.key}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => setMapFilter(isActive ? 'all' : g.key)}
                            className={cn(
                                'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-control px-2.5 text-xs font-medium transition-colors',
                                isActive
                                    ? 'bg-slate-900 font-semibold text-white'
                                    : 'bg-card text-foreground hover:bg-slate-900/[0.06]',
                            )}
                        >
                            <span
                                className="h-2 w-2 rounded-full"
                                style={{background: isActive ? '#ffffff' : g.color}}
                                aria-hidden="true"
                            />
                            <span>{t(`admin.analytics.status.${g.key}`)}</span>
                            <strong className="tabular-nums">{mapGroupCounts[g.key] ?? 0}</strong>
                        </button>
                    );
                })}
            </div>

            {allMapPoints.length ? (
                <div className="grid grid-cols-1 divide-y divide-border lg:grid-cols-[minmax(0,1fr)_20rem] lg:divide-x lg:divide-y-0">
                    <div ref={mapAnchorRef} className="relative min-w-0">
                        {mapInView ? (
                            <MissionMap
                                ariaLabel={t('admin.analytics.mapAria', {count: filteredMapPoints.length})}
                                points={filteredMapPoints}
                                selectedCode={activeMissionPoint?.code ?? null}
                                onSelect={setSelectedMissionCode}
                            />
                        ) : (
                            <div className="h-[26.5625rem] w-full animate-pulse bg-slate-100/70" aria-hidden="true" />
                        )}
                        {activeMissionPoint && (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-slate-50/70 px-4 py-2.5 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                                    <strong className="font-mono font-semibold text-foreground">{activeMissionPoint.code}</strong>
                                    <Badge variant="outline" size="sm" className="bg-card">
                                        {activeMissionPoint.label}
                                    </Badge>
                                    <span className="font-mono text-[0.6875rem] tabular-nums text-muted">
                                        ({activeMissionPoint.latitude.toFixed(4)}, {activeMissionPoint.longitude.toFixed(4)})
                                    </span>
                                </div>
                                <a href={resolvePortalHref('/operations/dispatch/missions')} className="font-semibold text-primary hover:underline">
                                    Điều phối nhiệm vụ →
                                </a>
                            </div>
                        )}
                    </div>

                    <aside className="flex max-h-[26.5625rem] flex-col bg-card" aria-label="Danh sách tọa độ nhiệm vụ">
                        <div className="flex items-center justify-between border-b border-border/70 bg-slate-50/60 px-3.5 py-2.5 text-xs">
                            <strong className="font-semibold tracking-wide text-foreground uppercase">Tọa độ Nhiệm vụ</strong>
                            <span className="font-medium tabular-nums text-muted">{filteredMapPoints.length} mục</span>
                        </div>
                        <ul className="m-0 flex-1 list-none divide-y divide-border/60 overflow-y-auto p-0">
                            {filteredMapPoints.map(pt => {
                                const selected = activeMissionPoint?.code === pt.code;
                                return (
                                    <li key={pt.code}>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedMissionCode(pt.code)}
                                            className={cn(
                                                'flex w-full cursor-pointer items-center justify-between gap-2 border-l-[0.1875rem] px-3.5 py-2.5 text-left text-xs transition-colors',
                                                selected
                                                    ? 'border-l-primary bg-uav-red-light/50 font-semibold text-foreground'
                                                    : 'border-l-transparent bg-card text-foreground hover:bg-slate-50',
                                            )}
                                        >
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5">
                                                    <Navigation size={12} className="shrink-0 text-muted" aria-hidden="true" />
                                                    <span className="font-mono font-semibold text-foreground">{pt.code}</span>
                                                </div>
                                                <span className="mt-0.5 block font-mono text-[0.6875rem] tabular-nums text-muted">
                                                    {pt.latitude.toFixed(4)}, {pt.longitude.toFixed(4)}
                                                </span>
                                            </div>
                                            <Badge variant="outline" size="sm" className="shrink-0 bg-card">
                                                {pt.label}
                                            </Badge>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </aside>
                </div>
            ) : (
                <p className="m-0 p-6 text-[0.8125rem] text-muted">{t('admin.analytics.mapEmpty')}</p>
            )}
        </Card>
    );
}
