'use client';

import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {
    CloudSun,
    FolderKanban,
    PackageSearch,
    Plane,
    PlaneTakeoff,
    Search,
    Wallet,
} from 'lucide-react';
import {PageGuard} from '@/components/customer/CustomerLayout';
import {MarketplaceListingCard} from '@/components/marketplace/catalog/MarketplaceListingCard';
import {CustomerShopHeroBanner} from '@/components/marketplace/shop/CustomerShopHeroBanner';
import {OrderStatusBar} from '@/components/mission/customer/OrderStatusBar';
import {Alert, Button} from '@/components/ui';
import {summarizeOrdersFromMissions} from '@/forms/project-form';
import {usePublicListings} from '@/hooks/useMarketplace';
import {useBilling} from '@/hooks/useCustomerBilling';
import {useMissions} from '@/hooks/useCustomerMissions';
import {useCustomerProjects, useOrderSummary} from '@/hooks/useCustomerProjects';
import {useForecastTimeline} from '@/hooks/useWeather';
import {useMapConfig} from '@/lib/map-config';
import {useI18n} from '@/providers/I18nContext';
import {weatherTimelineForDay} from '@/utils/flight-window';

export default function CustomerShopeeHome() {
    return (
        <PageGuard>
            <CustomerShopeeHomeBody/>
        </PageGuard>
    );
}

