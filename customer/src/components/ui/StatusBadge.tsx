import {displayLabel} from '@/lib/presentation';
import {cn} from '@/lib/utils';

const solidDark = {badge: 'bg-zinc-900 text-white border-zinc-900', dot: 'bg-white'};
const neutralActive = {badge: 'bg-zinc-100 text-zinc-900 border-zinc-200', dot: 'bg-zinc-900'};
const subtleWarn = {badge: 'bg-stone-100 text-stone-800 border-stone-200', dot: 'bg-amber-600'};
const subtleDanger = {badge: 'bg-zinc-50 text-zinc-900 border-zinc-200', dot: 'bg-danger'};
const mutedTone = {badge: 'bg-zinc-100/70 text-zinc-500 border-zinc-200', dot: 'bg-zinc-400'};

const tones: Record<string, { badge: string; dot: string }> = {
    AVAILABLE: neutralActive,
    ACTIVE: neutralActive,
    ONLINE: neutralActive,
    DELIVERED: neutralActive,
    REVIEWED: solidDark,
    COMPLETED: neutralActive,
    ACCEPTED: neutralActive,
    SCHEDULED: neutralActive,
    CONFIRMED: neutralActive,
    APPROVED: neutralActive,
    VERIFIED: solidDark,
    RUNNING: neutralActive,
    TAKEOFF: neutralActive,
    MISSION: neutralActive,
    IN_FLIGHT: solidDark,
    IN_PROGRESS: neutralActive,
    READY: neutralActive,
    RESERVED: subtleWarn,
    RESOURCE_RESERVED: subtleWarn,
    MAINTENANCE: subtleWarn,
    PENDING_DISPATCH: subtleWarn,
    PENDING_PROVIDER: subtleWarn,
    PENDING_CONFIRMATION: subtleWarn,
    PENDING_REVIEW: subtleWarn,
    PENDING: subtleWarn,
    WARNING: subtleWarn,
    DUE_SOON: subtleWarn,
    HOLD: subtleWarn,
    RETURN_TO_HOME: subtleWarn,
    LANDING: subtleWarn,
    FAILSAFE_RTH: subtleWarn,
    OFFLINE: subtleDanger,
    SUSPENDED: subtleDanger,
    LOCKED: subtleDanger,
    FAILED: subtleDanger,
    ERROR: subtleDanger,
    OVERDUE: subtleDanger,
    REVOKED: subtleDanger,
    EMERGENCY_LANDED: subtleDanger,
    CANCELLED: mutedTone,
    REJECTED: mutedTone,
    EXPIRED: mutedTone,
    ABORTED: mutedTone,
    LANDED: mutedTone,
    DRAFT: mutedTone,
};

const defaultTone = mutedTone;

export function StatusBadge({
    status,
    label,
    className,
}: {
    status?: string;
    label?: string;
    className?: string;
}) {
    const normalized = (status || 'UNKNOWN').toUpperCase();
    const tone = tones[normalized] || defaultTone;
    return (
        <span
            data-status={status}
            className={cn(
                'inline-flex shrink-0 items-center gap-[0.375rem] whitespace-nowrap rounded-badge border px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold leading-[1rem]',
                tone.badge,
                className,
            )}
        >
            <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', tone.dot)} aria-hidden="true" />
            {label || displayLabel(status || normalized)}
        </span>
    );
}
