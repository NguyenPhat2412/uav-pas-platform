'use client';
import Link from 'next/link';
import {History, MapPin, Plane, Users} from 'lucide-react';
import {auditDetail, displayLabel, formatDate} from "@/lib/presentation";
import {useAuth} from '@/providers/AuthContext';
import {
    KpiCard,
    MetricStrip,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from "@/components/ui";
import {EmptyState, QueryState} from "@/components/data/WorkspaceState";
import {useAdminDashboardSummary} from '@/hooks/useAdminDashboard';
import {useAdminAudit} from '@/hooks/useAdminAudit';
import {useI18n} from '@/providers/I18nContext';
import {AdminMonitoringCard} from '@/components/dashboard/overview/AdminMonitoringCard';

const NO_FILTERS = {};

export function Dashboard() {
    const {can} = useAuth();
    const {t} = useI18n();
    const summary = useAdminDashboardSummary();
    const audit = useAdminAudit(0, 5, NO_FILTERS);
    const fleet = summary.data;
    const cards = summary.data ? [
        {label: t('admin.dashboard.cards.users'), value: summary.data.totalUsers, icon: <Users size={18}/>, tone: 'red' as const},
        {label: t('admin.dashboard.cards.stations'), value: summary.data.totalStations, icon: <MapPin size={18}/>, tone: 'red' as const},
        {
            label: t('admin.dashboard.cards.readyUavs'),
            value: summary.data.availableUavs ?? '—',
            meta: t('admin.dashboard.cards.totalUavs', {total: summary.data.totalUavs ?? '—'}),
            icon: <Plane size={18}/>,
            tone: 'red' as const
        },
        {
            label: t('admin.dashboard.cards.auditEvents'),
            value: summary.data.totalAuditEvents,
            icon: <History size={18}/>,
            tone: 'red' as const
        },
    ] : [];
    const auditPanel = can('AUDIT_VIEW') && <QueryState query={audit}>
        <section className="min-w-0 overflow-hidden rounded-panel border border-border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-5 py-3.5"><h2 className="m-0 text-[0.9375rem] font-semibold tracking-tight text-foreground">{t('admin.dashboard.audit.title')}</h2><Link
                href="/admin/audit-logs" className="text-xs font-semibold text-primary hover:underline">{t('admin.dashboard.audit.viewAll')}</Link>
            </header>
            <SystemTable
                label={t('admin.dashboard.audit.title')}
                tabIndex={0}
                minWidthClass="min-w-[35rem]"
                maxHeightClass="max-h-[22.5rem]"
                className="rounded-none border-0"
                isEmpty={!audit.data?.content.length}
                empty={<EmptyState title={t('admin.dashboard.audit.emptyTitle')} detail={t('admin.dashboard.audit.emptyDetail')}/>}
            >
                <SystemTableHead>
                    <tr>
                        <SystemTableTh>{t('admin.auditTable.time')}</SystemTableTh>
                        <SystemTableTh>{t('admin.auditTable.actor')}</SystemTableTh>
                        <SystemTableTh>{t('admin.auditTable.action')}</SystemTableTh>
                        <SystemTableTh>{t('admin.auditTable.entity')}</SystemTableTh>
                        <SystemTableTh>{t('admin.auditTable.details')}</SystemTableTh>
                    </tr>
                </SystemTableHead>
                <SystemTableBody>
                    {(audit.data?.content ?? []).map(log => (
                        <SystemTableRow key={log.id}>
                            <SystemTableTd data-label={t('admin.auditTable.time')} className="align-top text-muted tabular-nums whitespace-nowrap">
                                <time dateTime={log.createdAt}>{formatDate(log.createdAt)}</time>
                            </SystemTableTd>
                            <SystemTableTd data-label={t('admin.auditTable.actor')} className="align-top">
                                <span className="font-semibold text-foreground">{log.actorUsername || t('admin.auditTable.system')}</span>
                            </SystemTableTd>
                            <SystemTableTd data-label={t('admin.auditTable.action')} className="align-top">
                                <span className="inline-block whitespace-nowrap rounded-badge bg-slate-100 px-2 py-0.5 text-xs font-semibold text-foreground">{displayLabel(log.action)}</span>
                            </SystemTableTd>
                            <SystemTableTd data-label={t('admin.auditTable.entity')} className="align-top text-foreground">{displayLabel(log.entityType)} · {log.entityId}</SystemTableTd>
                            <SystemTableTd data-label={t('admin.auditTable.details')} className="max-w-[20rem] align-top text-muted">{auditDetail(log.details)}</SystemTableTd>
                        </SystemTableRow>
                    ))}
                </SystemTableBody>
            </SystemTable>
        </section>
    </QueryState>;
    return <div className="flex flex-col gap-5">
        <QueryState query={summary}>{summary.data &&
            <MetricStrip>{cards.map(card => <KpiCard key={card.label} {...card} />)}</MetricStrip>}</QueryState>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_21.25rem]">
            <div className="min-w-0">
                {auditPanel}
            </div>
            <aside className="min-w-0">
                <AdminMonitoringCard summaryLoaded={!!summary.data}
                                     fleet={fleet ? {totalUavs: fleet.totalUavs ?? 0, availableUavs: fleet.availableUavs ?? 0, maintenanceUavs: fleet.maintenanceUavs ?? 0} : null}/>
            </aside>
        </div>
    </div>;
}
