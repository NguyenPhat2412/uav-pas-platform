'use client';

import {AlertTriangle, BatteryCharging, CheckCircle2, Gauge, ShieldAlert} from 'lucide-react';
import {useUavHealthAnalytics} from '@/hooks/useUavs';
import {useI18n} from '@/providers/I18nContext';
import type {UavHealthAnalytics} from '@/types/telemetry.types';

export type UavHealthProfile = UavHealthAnalytics['profiles'][number];

export interface UavHealthAnalyticsSectionProps {
    onSelectUav?: (uavId: number, tab?: string) => void;
}

export function uavHealthTierMeta(tier: UavHealthProfile['healthTier'], isEn: boolean) {
    if (tier === 'OPTIMAL') {
        return {
            label: isEn ? 'Optimal' : 'Tốt',
            tone: 'border-border bg-slate-100 text-foreground',
        };
    }
    if (tier === 'ATTENTION') {
        return {
            label: isEn ? 'Attention' : 'Cần chú ý',
            tone: 'border-amber-200 bg-amber-50 text-warning',
        };
    }
    return {
        label: isEn ? 'Critical' : 'Cần bảo trì',
        tone: 'border-danger/25 bg-danger/10 text-danger',
    };
}

/**
 * Compact 4-KPI fleet health summary strip rendered above the single unified UAV DataTable.
 * Detailed per-UAV health metrics are merged directly into the table columns and UAV Detail Drawer.
 */
export function UavHealthAnalyticsSection(props: UavHealthAnalyticsSectionProps) {
    void props;
    const {locale} = useI18n();
    const isEn = locale === 'en';
    const analyticsQuery = useUavHealthAnalytics();
    const data = analyticsQuery.data;

    if (analyticsQuery.isLoading) {
        return (
            <section className="bg-transparent" aria-busy="true">
                <div className="grid grid-cols-2 gap-[0.75rem] sm:grid-cols-4">
                    {[0, 1, 2, 3].map(idx => (
                        <div key={idx} className="h-[4.25rem] animate-pulse rounded-panel border border-border bg-slate-100/80"/>
                    ))}
                </div>
            </section>
        );
    }

    if (analyticsQuery.isError || !data) {
        return null;
    }

    const avgScore = Math.round(data.averageHealthScore);

    return (
        <section className="bg-transparent" aria-label={isEn ? 'Fleet health summary' : 'Tổng quan sức khỏe đội UAV'}>
            <div className="grid grid-cols-2 gap-[0.75rem] tabular-nums sm:grid-cols-4">
                <div className="rounded-panel border border-border bg-card px-3 py-2">
                    <span className="text-[0.6875rem] font-medium text-muted">
                        {isEn ? 'Fleet Average Health' : 'Chỉ số sức khỏe trung bình'}
                    </span>
                    <div className="mt-0.5 flex items-center gap-[0.375rem]">
                        <Gauge size={14} className="text-muted" aria-hidden="true"/>
                        <strong className="text-[1.125rem] font-semibold leading-tight text-foreground">{avgScore}%</strong>
                    </div>
                </div>
                <div className="rounded-panel border border-border bg-card px-3 py-2">
                    <span className="text-[0.6875rem] font-medium text-muted">
                        {isEn ? 'Optimal & Ready' : 'Hoạt động ổn định'}
                    </span>
                    <div className="mt-0.5 flex items-center gap-[0.375rem]">
                        <CheckCircle2 size={14} className="text-foreground" aria-hidden="true"/>
                        <strong className="text-[1.125rem] font-semibold leading-tight text-foreground">{data.optimalCount}</strong>
                        <span className="text-[0.75rem] text-muted">UAV</span>
                    </div>
                </div>
                <div className="rounded-panel border border-border bg-card px-3 py-2">
                    <span className="text-[0.6875rem] font-medium text-warning">
                        {isEn ? 'Schedule Service Soon' : 'Sắp đến hạn bảo dưỡng'}
                    </span>
                    <div className="mt-0.5 flex items-center gap-[0.375rem]">
                        <AlertTriangle size={14} className="text-warning" aria-hidden="true"/>
                        <strong className="text-[1.125rem] font-semibold leading-tight text-foreground">{data.attentionCount}</strong>
                        <span className="text-[0.75rem] text-muted">UAV</span>
                    </div>
                </div>
                <div className="rounded-panel border border-border bg-card px-3 py-2">
                    <span className="text-[0.6875rem] font-medium text-danger">
                        {isEn ? 'Service Required Now' : 'Cần bảo trì kỹ thuật'}
                    </span>
                    <div className="mt-0.5 flex items-center gap-[0.375rem]">
                        <ShieldAlert size={14} className="text-danger" aria-hidden="true"/>
                        <strong className="text-[1.125rem] font-semibold leading-tight text-danger">{data.criticalCount}</strong>
                        <span className="text-[0.75rem] text-muted">UAV</span>
                    </div>
                </div>
            </div>
        </section>
    );
}

/** Compact per-UAV health breakdown displayed inside the UAV Detail Drawer. */
export function UavHealthDetailBlock({profile}: { profile?: UavHealthProfile }) {
    const {locale, formatNumber} = useI18n();
    const isEn = locale === 'en';
    if (!profile) return null;
    const tier = uavHealthTierMeta(profile.healthTier, isEn);

    return (
        <div className="grid grid-cols-2 gap-2.5 rounded-panel border border-border bg-[#fafafa] p-3 text-xs tabular-nums sm:grid-cols-4">
            <div>
                <span className="block text-[0.6875rem] text-muted">{isEn ? 'Health' : 'Sức khỏe'}</span>
                <div className="mt-0.5 flex items-center gap-1.5">
                    <strong className="text-sm font-semibold text-foreground">{profile.healthScore}%</strong>
                    <span className={`rounded-badge border px-1.5 py-0.5 text-[0.625rem] font-semibold ${tier.tone}`}>
                        {tier.label}
                    </span>
                </div>
            </div>
            <div>
                <span className="block text-[0.6875rem] text-muted">{isEn ? 'Battery & Motor' : 'Pin & Động cơ'}</span>
                <div className="mt-0.5 flex items-center gap-1 font-semibold text-foreground">
                    <BatteryCharging size={12} className="text-muted" aria-hidden="true"/>
                    <span>{profile.batteryStateOfHealthPct}%</span>
                    <span className="font-normal text-muted">· {profile.motorHealthPct}%</span>
                </div>
            </div>
            <div>
                <span className="block text-[0.6875rem] text-muted">{isEn ? 'Flight & Cycles' : 'Giờ bay & Chu kỳ'}</span>
                <div className="mt-0.5 font-semibold text-foreground">
                    {formatNumber(profile.totalFlightHours)} h · {profile.estimatedBatteryCycles} {isEn ? 'cycles' : 'lần sạc'}
                </div>
            </div>
            <div>
                <span className="block text-[0.6875rem] text-muted">{isEn ? 'Next Service' : 'Hạn bảo dưỡng'}</span>
                <div className="mt-0.5 font-semibold text-foreground">
                    {isEn ? 'In' : 'Còn'} {formatNumber(profile.predictedRemainingHours)} h
                </div>
            </div>
        </div>
    );
}
