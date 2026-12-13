import type {ReactNode} from 'react';
import type {Tone} from '@/types';
import {cn} from '@/lib/utils';

const iconTones: Record<Tone, string> = {
    blue: 'bg-slate-100 text-slate-700 border-border',
    red: 'bg-primary/10 text-primary border-primary/20',
    amber: 'bg-amber-50 text-warning border-amber-200',
    slate: 'bg-slate-100 text-slate-700 border-border',
};

/**
 * One metric cell: crisp flat hairline card following the unified Operations rem scale.
 */
export function KpiCard({label, value, meta, icon, tone = 'slate'}: {
    label: string;
    value?: number | string;
    meta?: string;
    icon?: ReactNode;
    tone?: Tone
}) {
    return (
        <article className="flex items-start gap-[0.75rem] rounded-panel border border-border bg-card p-[1rem]">
            {icon && <div className={cn('flex h-[2.125rem] w-[2.125rem] shrink-0 items-center justify-center rounded-control border', iconTones[tone])}>
                {icon}
            </div>}
            <div className="min-w-0 flex-1">
                <span className="block text-[0.75rem] font-medium text-muted">{label}</span>
                <strong className="mt-[0.25rem] block text-[1.375rem] font-semibold tabular-nums leading-tight tracking-tight text-foreground">{value ?? '—'}</strong>
                {meta && <small className="mt-[0.125rem] block text-[0.75rem] text-muted">{meta}</small>}
            </div>
        </article>
    );
}

/** Uniform metric grid with crisp rem rhythm across Operations pages. */
export function MetricStrip({children, className}: { children: ReactNode; className?: string }) {
    return (
        <div className={cn('grid grid-cols-1 gap-[0.75rem] sm:grid-cols-2 xl:grid-cols-4', className)}>
            {children}
        </div>
    );
}