function CustomerShopeeHomeBody() {
    const {t, formatCurrency} = useI18n();
    const router = useRouter();
    const {config} = useMapConfig();
    const [searchText, setSearchText] = useState('');
    const [baseDate] = useState(() => new Date());

    const times = weatherTimelineForDay(0, baseDate).slice(0, 1);
    const point = {
        lat: Math.round(config.defaultCenter[0] * 1e4) / 1e4,
        lng: Math.round(config.defaultCenter[1] * 1e4) / 1e4,
    };
    const weatherSlot = useForecastTimeline(point, times)[0];
    const weatherData = weatherSlot?.data;

    const orderSummaryQuery = useOrderSummary();
    const missionsQuery = useMissions('', 0);
    const projectsQuery = useCustomerProjects(0, '', 20);
    const billing = useBilling(0);
    const featuredQuery = usePublicListings({sortBy: 'featured', page: 0, size: 4});

    const fallbackSummary = summarizeOrdersFromMissions(missionsQuery.data?.content ?? []);
    const inFlightCount = orderSummaryQuery.isSuccess
        ? orderSummaryQuery.data.inFlight
        : fallbackSummary.inFlight;
    const projectCount = projectsQuery.isSuccess ? projectsQuery.data.totalElements : null;
    const paidInvoices = (billing.invoices.data?.content ?? []).filter(inv => inv.status === 'PAID');
    const paidTotal = paidInvoices.reduce((sum, inv) => sum + Number(inv.amount ?? 0), 0);
    const latestPaid = paidInvoices[0] ?? null;
    const featured = featuredQuery.data?.content ?? [];

    const flyable = weatherData?.clearance === 'GO';
    const weatherTemp =
        weatherData?.temperatureC != null ? `${Math.round(weatherData.temperatureC)}°` : '';
    const weatherStatus = weatherData
        ? flyable
            ? t('marketplaceShop.homeFlyable')
            : t('marketplaceShop.homeCaution')
        : '—';

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        const q = searchText.trim();
        router.push(q ? `/customer/services?q=${encodeURIComponent(q)}` : '/customer/services');
    };

    return (
        <div className="flex flex-1 flex-col gap-4">
            {/* Clean Borderless Search Toolbar */}
            <form
                onSubmit={handleSearch}
                className="flex flex-wrap items-center justify-between gap-2.5"
            >
                <label className="relative min-w-[12.5rem] max-w-md flex-1">
                    <span className="sr-only">{t('common.search')}</span>
                    <Search size={15} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"/>
                    <input
                        type="search"
                        value={searchText}
                        onChange={e => setSearchText(e.target.value)}
                        placeholder={t('marketplaceShop.searchPlaceholder')}
                        className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] pr-3 pl-9 text-[0.8125rem] text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                    />
                </label>
                <Link
                    href="/customer/services"
                    className="inline-flex h-9 shrink-0 items-center justify-center rounded-control bg-primary px-3.5 text-xs font-semibold whitespace-nowrap text-primary-foreground shadow-[0_1px_2px_rgba(171,37,35,0.2)] transition-colors hover:bg-primary-hover"
                >
                    {t('marketplaceShop.subscribeForProject')}
                </Link>
            </form>

            {/* 4 Compact Live Icon Widgets: Weather · Active Flights · Projects · Total Paid */}
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Link
                    href="/customer/weather"
                    className="flex min-w-0 flex-col justify-between gap-1.5 rounded-panel border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300 sm:p-4"
                >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-slate-100 text-slate-700">
                        {flyable ? <PlaneTakeoff size={15} aria-hidden="true"/> : <CloudSun size={15} aria-hidden="true"/>}
                    </span>
                    {weatherSlot?.isPending ? (
                        <span className="mt-1 h-5 w-16 animate-pulse rounded bg-slate-100"/>
                    ) : (
                        <span className="mt-1 flex flex-wrap items-baseline gap-x-1 gap-y-0.5 tabular-nums">
                            {weatherTemp && (
                                <strong className="text-lg leading-none font-semibold text-foreground sm:text-xl">
                                    {weatherTemp}
                                </strong>
                            )}
                            <span className="text-xs leading-tight font-medium text-foreground sm:text-sm">
                                {weatherStatus}
                            </span>
                        </span>
                    )}
                    <span className="line-clamp-2 text-[0.6875rem] leading-tight font-medium text-muted sm:text-xs">
                        {t('marketplaceShop.homeWeather')}
                    </span>
                </Link>

                <Link
                    href="/customer/missions?group=IN_FLIGHT"
                    className="flex min-w-0 flex-col justify-between gap-1.5 rounded-panel border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300 sm:p-4"
                >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-primary/10 text-primary">
                        <Plane size={15} aria-hidden="true"/>
                    </span>
                    {missionsQuery.isLoading && orderSummaryQuery.isLoading ? (
                        <span className="mt-1 h-5 w-10 animate-pulse rounded bg-slate-100"/>
                    ) : (
                        <strong className="mt-1 block text-lg leading-none font-semibold text-foreground tabular-nums sm:text-xl">
                            {inFlightCount}
                        </strong>
                    )}
                    <span className="line-clamp-2 text-[0.6875rem] leading-tight font-medium text-muted sm:text-xs">
                        {t('marketplaceShop.homeActiveFlights')}
                    </span>
                </Link>

                <Link
                    href="/customer/projects"
                    className="flex min-w-0 flex-col justify-between gap-1.5 rounded-panel border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300 sm:p-4"
                >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-slate-100 text-slate-700">
                        <FolderKanban size={15} aria-hidden="true"/>
                    </span>
                    {projectsQuery.isLoading ? (
                        <span className="mt-1 h-5 w-10 animate-pulse rounded bg-slate-100"/>
                    ) : (
                        <strong className="mt-1 block text-lg leading-none font-semibold text-foreground tabular-nums sm:text-xl">
                            {projectCount != null ? projectCount : '—'}
                        </strong>
                    )}
                    <span className="line-clamp-2 text-[0.6875rem] leading-tight font-medium text-muted sm:text-xs">
                        {t('marketplaceShop.homeProjects')}
                    </span>
                </Link>

                <Link
                    href="/customer/billing"
                    className="flex min-w-0 flex-col justify-between gap-1.5 rounded-panel border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300 sm:p-4"
                >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-primary/10 text-primary">
                        <Wallet size={15} aria-hidden="true"/>
                    </span>
                    {billing.invoices.isLoading ? (
                        <span className="mt-1 h-5 w-20 animate-pulse rounded bg-slate-100"/>
                    ) : (
                        <strong className="mt-1 block text-lg leading-none font-semibold text-foreground tabular-nums sm:text-xl">
                            {formatCurrency(paidTotal)}
                        </strong>
                    )}
                    <span className="line-clamp-2 text-[0.6875rem] leading-tight font-medium text-muted sm:text-xs">
                        {latestPaid
                            ? `${t('marketplaceShop.homePaidTotal')} · ${latestPaid.code} (${formatCurrency(latestPaid.amount)})`
                            : `${t('marketplaceShop.homePaidTotal')} · ${t('marketplaceShop.homePaidCount', {count: paidInvoices.length})}`}
                    </span>
                </Link>
            </section>

            {/* Shopee 5-Icon Order Status Strip */}
            <OrderStatusBar linkMode/>

            {/* Hero Carousel + Project Subscription Card */}
            <CustomerShopHeroBanner/>

            {/* Featured Services Grid (4 States) */}
            <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 px-0.5">
                    <h2 className="m-0 whitespace-nowrap text-base font-semibold text-foreground">
                        {t('marketplaceShop.homeFeaturedTitle')}
                    </h2>
                    <Link
                        href="/customer/services"
                        className="text-xs font-semibold whitespace-nowrap text-primary hover:underline"
                    >
                        {t('dashboard.viewAll')}
                    </Link>
                </div>

                {featuredQuery.isLoading ? (
                    <div role="status" aria-busy="true" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {[0, 1, 2, 3].map(idx => (
                            <div key={idx} className="overflow-hidden rounded-panel border border-slate-200 bg-card">
                                <div className="aspect-[4/3] w-full animate-pulse bg-slate-100"/>
                                <div className="space-y-2 p-3.5">
                                    <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100"/>
                                    <div className="h-5 w-1/2 animate-pulse rounded bg-slate-100"/>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : featuredQuery.isError ? (
                    <Alert variant="error" role="alert" className="flex flex-wrap items-center justify-between gap-3">
                        <span>{t('errorPage.detail')}</span>
                        <Button type="button" variant="outline" size="sm" onClick={() => void featuredQuery.refetch()}>
                            {t('common.retry')}
                        </Button>
                    </Alert>
                ) : featured.length === 0 ? (
                    <div role="status" className="flex flex-col items-center justify-center gap-2 rounded-panel border border-slate-200 bg-card p-8 text-center">
                        <PackageSearch size={24} className="text-primary" aria-hidden="true"/>
                        <p className="m-0 text-xs text-slate-500">{t('publicSite.catalog.emptyDefault')}</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {featured.map(item => (
                            <MarketplaceListingCard key={item.id} item={item} mode="portal"/>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
