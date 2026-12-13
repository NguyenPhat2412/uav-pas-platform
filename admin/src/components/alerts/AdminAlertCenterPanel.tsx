'use client';

import Link from 'next/link';
import {useMemo, useState} from 'react';
import {AlertTriangle, ChevronRight, CircleAlert, Info} from 'lucide-react';
import {AdminPage} from '@/components/layout/AdminPage';
import {QueryState} from '@/components/data/WorkspaceState';
import {FilterSelect} from '@/components/shared/FilterSelect';
import {useI18n} from '@/providers/I18nContext';
import {resolvePortalHref} from '@/utils/auth-entry';
import {cn} from '@/lib/utils';
import {SEVERITIES, SOURCES, type AlertSeverity, type AlertSource} from '@/types/alerts.types';
import {useAlertCenter} from '@/hooks/useAlertCenter';
import {useAlertMessage} from '@/hooks/useAlertMessage';

export const severityStyle: Record<AlertSeverity, { stripe: string; icon: typeof Info; text: string; chip: string }> = {
    CRITICAL: {stripe: 'border-l-red-600', icon: CircleAlert, text: 'text-red-700', chip: 'border-red-200 bg-red-50 text-red-700'},
    WARNING: {stripe: 'border-l-amber-500', icon: AlertTriangle, text: 'text-amber-700', chip: 'border-amber-200 bg-amber-50 text-amber-700'},
    INFO: {stripe: 'border-l-blue-600', icon: Info, text: 'text-blue-700', chip: 'border-blue-200 bg-blue-50 text-blue-700'},
};

function AlertCenterContent() {
    const {t, formatDate} = useI18n();
    const message = useAlertMessage();
    const query = useAlertCenter();
    const [severity, setSeverity] = useState<AlertSeverity | 'ALL'>('ALL');
    const [source, setSource] = useState<AlertSource | 'ALL'>('ALL');
    const items = useMemo(() => (query.data?.items ?? [])
        .filter(a => severity === 'ALL' || a.severity === severity)
        .filter(a => source === 'ALL' || a.source === source), [query.data, severity, source]);

    return <div className="space-y-5 pb-12">
        <div className="grid gap-3 sm:grid-cols-3">
            {SEVERITIES.map(level => {
                const style = severityStyle[level];
                const Icon = style.icon;
                const count = query.data ? query.data[level.toLowerCase() as 'critical' | 'warning' | 'info'] : null;
                return <div key={level} className={cn('flex items-center gap-3 rounded-panel border border-l-4 border-border bg-card px-4 py-3', style.stripe)}>
                    <Icon size={20} className={style.text} aria-hidden="true"/>
                    <span className="flex-1 text-sm font-semibold text-slate-700">{t(`adminPlatform.alerts.severity.${level}`)}</span>
                    <span className={cn('text-xl font-bold tabular-nums', style.text)}>{count ?? '—'}</span>
                </div>;
            })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
            <FilterSelect<AlertSeverity | 'ALL'> label={t('adminPlatform.alerts.filters.severity')} value={severity} onChange={setSeverity}
                                                 options={[{value: 'ALL', label: t('adminPlatform.alerts.filters.all')},
                                                     ...SEVERITIES.map(s => ({value: s, label: t(`adminPlatform.alerts.severity.${s}`)}))]}/>
            <FilterSelect<AlertSource | 'ALL'> label={t('adminPlatform.alerts.filters.source')} value={source} onChange={setSource}
                                               options={[{value: 'ALL', label: t('adminPlatform.alerts.filters.all')},
                                                   ...SOURCES.map(s => ({value: s, label: t(`adminPlatform.alerts.sources.${s}`)}))]}/>
            <div className="ml-auto flex items-center gap-3 text-xs text-slate-500">
                {query.data && <span>{t('adminPlatform.alerts.generatedAt', {time: formatDate(query.data.generatedAt, {timeStyle: 'medium'})})}</span>}
            </div>
        </div>

        <QueryState query={query}>
            {items.length === 0
                ? <p className="border-y border-border bg-transparent px-4 py-8 text-center text-sm text-slate-500" role="status">
                    {query.data?.items.length ? t('adminPlatform.alerts.noneMatching') : t('adminPlatform.alerts.none')}
                </p>
                : <div className="max-h-[calc(100dvh-280px)] overflow-auto bg-transparent">
                    <table className="w-full min-w-[720px] border-collapse bg-transparent text-left text-[13px]">
                        <thead className="sticky top-0 z-10 border-y border-border bg-background text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                            <th className="w-32 px-3 py-2.5">{t('adminPlatform.alerts.filters.severity')}</th>
                            <th className="px-3 py-2.5">{t('adminPlatform.alerts.title')}</th>
                            <th className="w-40 px-3 py-2.5">{t('adminPlatform.alerts.filters.source')}</th>
                            <th className="w-40 px-3 py-2.5">{t('admin.notifications.col.time')}</th>
                            <th className="w-28 px-3 py-2.5 text-right">{t('admin.notifications.col.actions')}</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70">
                        {items.map(alert => {
                            const style = severityStyle[alert.severity] ?? severityStyle.INFO;
                            const Icon = style.icon;
                            return <tr key={alert.id} className="align-middle hover:bg-slate-900/[0.03]">
                                <td className={cn('border-l-[3px] px-3 py-2.5 whitespace-nowrap', style.stripe)}>
                                    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold', style.chip)}>
                                        <Icon size={13} aria-hidden="true"/>
                                        {t(`adminPlatform.alerts.severity.${alert.severity}`)}
                                    </span>
                                </td>
                                <td className="px-3 py-2.5 text-slate-900">{message(alert)}</td>
                                <td className="px-3 py-2.5 text-xs text-slate-600">{t(`adminPlatform.alerts.sources.${alert.source}`)}</td>
                                <td className="px-3 py-2.5 text-xs whitespace-nowrap tabular-nums text-slate-500">
                                    {alert.since ? t('adminPlatform.alerts.since', {time: formatDate(alert.since, {dateStyle: 'short', timeStyle: 'short'})}) : '—'}
                                </td>
                                <td className="px-3 py-2.5 text-right">
                                    {alert.href.startsWith('/admin') ? (
                                        <Link href={alert.href} className="inline-flex items-center gap-0.5 whitespace-nowrap text-xs font-semibold text-primary hover:underline">
                                            {t('adminPlatform.alerts.open')}<ChevronRight size={13} aria-hidden="true"/>
                                        </Link>
                                    ) : (
                                        <a href={resolvePortalHref(alert.href)} className="inline-flex items-center gap-0.5 whitespace-nowrap text-xs font-semibold text-primary hover:underline">
                                            {t('adminPlatform.alerts.open')}<ChevronRight size={13} aria-hidden="true"/>
                                        </a>
                                    )}
                                </td>
                            </tr>;
                        })}
                        </tbody>
                    </table>
                </div>}
        </QueryState>
    </div>;
}

export default function AdminAlertCenterPage() {
    return <AdminPage title="adminPlatform.alerts.title" permission="DASHBOARD_VIEW" activeResource="alerts">
        <AlertCenterContent/>
    </AdminPage>;
}
