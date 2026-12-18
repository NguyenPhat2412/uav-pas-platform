'use client';

import {useMemo, useState} from 'react';
import {BarChart3, Grid2x2, TrendingUp} from 'lucide-react';
import {
    Badge,
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from '@/components/ui';
import {QueryState} from '@/components/data/WorkspaceState';
import {
    Delta,
    Legend,
    seriesColors,
    TrendChart,
    type TrendViewMode,
} from '@/components/dashboard/analytics/AdminCharts';
import {AdminAnalyticsMapSection} from '@/components/dashboard/analytics/AdminAnalyticsMapSection';
import {AdminAnalyticsBreakdowns} from '@/components/dashboard/analytics/AdminAnalyticsBreakdowns';
import {AdminPaymentStatistics} from '@/components/dashboard/analytics/AdminPaymentStatistics';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {useAdminAnalytics} from '@/hooks/useAdminDashboard';
import type {AdminAnalytics as Analytics} from '@/types/admin';

const ranges = [7, 30, 90] as const;

export function AdminAnalytics() {
    const {can} = useAuth();
    const {t, locale} = useI18n();
    const [days, setDays] = useState<number>(30);
    const query = useAdminAnalytics(days);
    const numberLocale = locale === 'vi' ? 'vi-VN' : locale === 'ja' ? 'ja-JP' : 'en-US';
    const money = useMemo(
        () => new Intl.NumberFormat(numberLocale, {notation: 'compact', maximumFractionDigits: 1}),
        [numberLocale],
    );
    if (!can('DASHBOARD_VIEW')) return null;

    return (
        <section className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <h2 className="m-0 mr-1 text-base font-bold tracking-tight text-foreground">
                        Bản đồ &amp; Thống kê Điều hành
                    </h2>
                    <a
                        href="#admin-mission-map"
                        className="rounded-control bg-slate-900/[0.04] px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-slate-900/[0.08]"
                    >
                        Bản đồ Nhiệm vụ ({query.data?.missionLocations.length ?? 0})
                    </a>
                    <a
                        href="#admin-daily-trend"
                        className="rounded-control bg-slate-900/[0.04] px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-slate-900/[0.08]"
                    >
                        Biểu đồ Xu hướng
                    </a>
                    <a
                        href="#admin-revenue-quota"
                        className="rounded-control bg-slate-900/[0.04] px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-slate-900/[0.08]"
                    >
                        Doanh thu &amp; Quota ({query.data?.quotaWarnings.length ?? 0})
                    </a>
                    {can('USER_MANAGE') && (
                        <a
                            href="#admin-payments"
                            className="rounded-control bg-slate-900/[0.04] px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-slate-900/[0.08]"
                        >
                            {t('adminCommerce.payments.anchor')}
                        </a>
                    )}
                </div>
                <div
                    className="inline-flex items-center gap-0.5 rounded-control bg-slate-900/[0.05] p-0.5"
                    role="group"
                    aria-label={t('admin.analytics.range')}
                >
                    {ranges.map(range => (
                        <button
                            key={range}
                            type="button"
                            aria-pressed={days === range}
                            onClick={() => setDays(range)}
                            className={`h-7 cursor-pointer rounded-[0.375rem] px-3 text-xs font-semibold transition-colors ${
                                days === range
                                    ? 'bg-card text-foreground shadow-2xs'
                                    : 'text-muted hover:text-foreground'
                            }`}
                        >
                            {t('admin.analytics.days', {count: range})}
                        </button>
                    ))}
                </div>
            </div>
            <QueryState query={query}>
                {query.data && <AnalyticsBody data={query.data} money={money} />}
            </QueryState>
            <AdminPaymentStatistics days={days} money={money} />
        </section>
    );
}

function AnalyticsBody({data, money}: {data: Analytics; money: Intl.NumberFormat}) {
    const {t, formatNumber} = useI18n();
    const {can} = useAuth();
    const [dailyMode, setDailyMode] = useState<TrendViewMode>('bars');
    const vs = t('admin.analytics.vsPrevious');
    const shortDate = (iso: string) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;
    const missionsVisible = can('MISSION_VIEW_ALL');
    const billingVisible = can('USER_MANAGE');
    const webhooksVisible = can('USER_MANAGE');

    const totalDailyCompleted = data.daily.reduce((sum, d) => sum + d.completed, 0);
    const totalDailyFailed = data.daily.reduce((sum, d) => sum + d.failed, 0);
    const totalDailyMissions = totalDailyCompleted + totalDailyFailed;
    const activeDaysCount = data.daily.filter(d => d.completed + d.failed > 0).length;
    const avgDaily =
        data.daily.length > 0 ? Math.round((totalDailyMissions / data.daily.length) * 10) / 10 : 0;
    const peakEntry = data.daily.reduce<{date: string; total: number} | null>((best, d) => {
        const total = d.completed + d.failed;
        if (total <= 0) return best;
        return !best || total > best.total ? {date: shortDate(d.date), total} : best;
    }, null);

    const kpis = [
        {
            key: 'completed',
            value: String(data.current.completedMissions),
            delta: <Delta current={data.current.completedMissions} previous={data.previous.completedMissions} label={vs} />,
            show: missionsVisible,
        },
        {
            key: 'successRate',
            value: `${data.current.successRate}%`,
            delta: <Delta current={data.current.successRate} previous={data.previous.successRate} suffix={t('admin.analytics.points')} label={vs} />,
            show: missionsVisible,
        },
        {
            key: 'flightHours',
            value: t('admin.analytics.hours', {value: data.current.flightHours}),
            delta: <Delta current={data.current.flightHours} previous={data.previous.flightHours} label={vs} />,
            show: missionsVisible,
        },
        {
            key: 'revenue',
            value: `${money.format(data.current.revenue)} đ`,
            delta: <Delta current={data.current.revenue} previous={data.previous.revenue} formatDiff={v => `${money.format(v)} đ`} label={vs} />,
            show: billingVisible,
        },
        {
            key: 'newUsers',
            value: String(data.current.newUsers),
            delta: <Delta current={data.current.newUsers} previous={data.previous.newUsers} label={vs} />,
            show: can('USER_VIEW'),
        },
    ].filter(k => k.show);

    return (
        <>
            {kpis.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {kpis.map(kpi => (
                        <article
                            key={kpi.key}
                            className="flex flex-col justify-between gap-2 rounded-panel border border-border bg-card p-4"
                        >
                            <div>
                                <span className="block text-xs font-medium text-muted">
                                    {t(`admin.analytics.kpi.${kpi.key}`)}
                                </span>
                                <strong className="mt-1 block text-[1.375rem] font-semibold leading-tight tracking-tight text-foreground tabular-nums">
                                    {kpi.value}
                                </strong>
                            </div>
                            <div className="text-xs">{kpi.delta}</div>
                        </article>
                    ))}
                </div>
            )}

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:[&>*:last-child:nth-child(odd)]:col-span-full">
                {missionsVisible && <AdminAnalyticsMapSection locations={data.missionLocations} />}

                {missionsVisible && (
                    <Card id="admin-daily-trend" className="col-span-full min-w-0 rounded-panel border border-border bg-card">
                        <CardHeader className="flex-row flex-wrap items-center justify-between gap-4 border-b border-border px-5 py-3.5">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <CardTitle className="text-[0.9375rem] font-semibold tracking-tight text-foreground">
                                    {t('admin.analytics.dailyTitle')}
                                </CardTitle>
                                <Badge variant="default" size="sm" className="tabular-nums">
                                    {shortDate(data.from)} – {shortDate(data.to)}
                                </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                                <Legend
                                    items={[
                                        {label: t('admin.analytics.completed'), color: seriesColors.blue},
                                        {label: t('admin.analytics.failed'), color: seriesColors.red, dashed: dailyMode === 'area'},
                                    ]}
                                />
                                <div
                                    className="inline-flex items-center gap-0.5 rounded-control bg-slate-900/[0.05] p-0.5"
                                    role="group"
                                    aria-label={t('admin.analytics.viewMode')}
                                >
                                    {(
                                        [
                                            {id: 'bars', label: t('admin.analytics.viewBars'), Icon: BarChart3},
                                            {id: 'area', label: t('admin.analytics.viewArea'), Icon: TrendingUp},
                                            {id: 'matrix', label: t('admin.analytics.viewMatrix'), Icon: Grid2x2},
                                        ] as const
                                    ).map(({id, label, Icon}) => (
                                        <Button
                                            key={id}
                                            type="button"
                                            size="sm"
                                            variant={dailyMode === id ? 'primary' : 'ghost'}
                                            aria-pressed={dailyMode === id}
                                            onClick={() => setDailyMode(id)}
                                            leftIcon={<Icon size={13} aria-hidden="true" />}
                                            className="h-7 px-2.5 py-1 text-[0.7188rem]"
                                        >
                                            {label}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                        </CardHeader>

                        <div className="grid grid-cols-2 divide-x divide-y divide-border/70 border-b border-border/70 bg-slate-50/50 sm:grid-cols-4 sm:divide-y-0">
                            <div className="flex items-center justify-between gap-2 px-5 py-2.5">
                                <span className="text-xs font-medium text-muted">{t('admin.analytics.completed')}</span>
                                <strong className="text-sm font-semibold tabular-nums text-foreground">{formatNumber(totalDailyCompleted)}</strong>
                            </div>
                            <div className="flex items-center justify-between gap-2 px-5 py-2.5">
                                <span className="text-xs font-medium text-muted">{t('admin.analytics.failed')}</span>
                                <strong className="text-sm font-semibold tabular-nums text-primary">
                                    {formatNumber(totalDailyFailed)}
                                </strong>
                            </div>
                            <div className="flex items-center justify-between gap-2 px-5 py-2.5">
                                <span className="text-xs font-medium text-muted">{t('admin.analytics.dailyAvg')}</span>
                                <strong className="text-sm font-semibold tabular-nums text-foreground">
                                    {formatNumber(avgDaily)}{' '}
                                    <small className="font-normal text-muted">
                                        ({activeDaysCount}/{data.daily.length}d)
                                    </small>
                                </strong>
                            </div>
                            <div className="flex items-center justify-between gap-2 px-5 py-2.5">
                                <span className="text-xs font-medium text-muted">{t('admin.analytics.peakDay')}</span>
                                <strong className="text-sm font-semibold tabular-nums text-foreground">
                                    {peakEntry ? `${formatNumber(peakEntry.total)} (${peakEntry.date})` : '—'}
                                </strong>
                            </div>
                        </div>

                        <CardContent className="p-5">
                            <TrendChart
                                mode={dailyMode}
                                labels={data.daily.map(d => shortDate(d.date))}
                                ariaLabel={t('admin.analytics.dailyAria', {
                                    from: shortDate(data.from),
                                    to: shortDate(data.to),
                                })}
                                series={[
                                    {key: 'completed', label: t('admin.analytics.completed'), color: seriesColors.blue, values: data.daily.map(d => d.completed)},
                                    {key: 'failed', label: t('admin.analytics.failed'), color: seriesColors.red, dashed: true, values: data.daily.map(d => d.failed)},
                                ]}
                            />
                        </CardContent>
                    </Card>
                )}

                <AdminAnalyticsBreakdowns
                    data={data}
                    money={money}
                    missionsVisible={missionsVisible}
                    billingVisible={billingVisible}
                    webhooksVisible={webhooksVisible}
                />
            </div>
        </>
    );
}
