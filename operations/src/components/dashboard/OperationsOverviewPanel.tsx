'use client';

import Link from 'next/link';
import {
    ArrowUpRight,
    CheckCircle2,
    ClipboardList,
    Clock,
    Crosshair,
    PlaneTakeoff,
} from 'lucide-react';
import {AppShell} from '@/components/layout/AppShell';
import {UavLoader} from '@/components/ui';
import {useAuth} from '@/providers/AuthContext';
import {useOperationsOverview} from '@/hooks/useOperationsOverview';
import {
    useMyProviderFleet,
    useProviderOrders,
} from '@/hooks/useMarketplace';
import {
    classifySellerOrderTab,
    normalizeUavStatusCardKey,
} from '@/forms/marketplace-forms';
import {useCollection} from '@/hooks/useCollection';
import {useFleetTelemetry} from '@/hooks/useTelemetry';
import {useI18n} from '@/providers/I18nContext';

export default function HomePage() {
    const {user, isAuthenticated, isLoading, can} = useAuth();
    const {t, formatNumber} = useI18n();
    const {summary, missions, error} = useOperationsOverview();

    const providerFleetQuery = useMyProviderFleet(isAuthenticated);
    const providerOrdersQuery = useProviderOrders(isAuthenticated);
    const uavsQuery = useCollection('uavs', can('UAV_VIEW'));
    const fleetTelemetry = useFleetTelemetry();

    if (isLoading || !isAuthenticated || !user) {
        return <UavLoader fullScreen label={t('opsMissions.overview.authenticating')}/>;
    }

    const providerOrders = providerOrdersQuery.data ?? [];
    const providerUavs = providerFleetQuery.data?.uavs ?? [];
    const internalUavs = uavsQuery.data ?? [];

    const todayIso = new Date().toISOString().slice(0, 10);
    const todayOrdersCount = providerOrders.length
        ? providerOrders.filter(o => (o.requestedDate ?? '').startsWith(todayIso)).length || providerOrders.length
        : (missions?.totalMissions ?? 0);

    const readyUavsCount = providerUavs.length
        ? providerUavs.filter(u => normalizeUavStatusCardKey(u.status) === 'READY').length
        : (summary?.availableUavs ?? internalUavs.filter(u => u.status === 'AVAILABLE').length);

    const inFlightOrdersCount = providerOrders.length
        ? providerOrders.filter(o => classifySellerOrderTab(o) === 'IN_FLIGHT').length
        : (missions?.inProgressMissions ?? internalUavs.filter(u => u.status === 'IN_USE').length);

    const pendingAcceptCount = providerOrders.length
        ? providerOrders.filter(o => classifySellerOrderTab(o) === 'PENDING_ACCEPT').length
        : (missions?.pendingMissions ?? 0);

    const fixes = fleetTelemetry.data ?? [];
    const activeFix = fixes.find(f => !f.stale) ?? fixes[0] ?? null;

    const topStats = [
        {
            label: t('opsMarketplace.home.todayOrders'),
            value: formatNumber(todayOrdersCount),
            icon: ClipboardList,
            href: '/operations/provider/orders',
            highlight: false,
        },
        {
            label: t('opsMarketplace.home.readyUavs'),
            value: formatNumber(readyUavsCount),
            icon: CheckCircle2,
            href: '/operations/provider/fleet',
            highlight: false,
        },
        {
            label: t('opsMarketplace.home.inFlightOrders'),
            value: formatNumber(inFlightOrdersCount),
            icon: PlaneTakeoff,
            href: '/operations/provider/orders',
            highlight: true,
        },
        {
            label: t('opsMarketplace.home.pendingAccept'),
            value: formatNumber(pendingAcceptCount),
            icon: Clock,
            href: '/operations/provider/orders',
            highlight: pendingAcceptCount > 0,
        },
    ];

    return (
        <AppShell activeResource="overview">
            <div className="flex w-full flex-col gap-[1rem]">
                {error && (
                    <div className="rounded-panel border border-amber-200 bg-amber-50 px-[0.875rem] py-[0.625rem] text-[0.75rem] font-medium text-warning">
                        {t('opsMissions.overview.partialError')}
                    </div>
                )}

                {/* 4 Ô số liệu chính theo chuẩn KpiCard đồng nhất toàn cổng */}
                <section
                    className="grid grid-cols-2 gap-[0.75rem] lg:grid-cols-4"
                    aria-label={t('opsMissions.overview.summary.label')}
                >
                    {topStats.map(stat => {
                        const Icon = stat.icon;
                        return (
                            <Link
                                key={stat.label}
                                href={stat.href}
                                className="group flex flex-col justify-between rounded-panel border border-border bg-card p-[1rem] transition-colors hover:border-foreground/30"
                            >
                                <div className="flex items-center justify-between gap-[0.5rem]">
                                    <span
                                        className={`inline-flex h-[2.125rem] w-[2.125rem] items-center justify-center rounded-control border ${
                                            stat.highlight
                                                ? 'border-primary/20 bg-primary/10 text-primary'
                                                : 'border-border bg-slate-100 text-slate-700'
                                        }`}
                                    >
                                        <Icon size={16} aria-hidden="true"/>
                                    </span>
                                    <ArrowUpRight
                                        size={15}
                                        className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                                        aria-hidden="true"
                                    />
                                </div>
                                <div className="mt-[0.75rem]">
                                    <strong className="block text-[1.375rem] font-semibold leading-tight tracking-tight text-foreground tabular-nums">
                                        {stat.value}
                                    </strong>
                                    <span className="mt-[0.125rem] block line-clamp-2 break-words text-[0.75rem] font-medium leading-snug text-muted">
                                        {stat.label}
                                    </span>
                                </div>
                            </Link>
                        );
                    })}
                </section>

                {/* Khối tóm tắt trạng thái bay gọn nhẹ + liên kết sang trang chi tiết */}
                <section className="flex flex-wrap items-center justify-between gap-[0.75rem] rounded-panel border border-border bg-card px-[1rem] py-[0.875rem]">
                    <div className="flex items-center gap-[0.75rem]">
                        <span className="inline-flex h-[2.125rem] w-[2.125rem] items-center justify-center rounded-control border border-border bg-slate-100 text-slate-700">
                            <Crosshair size={16} aria-hidden="true"/>
                        </span>
                        <div>
                            <h3 className="m-0 text-[0.875rem] font-semibold text-foreground">
                                {t('opsMarketplace.home.liveFlights')}:{' '}
                                <span className="tabular-nums text-foreground">
                                    {formatNumber(fixes.filter(f => !f.stale).length)}
                                </span>
                            </h3>
                            <p className="m-0 mt-[0.125rem] text-[0.75rem] text-muted">
                                {activeFix
                                    ? `${t('opsMarketplace.home.batteryLabel')}: ${activeFix.batteryPct ?? '—'}% · ${
                                          activeFix.stale
                                              ? t('opsMarketplace.home.signalChecking')
                                              : t('opsMarketplace.home.signalStable')
                                      }`
                                    : t('opsMarketplace.home.noActiveFlight')}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-[0.5rem]">
                        <Link
                            href="/operations/uavs"
                            className="inline-flex min-h-[2rem] items-center gap-[0.375rem] rounded-control border border-border-input bg-card px-[0.75rem] text-[0.75rem] font-semibold whitespace-nowrap text-foreground hover:bg-slate-50"
                        >
                            {t('opsMissions.overview.hud.openFleet')}
                        </Link>
                    </div>
                </section>
            </div>
        </AppShell>
    );
}
