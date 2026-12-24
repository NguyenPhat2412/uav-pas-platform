'use client';

import Link from 'next/link';
import {
    ArrowUpRight,
    CheckCircle2,
    ClipboardList,
    Clock,
    Crosshair,
    PlaneTakeoff,
    Wallet,
} from 'lucide-react';
import {AppShell} from '@/components/layout/AppShell';
import {UavLoader} from '@/components/ui';
import {useAuth} from '@/providers/AuthContext';
import {useOperationsOverview} from '@/hooks/useOperationsOverview';
import {
    useMyProviderFleet,
    useMyProviderProfile,
    useMyProviderWallet,
    useProviderOrders,
} from '@/hooks/useMarketplace';
import {
    classifySellerOrderTab,
    formatVndCompact,
    normalizeUavStatusCardKey,
    sanitizeEntityName,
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
    // Fleet pilots can read the fleet's profile, but only its owner may read the wallet (403 otherwise).
    const providerProfile = useMyProviderProfile(isAuthenticated).data;
    const providerWalletQuery = useMyProviderWallet(user != null && providerProfile?.userId === user.id);
    const uavsQuery = useCollection('uavs', can('UAV_VIEW'));
    const fleetTelemetry = useFleetTelemetry();

    if (isLoading || !isAuthenticated || !user) {
        return <UavLoader fullScreen label={t('opsMissions.overview.authenticating')}/>;
    }

    const providerOrders = providerOrdersQuery.data ?? [];
    const providerUavs = providerFleetQuery.data?.uavs ?? [];
    const providerWallet = providerWalletQuery.data;
    const internalUavs = uavsQuery.data ?? [];

    // Local calendar day (Vietnam is UTC+7), and zero when nothing is booked for today.
    const todayIso = new Date().toLocaleDateString('en-CA');
    const todayOrdersCount = providerOrders.length
        ? providerOrders.filter(o => (o.requestedDate ?? '').startsWith(todayIso)).length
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
    // A stale fix is not a live flight: show no battery reading when nothing is connected.
    const activeFix = fixes.find(f => !f.stale) ?? null;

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
                                        className={`inline-flex h-[2.125rem] w-[2.125rem] items-center justify-center rounded-control ${
                                            stat.highlight
                                                ? 'bg-primary/10 text-primary'
                                                : 'bg-slate-900/[0.04] text-slate-700'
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

                {/* Ví đối soát & Doanh thu đối tác (hiển thị khi tài khoản có ví đối tác) */}
                {providerWallet && (
                    <section
                        aria-label={t('opsMarketplace.wallet.title')}
                        className="flex flex-col gap-[0.875rem] rounded-panel border border-border bg-card p-[1rem]"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-[0.75rem]">
                            <div className="flex items-center gap-[0.75rem]">
                                <span className="inline-flex h-[2.125rem] w-[2.125rem] items-center justify-center rounded-control bg-primary/10 text-primary">
                                    <Wallet size={16} aria-hidden="true"/>
                                </span>
                                <div>
                                    <h3 className="m-0 text-[0.875rem] font-semibold text-foreground">
                                        {t('opsMarketplace.wallet.title')}
                                    </h3>
                                    {providerWallet.bankName && providerWallet.bankAccountNumber && (
                                        <p className="m-0 mt-[0.125rem] text-[0.75rem] text-muted tabular-nums">
                                            {providerWallet.bankName} · {providerWallet.bankAccountNumber}
                                            {providerWallet.bankAccountHolder
                                                ? ` · ${sanitizeEntityName(providerWallet.bankAccountHolder)}`
                                                : ''}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <Link
                                href="/operations/provider/wallet"
                                className="inline-flex min-h-[2rem] items-center gap-[0.375rem] rounded-control border border-border-input bg-card px-[0.75rem] text-[0.75rem] font-semibold whitespace-nowrap text-foreground transition-colors hover:bg-[#fafafa]"
                            >
                                {t('opsMarketplace.home.viewDetails')}
                                <ArrowUpRight size={14} aria-hidden="true"/>
                            </Link>
                        </div>
                        <div className="grid grid-cols-2 gap-[0.75rem] lg:grid-cols-4">
                            {[
                                {
                                    label: t('opsMarketplace.wallet.cards.available'),
                                    amount: providerWallet.availableBalanceVnd,
                                },
                                {
                                    label: t('opsMarketplace.wallet.cards.escrowHeld'),
                                    amount: providerWallet.escrowHeldVnd,
                                },
                                {
                                    label: t('opsMarketplace.wallet.cards.pendingPayout'),
                                    amount: providerWallet.pendingPayoutVnd,
                                },
                                {
                                    label: t('opsMarketplace.wallet.cards.totalEarned'),
                                    amount: providerWallet.totalEarnedVnd,
                                },
                            ].map(item => (
                                <div
                                    key={item.label}
                                    className="rounded-control border border-border/80 bg-[#fafafa] px-[0.75rem] py-[0.625rem]"
                                >
                                    <span className="block text-[0.6875rem] font-medium text-muted">
                                        {item.label}
                                    </span>
                                    <strong className="mt-[0.25rem] block text-[1rem] font-semibold text-foreground tabular-nums">
                                        {formatVndCompact(item.amount)}
                                    </strong>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* Khối tóm tắt trạng thái bay gọn nhẹ + liên kết sang trang chi tiết */}
                <section className="flex flex-wrap items-center justify-between gap-[0.75rem] rounded-panel border border-border bg-card px-[1rem] py-[0.875rem]">
                    <div className="flex items-center gap-[0.75rem]">
                        <span className="inline-flex h-[2.125rem] w-[2.125rem] items-center justify-center rounded-control bg-slate-900/[0.04] text-slate-700">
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
                                    ? `${t('opsMarketplace.home.batteryLabel')}: ${activeFix.batteryPct ?? '—'}% · ${t('opsMarketplace.home.signalStable')}`
                                    : t('opsMarketplace.home.noActiveFlight')}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-[0.5rem]">
                        <Link
                            href="/operations/uavs"
                            className="inline-flex min-h-[2rem] items-center gap-[0.375rem] rounded-control border border-border-input bg-card px-[0.75rem] text-[0.75rem] font-semibold whitespace-nowrap text-foreground transition-colors hover:bg-[#fafafa]"
                        >
                            {t('opsMissions.overview.hud.openFleet')}
                        </Link>
                    </div>
                </section>
            </div>
        </AppShell>
    );
}
