'use client';

import {AlertTriangle, BatteryCharging, CheckCircle2, Cpu, Gauge, ShieldAlert, Wrench} from 'lucide-react';
import {Button} from '@/components/ui';
import {useUavHealthAnalytics} from '@/hooks/useUavs';
import {useI18n} from '@/providers/I18nContext';

export interface UavHealthAnalyticsSectionProps {
    onSelectUav?: (uavId: number, tab?: string) => void;
}

const AIRFRAME_BADGE: Record<string, {labelVi: string; labelEn: string; tone: string}> = {
    QUADCOPTER_RTK: {
        labelVi: '4-Rotor GNSS Survey',
        labelEn: '4-Rotor GNSS Survey',
        tone: 'border-border bg-slate-100 text-foreground',
    },
    HEXACOPTER_SAR: {
        labelVi: '6-Rotor Heavy SAR',
        labelEn: '6-Rotor Heavy SAR',
        tone: 'border-border bg-slate-100 text-foreground',
    },
    VTOL_FIXED_WING: {
        labelVi: 'VTOL Cánh bằng tầm xa',
        labelEn: 'VTOL Fixed-Wing',
        tone: 'border-border bg-slate-50 text-muted',
    },
};

export function UavHealthAnalyticsSection({onSelectUav}: UavHealthAnalyticsSectionProps) {
    const {locale, formatNumber} = useI18n();
    const isEn = locale === 'en';
    const analyticsQuery = useUavHealthAnalytics();
    const data = analyticsQuery.data;

    if (analyticsQuery.isLoading) {
        return (
            <section className="space-y-4 bg-transparent" aria-busy="true">
                <div className="h-5 w-72 animate-pulse rounded bg-slate-200/70" />
                <div className="grid grid-cols-2 gap-[0.75rem] sm:grid-cols-4">
                    {[0, 1, 2, 3].map(idx => (
                        <div key={idx} className="h-[74px] animate-pulse rounded-panel border border-border bg-slate-100/80" />
                    ))}
                </div>
                <div className="h-[260px] animate-pulse rounded-panel bg-slate-100/70" />
            </section>
        );
    }

    if (analyticsQuery.isError || !data) {
        return null;
    }

    const items = data.profiles ?? [];
    const avgScore = Math.round(data.averageHealthScore);

    return (
        <section
            className="space-y-4 bg-transparent"
            aria-labelledby="uav-health-analytics-heading"
        >
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <Cpu size={16} className="text-uav-blue" aria-hidden="true" />
                    <h3 id="uav-health-analytics-heading" className="m-0 text-sm font-bold text-foreground">
                        {isEn
                            ? 'Predictive Maintenance, Battery Health & 3D Airframe Matrix'
                            : 'Phân tích dự báo bảo trì, tuổi thọ pin & khung thân 3D'}
                    </h3>
                </div>
            </header>

            <div className="grid gap-[1rem]">
                <div className="grid grid-cols-2 gap-[0.75rem] tabular-nums sm:grid-cols-4">
                    <div className="rounded-panel border border-border bg-card p-[0.875rem]">
                        <span className="text-[0.75rem] font-medium text-muted">
                            {isEn ? 'Fleet Average Health' : 'Chỉ số sức khỏe trung bình'}
                        </span>
                        <div className="mt-[0.25rem] flex items-center gap-[0.375rem]">
                            <Gauge size={15} className="text-muted" aria-hidden="true" />
                            <strong className="text-[1.25rem] font-semibold text-foreground">{avgScore}%</strong>
                        </div>
                    </div>
                    <div className="rounded-panel border border-border bg-card p-[0.875rem]">
                        <span className="text-[0.75rem] font-medium text-muted">
                            {isEn ? 'Optimal & Ready' : 'Hoạt động ổn định'}
                        </span>
                        <div className="mt-[0.25rem] flex items-center gap-[0.375rem]">
                            <CheckCircle2 size={15} className="text-foreground" aria-hidden="true" />
                            <strong className="text-[1.25rem] font-semibold text-foreground">{data.optimalCount}</strong>
                            <span className="text-[0.75rem] text-muted">UAV</span>
                        </div>
                    </div>
                    <div className="rounded-panel border border-border bg-card p-[0.875rem]">
                        <span className="text-[0.75rem] font-medium text-warning">
                            {isEn ? 'Schedule Service Soon' : 'Sắp đến hạn bảo dưỡng'}
                        </span>
                        <div className="mt-[0.25rem] flex items-center gap-[0.375rem]">
                            <AlertTriangle size={15} className="text-warning" aria-hidden="true" />
                            <strong className="text-[1.25rem] font-semibold text-foreground">{data.attentionCount}</strong>
                            <span className="text-[0.75rem] text-muted">UAV</span>
                        </div>
                    </div>
                    <div className="rounded-panel border border-border bg-card p-[0.875rem]">
                        <span className="text-[0.75rem] font-medium text-danger">
                            {isEn ? 'Service Required Now' : 'Cần bảo trì kỹ thuật'}
                        </span>
                        <div className="mt-[0.25rem] flex items-center gap-[0.375rem]">
                            <ShieldAlert size={15} className="text-danger" aria-hidden="true" />
                            <strong className="text-[1.25rem] font-semibold text-danger">{data.criticalCount}</strong>
                            <span className="text-[0.75rem] text-muted">UAV</span>
                        </div>
                    </div>
                </div>

                {items.length > 0 && (
                    <div className="max-h-[21.25rem] overflow-auto bg-transparent">
                        <table className="w-full border-collapse bg-transparent text-left text-[0.75rem]">
                            <thead className="sticky top-0 z-10 border-y border-border bg-background">
                                <tr className="text-[0.6875rem] font-semibold text-muted">
                                    <th className="py-[0.5rem] pr-[0.625rem] pl-0 whitespace-nowrap">{isEn ? 'UAV / 3D Airframe' : 'Thiết bị / Khung thân 3D'}</th>
                                    <th className="px-[0.625rem] py-[0.5rem] whitespace-nowrap">{isEn ? 'Health & Battery' : 'Sức khỏe & Pin'}</th>
                                    <th className="px-[0.625rem] py-[0.5rem] whitespace-nowrap">{isEn ? 'Flight Hours & Cycles' : 'Giờ bay & Chu kỳ pin'}</th>
                                    <th className="px-[0.625rem] py-[0.5rem] whitespace-nowrap">{isEn ? 'Next Service' : 'Hạn bảo dưỡng'}</th>
                                    <th className="px-[0.625rem] py-[0.5rem] whitespace-nowrap">{isEn ? 'Engineering Recommendation' : 'Khuyến nghị kỹ thuật'}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/70">
                                {items.map(item => {
                                    const airframe = AIRFRAME_BADGE[item.airframeClass] ?? AIRFRAME_BADGE.QUADCOPTER_RTK;
                                    const urgencyTone =
                                        item.healthTier === 'OPTIMAL'
                                            ? 'border-border bg-slate-100 text-foreground'
                                            : item.healthTier === 'ATTENTION'
                                              ? 'border-amber-200 bg-amber-50 text-warning'
                                              : 'border-danger/25 bg-danger/10 text-danger';
                                    const tierLabel =
                                        item.healthTier === 'OPTIMAL'
                                            ? (isEn ? 'Optimal' : 'Tốt')
                                            : item.healthTier === 'ATTENTION'
                                              ? (isEn ? 'Attention' : 'Cần chú ý')
                                              : (isEn ? 'Critical' : 'Cần bảo trì');
                                    const inspectLabel = isEn ? 'Inspect 3D & Log' : 'Kiểm tra 3D & Hồ sơ';

                                    return (
                                        <tr key={item.uavId} className="transition-colors hover:bg-slate-900/[0.03]">
                                            <td className="py-[0.625rem] pr-[0.625rem] pl-0 align-top">
                                                <div className="font-semibold text-foreground">{item.model}</div>
                                                <div className="font-mono text-[0.6875rem] text-muted">{item.serialNumber}</div>
                                                <span
                                                    className={`mt-[0.25rem] inline-block rounded-badge border px-[0.5rem] py-[0.0625rem] text-[0.6875rem] font-medium ${airframe.tone}`}
                                                >
                                                    {isEn ? airframe.labelEn : airframe.labelVi}
                                                </span>
                                            </td>
                                            <td className="px-[0.625rem] py-[0.625rem] align-top">
                                                <div className="flex items-center gap-[0.375rem] whitespace-nowrap">
                                                    <strong className="text-[0.875rem] font-semibold text-foreground">
                                                        {item.healthScore}%
                                                    </strong>
                                                    <span className="inline-flex items-center gap-[0.125rem] text-[0.6875rem] text-muted tabular-nums">
                                                        <BatteryCharging size={12} className="text-muted" aria-hidden="true" />
                                                        {isEn ? 'Battery' : 'Pin'} {item.batteryStateOfHealthPct}%
                                                    </span>
                                                </div>
                                                <div className="mt-[0.375rem] h-[0.375rem] w-[6rem] overflow-hidden rounded-full bg-slate-200">
                                                    <div
                                                        className={`h-full w-full origin-left rounded-full transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                                                            item.healthScore >= 82
                                                                ? 'bg-slate-800'
                                                                : item.healthScore >= 68
                                                                  ? 'bg-amber-500'
                                                                  : 'bg-danger'
                                                        }`}
                                                        style={{transform: `scaleX(${Math.min(1, Math.max(0.1, item.healthScore / 100))})`}}
                                                    />
                                                </div>
                                                <div className="mt-[0.25rem] text-[0.6875rem] text-muted">
                                                    {isEn ? 'Motor' : 'Động cơ'}: {item.motorHealthPct}%
                                                </div>
                                            </td>
                                            <td className="px-[0.625rem] py-[0.625rem] align-top font-mono text-[0.6875rem] text-foreground/80 whitespace-nowrap">
                                                <div>
                                                    {formatNumber(item.totalFlightHours)} h · {item.completedMissionsCount}{' '}
                                                    {isEn ? 'missions' : 'chuyến'}
                                                </div>
                                                <div className="mt-0.5 text-slate-500">
                                                    {item.estimatedBatteryCycles} {isEn ? 'battery cycles' : 'chu kỳ sạc'}
                                                </div>
                                            </td>
                                            <td className="px-2.5 py-2.5 align-top whitespace-nowrap">
                                                <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${urgencyTone}`}>
                                                    {tierLabel}
                                                </span>
                                                <div className="mt-1 font-mono text-[11px] text-slate-600">
                                                    {isEn ? 'In' : 'Còn'} {formatNumber(item.predictedRemainingHours)} h
                                                </div>
                                            </td>
                                            <td className="px-2.5 py-2.5 align-top">
                                                <div className="flex items-start justify-between gap-2">
                                                    <p className="m-0 max-w-[220px] text-xs leading-relaxed text-slate-600">
                                                        {item.recommendation}
                                                    </p>
                                                    {onSelectUav && (
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            className="h-8 w-8 shrink-0 border-0 bg-transparent p-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                                            aria-label={inspectLabel}
                                                            title={inspectLabel}
                                                            onClick={() => onSelectUav(item.uavId, 'maintenance')}
                                                        >
                                                            <Wrench size={13} aria-hidden="true" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </section>
    );
}
