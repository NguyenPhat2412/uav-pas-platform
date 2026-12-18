'use client';

import {useMemo, useState} from 'react';
import {useBrowserStorage, writeBrowserStorage} from '@/hooks/useBrowserStorage';
import type {ReactNode} from 'react';
import type {LucideIcon} from 'lucide-react';
import {ChevronRight} from 'lucide-react';
import {cn} from '@/lib/utils';

function parseOpenGroups(raw: string | null): Record<string, boolean> {
    try {
        const parsed: unknown = JSON.parse(raw ?? '{}');
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, boolean> : {};
    } catch {
        return {};
    }
}

/**
 * Which sidebar groups (and optional Level-2 sub-groups) are unfolded. The user's own clicks are kept
 * per browser; the group/sub-group of the active page always unfolds so the current page stays visible.
 */
export function useFoldedNavGroups(storageKey: string, activeGroup?: string, activeSubGroup?: string) {
    const raw = useBrowserStorage(storageKey);
    const saved = useMemo(() => parseOpenGroups(raw), [raw]);
    const activeSignature = `${activeGroup ?? ''}::${activeSubGroup ?? ''}`;
    // Clicks on this page win over the forced-open active group; a new page starts from what is stored.
    const [clicked, setClicked] = useState<Record<string, boolean>>({});
    const [clickedFor, setClickedFor] = useState(activeSignature);
    if (clickedFor !== activeSignature) {
        setClickedFor(activeSignature);
        setClicked({});
    }
    const openGroups = {
        ...saved,
        ...(activeGroup ? {[activeGroup]: true} : {}),
        ...(activeSubGroup ? {[activeSubGroup]: true} : {}),
        ...clicked,
    };
    const toggleGroup = (group: string) => {
        const expand = !openGroups[group];
        setClicked(prev => ({...prev, [group]: expand}));
        // When storage refuses the write, the click still applies for this visit through `clicked`.
        writeBrowserStorage(storageKey, JSON.stringify({...saved, ...clicked, [group]: expand}));
    };
    return {openGroups, toggleGroup};
}

/** Link style for a page inside a folding group; the focus ring is drawn inside because the list clips. */
export function foldedLinkClass(active: boolean) {
    return cn('block truncate rounded-control px-[0.625rem] py-[0.375rem] text-[0.8125rem] leading-[1.25rem] outline-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary/60',
        active ? 'bg-primary/10 font-semibold text-primary' : 'text-slate-600 hover:bg-slate-900/[0.05] hover:text-foreground');
}

/** Link style for a Level-3 leaf page nested inside a Level-2 sub-group. */
export function foldedSubLinkClass(active: boolean) {
    return cn('block truncate rounded-control px-[0.5rem] py-[0.25rem] text-[0.75rem] leading-[1.25rem] outline-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary/60',
        active ? 'bg-primary/10 font-semibold text-primary' : 'text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground');
}

/** A sidebar group shown as one row with an icon and chevron; its pages unfold underneath. */
export function FoldingNavGroup({id, label, icon: Icon, expanded, active, onToggle, children}: {
    id: string; label: string; icon: LucideIcon; expanded: boolean; active: boolean; onToggle: () => void; children: ReactNode;
}) {
    return <div>
        <button type="button" onClick={onToggle} aria-expanded={expanded} aria-controls={id} title={label}
                className={cn('flex w-full items-center gap-[0.625rem] rounded-control px-[0.625rem] py-[0.375rem] text-left text-[0.8125rem] leading-[1.25rem] outline-none transition-colors hover:bg-slate-900/[0.05] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary/60',
                    active && !expanded ? 'bg-primary/10 font-semibold text-primary' : active ? 'font-semibold text-foreground' : 'font-medium text-slate-600 hover:text-foreground')}>
            <Icon size={15} className={cn('shrink-0', active ? 'text-primary' : 'text-slate-400')} aria-hidden="true"/>
            <span className="min-w-0 flex-1 truncate">{label}</span>
            <ChevronRight size={13} aria-hidden="true" className={cn('shrink-0 text-slate-400 transition-transform duration-200', expanded && 'rotate-90')}/>
        </button>
        <div id={id} inert={!expanded}
             className={cn('grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none', expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
            {/* overflow-hidden lets the list fold to zero height. */}
            <ul className="m-0 ml-[1rem] min-h-0 list-none space-y-[0.125rem] overflow-hidden border-l border-border py-[0.125rem] pl-[0.5rem]">{children}</ul>
        </div>
    </div>;
}

/** Level-2 collapsible sub-group inside a dense Level-1 group (3-level hybrid tree). */
export function FoldingSubNavGroup({id, label, icon: Icon, count, badge, expanded, active, onToggle, children}: {
    id: string;
    label: string;
    icon: LucideIcon;
    count?: number;
    badge?: ReactNode;
    expanded: boolean;
    active: boolean;
    onToggle: () => void;
    children: ReactNode;
}) {
    return <li className="pt-[0.125rem]">
        <button type="button" onClick={onToggle} aria-expanded={expanded} aria-controls={id} title={label}
                className={cn('flex w-full items-center gap-[0.5rem] rounded-control px-[0.5rem] py-[0.25rem] text-left text-[0.75rem] leading-[1.25rem] outline-none transition-colors hover:bg-slate-900/[0.05] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary/60',
                    active && !expanded ? 'bg-primary/10 font-semibold text-primary' : active ? 'font-semibold text-foreground' : 'font-medium text-slate-500 hover:text-foreground')}>
            <Icon size={13} className={cn('shrink-0 transition-colors', active ? 'text-primary' : 'text-slate-400')} aria-hidden="true"/>
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {badge ?? (!expanded && count !== undefined ? (
                <span className="shrink-0 rounded-full bg-slate-900/[0.06] px-[0.375rem] text-[0.625rem] font-semibold leading-[1rem] text-slate-600">
                    {count}
                </span>
            ) : null)}
            <ChevronRight size={12} aria-hidden="true" className={cn('shrink-0 text-slate-400 transition-transform duration-200', expanded && 'rotate-90')}/>
        </button>
        <div id={id} inert={!expanded}
             className={cn('grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none', expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
            <ul className="m-0 ml-[0.625rem] min-h-0 list-none space-y-[0.125rem] overflow-hidden border-l border-border py-[0.125rem] pl-[0.5rem]">{children}</ul>
        </div>
    </li>;
}
