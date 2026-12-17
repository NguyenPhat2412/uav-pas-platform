'use client';

import React from 'react';
import {Activity, Cpu, Flame, Timer, Zap} from 'lucide-react';
import type {AiTask} from '@/types/sar.types';
import {useI18n} from '@/providers/I18nContext';
import {formatTelemetryNumber} from '@/lib/format';
import {cn} from '@/lib/utils';

/** SoC thermal guidance for the Kria KV260: throttling starts near 85 °C. */
const TEMP_WARN_C = 75;

const statusTone: Record<string, string> = {
    COMPLETED: 'bg-uav-blue-light text-uav-blue border-blue-200',
    PROCESSING: 'bg-uav-blue-light text-uav-blue border-blue-200',
    PENDING: 'bg-slate-100 text-slate-700 border-slate-200',
    FAILED: 'bg-uav-red-light text-primary border-rose-200',
};

/** Inference node metrics as reported with the mission's latest AI task. */
export function Kv260EdgeStatusCard({task, loading}: { task: AiTask | null; loading: boolean }) {
    const {t, formatNumber, formatDate} = useI18n();
    const edge = task?.processingNode !== 'CLOUD_GPU';
    const num = (v: number | null | undefined) => formatTelemetryNumber(v, formatNumber, 1);
    const hot = task?.socTemperature != null && task.socTemperature >= TEMP_WARN_C;

    return <div className="overflow-hidden rounded-panel border border-border bg-card text-foreground">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[#fafafa] px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
                <Cpu size={16} className="shrink-0 text-uav-blue" aria-hidden="true"/>
                <h3 className="m-0 truncate text-xs font-semibold text-foreground">
                    {t(edge ? 'opsShared.sar.kv260.title' : 'opsShared.sar.kv260.cloudTitle')}</h3>
            </div>
            {task && <span className={cn('rounded-badge border px-2 py-0.5 text-[0.625rem] font-semibold', statusTone[task.status])}>
                {t(`opsShared.sar.kv260.status.${task.status}`)}</span>}
        </div>

        <div className="p-4">
        {loading ? <p className="m-0 py-6 text-center text-sm text-muted">{t('opsShared.sar.kv260.loading')}</p>
            : !task ? <p className="m-0 py-6 text-center text-sm text-muted">{t('opsShared.sar.kv260.noTask')}</p>
                : <>
                    {task.status === 'FAILED' && task.errorMessage && <p role="alert" className="mb-3 mt-0 rounded-control bg-uav-red-light px-3 py-2 text-xs font-medium text-primary">{task.errorMessage}</p>}
                    {(task.status === 'PENDING' || task.status === 'PROCESSING') && <p role="status" className="mb-3 mt-0 rounded-control bg-uav-blue-light px-3 py-2 text-xs font-medium text-uav-blue">
                        {t('opsShared.sar.kv260.awaiting')}</p>}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <Metric label={t('opsShared.sar.kv260.dpuLoad')} icon={<Activity size={15} aria-hidden="true"/>}
                                value={task.dpuUtilization == null ? '—' : `${num(task.dpuUtilization)}%`} bar={task.dpuUtilization}/>
                        <Metric label={t('opsShared.sar.kv260.aiSpeed')} icon={<Zap size={15} aria-hidden="true"/>} value={num(task.fps)} unit="FPS"/>
                        <Metric label={t('opsShared.sar.kv260.inference')} icon={<Timer size={15} aria-hidden="true"/>}
                                value={task.inferenceTimeMs == null ? '—' : formatNumber(task.inferenceTimeMs)} unit="ms"/>
                        <Metric label={t('opsShared.sar.kv260.socTemp')} icon={<Flame size={15} aria-hidden="true"/>}
                                value={task.socTemperature == null ? '—' : `${num(task.socTemperature)}°C`} tone={hot ? 'text-primary' : undefined}
                                hint={task.socTemperature == null ? undefined : t(hot ? 'opsShared.sar.kv260.tempHot' : 'opsShared.sar.kv260.tempSafe', {limit: TEMP_WARN_C})}/>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3 text-xs">
                        <span className="text-muted">{t('opsShared.sar.kv260.model')} <strong className="text-foreground">{t(`opsShared.sar.taskType.${task.taskType}`)}</strong>
                            {task.confidenceThreshold != null && <> · {t('opsShared.sar.kv260.threshold', {pct: Math.round(task.confidenceThreshold * 100)})}</>}</span>
                        <span className="tabular-nums text-muted">{t('opsShared.sar.kv260.node')} <strong className="text-foreground">{t(`opsShared.sar.node.${task.processingNode}`)}</strong>
                            {' · '}{formatDate(task.completedAt ?? task.createdAt, {dateStyle: 'short', timeStyle: 'short'})}</span>
                    </div>
                </>}
        </div>
    </div>;
}

function Metric({label, value, unit, icon, bar, tone, hint}: {
    label: string; value: string; unit?: string; icon: React.ReactNode; bar?: number | null; tone?: string; hint?: string;
}) {
    return <div className="rounded-control bg-[#fafafa] px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
            <span className="block text-[0.6875rem] font-medium text-muted">{label}</span>
            <span className="text-slate-400">{icon}</span>
        </div>
        <div className="mt-1 flex items-baseline gap-1">
            <span className={cn('text-xl font-semibold tabular-nums', tone ?? 'text-foreground')}>{value}</span>
            {unit && value !== '—' && <span className="text-xs font-medium text-muted">{unit}</span>}
        </div>
        {bar != null && <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-uav-blue" style={{width: `${Math.min(100, Math.max(0, bar))}%`}}/></div>}
        {hint && <span className="mt-1 block text-[0.625rem] text-muted">{hint}</span>}
    </div>;
}
