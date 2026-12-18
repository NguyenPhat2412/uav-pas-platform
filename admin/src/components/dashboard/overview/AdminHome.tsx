'use client';

import Link from 'next/link';
import {useMemo} from 'react';
import type {ReactNode} from 'react';
import {AlertTriangle, ArrowUpRight, ChevronRight, CircleAlert, ClipboardList, History, Info, Wallet} from 'lucide-react';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {ADMIN_SIDEBAR_ROUTES} from '@/config/sidebar-routes';
import {resolvePortalHref} from '@/utils/auth-entry';
import {ADMIN_RECENT_PAGES_KEY, parseRecentPages} from '@/lib/recent-pages';
import {useBrowserStorage} from '@/hooks/useBrowserStorage';
import {formatDate} from '@/lib/presentation';
import {useAdminPaymentStatistics, useAdminPendingMissions} from '@/hooks/useAdminDashboard';
import {useAlertCenter} from '@/hooks/useAlertCenter';
import {useAlertMessage} from '@/hooks/useAlertMessage';
import {cn} from '@/lib/utils';
import {HomeWeatherWidget} from '@/components/weather/HomeWeatherWidget';

const LIST_SIZE = 5;
const PAYMENT_WINDOW_DAYS = 30;
const isoDay = (date: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
const severityIcon = {
    CRITICAL: {icon: CircleAlert, tone: 'text-primary'},
    WARNING: {icon: AlertTriangle, tone: 'text-primary'},
    INFO: {icon: Info, tone: 'text-primary/75'},
} as const;

/**
 * Compact Red & White Admin Command Header + 3 live action cards
 * so KPIs and the Interactive Mission Map remain immediately visible above the fold.
 */
export function AdminHome() {
    const {can, permissionsReady} = useAuth();
    const {t, formatNumber} = useI18n();
    const alertMessage = useAlertMessage();
    const {from: paymentFrom, to: paymentTo} = useMemo(() => {
        const today = new Date();
        const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (PAYMENT_WINDOW_DAYS - 1));
        return {from: isoDay(start), to: isoDay(today)};
    }, []);
    // The list lives in this browser's storage, which the server cannot see (null until hydrated).
    const recentRaw = useBrowserStorage(ADMIN_RECENT_PAGES_KEY);
    const recent = useMemo(() => parseRecentPages(recentRaw).filter(href => href !== '/admin/dashboard'), [recentRaw]);

    const allowed = useMemo(
        () => ADMIN_SIDEBAR_ROUTES.filter(item => !item.permission || (permissionsReady && can(item.permission))),
        [can, permissionsReady],
    );
    const labelOf = (item: (typeof ADMIN_SIDEBAR_ROUTES)[number]) => {
        const key = `adminNav.${item.key}`;
        const translated = t(key);
        return translated !== key ? translated : (item.defaultLabel || item.key);
    };
    const byHref = new Map(allowed.map(item => [item.href, item]));

    const pending = useAdminPendingMissions();
    const alerts = useAlertCenter();
    const paymentStats = useAdminPaymentStatistics(paymentFrom, paymentTo);
    const payments = paymentStats.data;
    const formatVnd = (amount: number) => `${formatNumber(Math.round(amount))} ₫`;


    const recentItems = recent.map(href => byHref.get(href)).filter(item => item !== undefined).slice(0, LIST_SIZE);
    const urgent = (alerts.data?.critical ?? 0) + (alerts.data?.warning ?? 0);
    const alertItems = (alerts.data?.items ?? []).slice(0, LIST_SIZE);
    const missions = pending.data?.content ?? [];

    return <div className="flex flex-col gap-5">
        <section className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
                <h1 className="m-0 text-lg font-bold tracking-tight text-foreground sm:text-xl">
                    {t('admin.dashboard.home.question')}
                </h1>
                {urgent > 0 && can('DASHBOARD_VIEW') && (
                    <Link
                        href="/admin/alerts"
                        className="inline-flex items-center gap-2 rounded-badge bg-primary px-3 py-1 text-xs font-semibold text-white transition hover:opacity-90"
                    >
                        <span className="h-2 w-2 rounded-full bg-white animate-pulse" aria-hidden="true"/>
                        {t('admin.dashboard.home.attention', {count: urgent})}
                        <ChevronRight size={13} aria-hidden="true"/>
                    </Link>
                )}
            </div>
        </section>

        <HomeWeatherWidget detailsHref="/admin/weather"/>

        {can('USER_MANAGE') && payments && (
            <section
                aria-label={t('adminCommerce.payments.title')}
                className="flex flex-col gap-3 rounded-panel border border-border bg-card p-4"
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-control bg-primary/10 text-primary">
                            <Wallet size={15} aria-hidden="true"/>
                        </span>
                        <h2 className="m-0 text-sm font-semibold text-foreground">
                            {t('adminCommerce.payments.title')}
                        </h2>
                        <span className="rounded-badge bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-semibold text-muted">
                            {t('admin.analytics.days', {count: PAYMENT_WINDOW_DAYS})}
                        </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                        <Link href="/admin/billing/transactions" className="inline-flex items-center gap-1 text-primary hover:underline">
                            {t('adminNav.billingTransactions')}
                            <ArrowUpRight size={13} aria-hidden="true"/>
                        </Link>
                        <Link href="/admin/billing/invoices" className="inline-flex items-center gap-1 text-muted hover:text-foreground hover:underline">
                            {t('adminNav.billingInvoices')}
                            <ArrowUpRight size={13} aria-hidden="true"/>
                        </Link>
                    </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-control border border-border/80 bg-[#fafafa] px-3 py-2.5">
                        <span className="block text-[0.6875rem] font-medium text-muted">
                            {t('adminCommerce.payments.kpi.collected')}
                        </span>
                        <strong className="mt-1 block text-lg font-semibold leading-tight text-foreground tabular-nums">
                            {formatVnd(payments.period.collected)}
                        </strong>
                        <span className="mt-0.5 block text-[0.6875rem] text-muted tabular-nums">
                            {t('adminCommerce.payments.invoices', {count: payments.period.issuedCount})}
                        </span>
                    </div>
                    <div className="rounded-control border border-border/80 bg-[#fafafa] px-3 py-2.5">
                        <span className="block text-[0.6875rem] font-medium text-muted">
                            {t('adminCommerce.payments.kpi.outstanding')}
                        </span>
                        <strong className="mt-1 block text-lg font-semibold leading-tight text-foreground tabular-nums">
                            {formatVnd(payments.outstanding.pendingAmount)}
                        </strong>
                        <span className="mt-0.5 block text-[0.6875rem] text-muted tabular-nums">
                            {t('adminCommerce.payments.invoices', {count: payments.outstanding.pendingCount})}
                        </span>
                    </div>
                    <div className="rounded-control border border-border/80 bg-[#fafafa] px-3 py-2.5">
                        <span className="block text-[0.6875rem] font-medium text-muted">
                            {t('adminCommerce.payments.kpi.payingCustomers')}
                        </span>
                        <strong className="mt-1 block text-lg font-semibold leading-tight text-foreground tabular-nums">
                            {formatNumber(payments.period.payingCustomers)}
                        </strong>
                        <span className="mt-0.5 block text-[0.6875rem] text-muted tabular-nums">
                            {t('adminCommerce.payments.kpi.averageInvoice')}: {formatVnd(payments.period.averageInvoice)}
                        </span>
                    </div>
                </div>
            </section>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {can('MISSION_VIEW_ALL') && <HomeColumn title={t('admin.dashboard.home.pending')} count={pending.data?.totalElements}
                                                    href="/operations/dispatch/missions"
                                                    empty={pending.isPending ? t('admin.dashboard.home.loading') : t('admin.dashboard.home.pendingEmpty')}>
                {missions.slice(0, LIST_SIZE).map(mission => <HomeRow key={mission.id} href={`/operations/missions/${mission.id}`}
                                                                       icon={<ClipboardList size={15} className="text-primary"/>}
                                                                       label={mission.title || mission.code} meta={formatDate(mission.startTime)}/>)}
            </HomeColumn>}
            {can('DASHBOARD_VIEW') && <HomeColumn title={t('admin.dashboard.home.alerts')} count={alerts.data ? urgent : undefined} href="/admin/alerts"
                                                  empty={alerts.isPending ? t('admin.dashboard.home.loading') : t('admin.dashboard.home.alertsEmpty')}>
                {alertItems.map(alert => {
                    const {icon: Icon, tone} = severityIcon[alert.severity];
                    return <HomeRow key={alert.id} href={alert.href || '/admin/alerts'} icon={<Icon size={15} className={tone}/>}
                                    label={alertMessage(alert)}/>;
                })}
            </HomeColumn>}
            <HomeColumn title={t('admin.dashboard.home.recent')} empty={t('admin.dashboard.home.recentEmpty')}>
                {recentItems.map(item => <HomeRow key={item.href} href={item.href} icon={<History size={15} className="text-primary"/>}
                                                  label={<><span className="text-primary/65">{t(`adminNavGroups.${item.group}`)} / </span>{labelOf(item)}</>}/>)}
            </HomeColumn>
        </div>
    </div>;
}

function HomeColumn({title, count, href, empty, children}: {
    title: string; count?: number; href?: string; empty: string; children: ReactNode[];
}) {
    const heading = <>
        <span>{title}</span>
        {count !== undefined && <span className="rounded-badge bg-primary px-2 py-0.5 text-[0.6875rem] font-bold text-white">{count}</span>}
        {href && <ChevronRight size={14} aria-hidden="true"/>}
    </>;
    return <section className="min-w-0 min-h-[16.875rem] rounded-panel border border-border bg-card p-4">
        <h2 className="m-0 mb-2 border-b border-border/70 pb-2 text-xs font-semibold uppercase tracking-wider text-foreground">
            {href ? (
                href.startsWith('/admin') ? (
                    <Link href={href} className="inline-flex items-center gap-2 hover:text-primary">{heading}</Link>
                ) : (
                    <a href={resolvePortalHref(href)} className="inline-flex items-center gap-2 hover:text-primary">{heading}</a>
                )
            ) : <span className="inline-flex items-center gap-2">{heading}</span>}
        </h2>
        {children.length ? <ul className="m-0 list-none divide-y divide-border/60 p-0">{children}</ul>
            : <p className="m-0 py-3 text-xs text-muted">{empty}</p>}
    </section>;
}

function HomeRow({href, icon, label, meta}: { href: string; icon: ReactNode; label: ReactNode; meta?: string }) {
    const rowClass = cn('group flex items-center gap-2.5 py-2 text-[0.8125rem] font-medium text-foreground transition-colors hover:text-primary');
    const content = <>
        <span className="shrink-0" aria-hidden="true">{icon}</span>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {meta && <span className="shrink-0 text-[0.6875rem] text-muted">{meta}</span>}
        <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-slate-300 transition-colors group-hover:text-primary"/>
    </>;
    return <li>
        {href.startsWith('/admin') ? (
            <Link href={href} className={rowClass}>{content}</Link>
        ) : (
            <a href={resolvePortalHref(href)} className={rowClass}>{content}</a>
        )}
    </li>;
}
