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
 * Which sidebar groups are unfolded. The user's own clicks are kept per browser; the group of the
 * page being opened always unfolds so the current page stays visible, without being stored.
 */
export function useFoldedNavGroups(storageKey: string, activeGroup?: string) {
    const raw = useBrowserStorage(storageKey);
    const saved = useMemo(() => parseOpenGroups(raw), [raw]);
    // Clicks on this page win over the forced-open active group; a new page starts from what is stored.
    const [clicked, setClicked] = useState<Record<string, boolean>>({});
    const [clickedFor, setClickedFor] = useState(activeGroup);
    if (clickedFor !== activeGroup) {
        setClickedFor(activeGroup);
        setClicked({});
    }
    const openGroups = {...saved, ...(activeGroup ? {[activeGroup]: true} : {}), ...clicked};
    const toggleGroup = (group: string) => {
        const expand = !openGroups[group];
        setClicked(prev => ({...prev, [group]: expand}));
        // When storage refuses the write, the click still applies for this visit through `clicked`.
        writeBrowserStorage(storageKey, JSON.stringify({...saved, [group]: expand}));
    };
    return {openGroups, toggleGroup};
}

/** Link style for a page inside a folding group; the focus ring is drawn inside because the list clips. */
export function foldedLinkClass(active: boolean) {
    return cn('block truncate rounded-control px-[0.625rem] py-[0.375rem] text-[0.8125rem] leading-[1.25rem] outline-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/70',
        active ? 'bg-white/15 font-semibold text-white' : 'text-white/85 hover:bg-white/10 hover:text-white');
}

/** A sidebar group shown as one row with an icon and chevron; its pages unfold underneath. */
export function FoldingNavGroup({id, label, icon: Icon, expanded, active, onToggle, children}: {
    id: string; label: string; icon: LucideIcon; expanded: boolean; active: boolean; onToggle: () => void; children: ReactNode;
}) {
    return <div>
        <button type="button" onClick={onToggle} aria-expanded={expanded} aria-controls={id} title={label}
                className={cn('flex w-full items-center gap-[0.625rem] rounded-control px-[0.625rem] py-[0.375rem] text-left text-[0.8125rem] leading-[1.25rem] outline-none transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/70',
                    active && !expanded ? 'bg-white/15 font-semibold text-white' : active ? 'font-semibold text-white' : 'font-medium text-white/90')}>
            <Icon size={15} className="shrink-0 text-white/75" aria-hidden="true"/>
            <span className="min-w-0 flex-1 truncate">{label}</span>
            <ChevronRight size={13} aria-hidden="true" className={cn('shrink-0 text-white/60 transition-transform duration-200', expanded && 'rotate-90')}/>
        </button>
        <div id={id} inert={!expanded}
             className={cn('grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none', expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
            {/* overflow-hidden lets the list fold to zero height. */}
            <ul className="m-0 ml-[1rem] min-h-0 list-none space-y-[0.125rem] overflow-hidden border-l border-white/15 py-[0.125rem] pl-[0.5rem]">{children}</ul>
        </div>
    </div>;
}
