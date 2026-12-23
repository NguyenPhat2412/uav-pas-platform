'use client';

import {Award, CheckCircle2, ClipboardCheck, Clock, Star} from 'lucide-react';
import {
    Badge,
    KpiCard,
    MetricStrip,
} from '@/components/ui';
import {useOperatorLogbook} from '@/hooks/useOperationsMissions';
import {useI18n} from '@/providers/I18nContext';

export function OperatorLogbookSummary() {
    const {t, formatNumber} = useI18n();
    const query = useOperatorLogbook();
    const data = query.data;

    if (query.isPending) {
        return (
            <section className="space-y-[0.625rem]" role="status" aria-label={t('capabilities.logbook.title')}>
                <div className="h-6 w-48 animate-pulse rounded bg-slate-200/70"/>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {[0, 1, 2, 3].map(idx => (
                        <div key={idx} className="h-[5.5rem] animate-pulse rounded-panel border border-border bg-slate-100/80"/>
                    ))}
                </div>
            </section>
        );
    }

    if (!data) return null;

    return (
        <section className="space-y-[0.625rem]" role="region" aria-labelledby="operator-logbook-title">
            <div className="flex flex-wrap items-center justify-between gap-[0.5rem]">
                <h2
                    id="operator-logbook-title"
                    className="m-0 inline-flex items-center gap-[0.375rem] text-[0.9375rem] font-semibold text-foreground"
                >
                    <Award size={15} className="text-muted" aria-hidden="true" />
                    {t('capabilities.logbook.title')}
                </h2>
                <Badge variant="outline" className="font-mono normal-case text-muted">
                    {data.operatorFullName}
                </Badge>
            </div>

            <MetricStrip>
                <KpiCard
                    label={t('capabilities.logbook.totalHours')}
                    value={`${formatNumber(data.totalFlightHours)} h`}
                    icon={<Clock size={15} aria-hidden="true" />}
                    tone="red"
                />
                <KpiCard
                    label={t('capabilities.logbook.completedMissions')}
                    value={data.completedMissions}
                    meta={`/ ${data.totalAssignedMissions}`}
                    icon={<CheckCircle2 size={15} aria-hidden="true" />}
                    tone="slate"
                />
                <KpiCard
                    label={t('capabilities.logbook.preflightCompliance')}
                    value={data.completedMissions > 0 ? `${formatNumber(data.preflightComplianceRate)}%` : '—'}
                    icon={<ClipboardCheck size={15} aria-hidden="true" />}
                    tone="slate"
                />
                <KpiCard
                    label={t('capabilities.logbook.customerRating')}
                    value={
                        data.averageCustomerRating != null
                            ? `${data.averageCustomerRating.toFixed(1)} / 5`
                            : t('capabilities.logbook.noRating')
                    }
                    icon={<Star size={15} aria-hidden="true" />}
                    tone="amber"
                />
            </MetricStrip>
        </section>
    );
}
