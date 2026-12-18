'use client';

import {AlertTriangle, CheckCircle2, CircleHelp, CircleSlash, XCircle, type LucideIcon} from 'lucide-react';
import {Badge, type BadgeProps} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {cn} from '@/lib/utils';

export type Tone = 'good' | 'warn' | 'bad' | 'neutral' | 'off';

const toneMeta: Record<Tone, {
    badge: BadgeProps['variant'];
    iconBg: string;
    iconText: string;
    dot: string;
    icon: LucideIcon;
}> = {
    good: {badge: 'success', iconBg: 'bg-success/10', iconText: 'text-success', dot: 'bg-success', icon: CheckCircle2},
    warn: {badge: 'warning', iconBg: 'bg-warning/10', iconText: 'text-warning', dot: 'bg-warning', icon: AlertTriangle},
    bad: {badge: 'error', iconBg: 'bg-danger/10', iconText: 'text-danger', dot: 'bg-danger', icon: XCircle},
    neutral: {badge: 'default', iconBg: 'bg-slate-100', iconText: 'text-slate-600', dot: 'bg-slate-400', icon: CircleHelp},
    off: {badge: 'outline', iconBg: 'bg-slate-100', iconText: 'text-slate-500', dot: 'bg-slate-300', icon: CircleSlash},
};

export function toneDotClass(tone: Tone) {
    return toneMeta[tone].dot;
}

export function toneBadgeVariant(tone: Tone): BadgeProps['variant'] {
    return toneMeta[tone].badge;
}

export function StatusBanner({tone, title, detail, checkedAt}: {
    tone: Tone; title: string; detail?: React.ReactNode; onRefresh?: () => void; refreshing?: boolean; checkedAt?: string;
}) {
    const {t} = useI18n();
    const s = toneMeta[tone];
    const Icon = s.icon;
    return (
        <section
            className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border bg-card px-4 py-3"
            role="status"
        >
            <div className="flex min-w-0 items-center gap-3">
                <span className={cn('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control', s.iconBg, s.iconText)} aria-hidden="true">
                    <Icon size={18}/>
                </span>
                <div className="min-w-0">
                    <h2 className="m-0 text-sm font-bold text-slate-900">{title}</h2>
                    {detail && <p className="m-0 truncate text-xs text-slate-500">{detail}</p>}
                </div>
            </div>
            {checkedAt && (
                <span className="shrink-0 text-xs tabular-nums text-slate-500">
                    {t('adminInfra.common.checkedAt', {time: checkedAt})}
                </span>
            )}
        </section>
    );
}

export function Panel({id, title, icon: Icon, tone, badge, action, children}: {
    id: string; title: string; icon: LucideIcon; tone?: Tone; badge?: string; action?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode;
}) {
    const s = tone ? toneMeta[tone] : undefined;
    const BadgeIcon = s?.icon;
    return (
        <section className="min-w-0 overflow-hidden rounded-panel border border-border bg-card" aria-labelledby={`infra-${id}`}>
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                    <Icon size={15} className="shrink-0 text-slate-500" aria-hidden="true"/>
                    <h3 id={`infra-${id}`} className="m-0 truncate text-[0.8125rem] font-semibold text-slate-900">{title}</h3>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                    {badge && s && BadgeIcon && (
                        <Badge variant={s.badge} size="sm" icon={<BadgeIcon size={12} aria-hidden="true"/>}>
                            {badge}
                        </Badge>
                    )}
                    {action}
                </div>
            </header>
            {children}
        </section>
    );
}

export function Facts({rows}: { rows: [string, React.ReactNode, boolean?][] }) {
    return (
        <dl className="m-0 divide-y divide-slate-100 px-4 text-xs">
            {rows.map(([label, value, warn]) => (
                <div key={label} className="flex items-baseline justify-between gap-4 py-2">
                    <dt className="shrink-0 font-medium text-slate-500">{label}</dt>
                    <dd className={cn('m-0 min-w-0 break-all text-right font-medium tabular-nums text-slate-900', warn && 'font-semibold text-warning')}>
                        {value ?? '—'}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

export function StatGrid({children, cols = 4}: { children: React.ReactNode; cols?: 2 | 3 | 4 }) {
    const gridCols = cols === 2 ? 'sm:grid-cols-2' : cols === 3 ? 'sm:grid-cols-3' : 'grid-cols-2 lg:grid-cols-4';
    return <div className={cn('grid gap-px bg-border', gridCols)}>{children}</div>;
}

export function Stat({label, value, hint, warn}: { label: string; value: React.ReactNode; hint?: React.ReactNode; warn?: boolean }) {
    return (
        <div className="min-w-0 bg-card px-4 py-3">
            <span className="block truncate text-[0.6875rem] font-semibold text-slate-500">{label}</span>
            <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <strong className={cn('whitespace-nowrap text-base font-bold tracking-tight tabular-nums sm:text-lg', warn ? 'text-warning' : 'text-slate-900')}>
                    {value}
                </strong>
                {hint && <span className="truncate text-[0.6875rem] tabular-nums text-slate-500">{hint}</span>}
            </div>
        </div>
    );
}

export function Note({children}: { children: React.ReactNode }) {
    return <p className="m-0 text-xs text-slate-500">{children}</p>;
}

export function formatBytes(bytes: number | null | undefined, formatNumber: (n: number, o?: Intl.NumberFormatOptions) => string) {
    if (bytes == null) return '—';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let value = bytes, unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
        value /= 1024;
        unit++;
    }
    return `${formatNumber(value, {maximumFractionDigits: unit === 0 ? 0 : 1})} ${units[unit]}`;
}

export function formatDuration(seconds: number, t: (key: string, params?: Record<string, string | number>) => string) {
    const days = Math.floor(seconds / 86400), hours = Math.floor(seconds % 86400 / 3600), minutes = Math.floor(seconds % 3600 / 60);
    return days ? t('adminInfra.common.durationDays', {days, hours}) : t('adminInfra.common.durationHours', {hours, minutes});
}
