'use client';

import Link from 'next/link';
import {useMemo} from 'react';
import type {ReactNode} from 'react';
import {ChevronRight, History} from 'lucide-react';
import type {SidebarRouteItem} from '@/types/ui';
import {parseRecentPages} from '@/lib/recent-pages';
import {useBrowserStorage} from '@/hooks/useBrowserStorage';
import {useAuth} from '@/providers/AuthContext';
import {cn} from '@/lib/utils';

const LIST_SIZE = 5;

/**
 * Portal home header in the spirit of a cloud console: one question and a large page search whose
 * empty state lists the pages this browser opened last, followed by an optional 3-column live strip.
 */
export function PortalHomeHero<G extends string>({
    question,
    routes,
    recentKey,
    homeHref,
    labelOf,
    groupOf,
    recentTitle,
    recentEmpty,
    banner,
    children,
}: {
    question: string;
    placeholder?: string;
    routes: readonly SidebarRouteItem<G>[];
    recentKey: string;
    homeHref: string;
    labelOf: (item: SidebarRouteItem<G>) => string;
    groupOf: (item: SidebarRouteItem<G>) => string;
    recentTitle?: string;
    recentEmpty?: string;
    /** Full-width block between the heading and the columns (e.g. today's weather). */
    banner?: ReactNode;
    children?: ReactNode;
}) {
    const {can, permissionsReady} = useAuth();
    // The list lives in this browser's storage, which the server cannot see (null until hydrated).
    const recentRaw = useBrowserStorage(recentKey);
    const recent = useMemo(() => parseRecentPages(recentRaw).filter(href => href !== homeHref), [recentRaw, homeHref]);

    const allowed = useMemo(
        () => routes.filter(item => !item.permission || (permissionsReady && can(item.permission))),
        [routes, can, permissionsReady],
    );
    const byHref = new Map(allowed.map(item => [item.href, item]));
    const recentRoutes = recent.map(href => byHref.get(href)).filter(item => item !== undefined).slice(0, LIST_SIZE);

    return (
        <div className="w-full space-y-[1rem]">
            <h1 className="m-0 text-[0.9375rem] font-semibold tracking-tight text-foreground">{question}</h1>

            {banner && <div className="w-full">{banner}</div>}

            {(children || recentTitle) && (
                <div className="grid w-full grid-cols-1 gap-[0.75rem] lg:grid-cols-3">
                    {children}
                    {recentTitle && (
                        <PortalHomeColumn title={recentTitle} empty={recentEmpty ?? '—'}>
                            {recentRoutes.map(item => (
                                <PortalHomeRow
                                    key={item.href}
                                    href={item.href}
                                    icon={<History size={15} className="text-muted"/>}
                                    label={
                                        <>
                                            <span className="text-muted">{groupOf(item)} / </span>
                                            {labelOf(item)}
                                        </>
                                    }
                                />
                            ))}
                        </PortalHomeColumn>
                    )}
                </div>
            )}
        </div>
    );
}

export function PortalHomeColumn({title, count, href, empty, children}: {
    title: string;
    count?: number;
    href?: string;
    empty: string;
    children: ReactNode[];
}) {
    const heading = (
        <>
            <span className="truncate">{title}</span>
            {count !== undefined && (
                <span className="rounded-badge bg-slate-900/[0.05] px-2 py-0.5 text-[0.6875rem] font-semibold tabular-nums text-foreground">
                    {count}
                </span>
            )}
            {href && <ChevronRight size={14} className="ml-auto shrink-0 text-muted" aria-hidden="true"/>}
        </>
    );
    return (
        <section className="flex min-w-0 flex-col overflow-hidden rounded-panel border border-border bg-card">
            <h2 className="m-0 border-b border-border bg-[#fafafa] px-4 py-2.5 text-[0.8125rem] font-semibold text-foreground">
                {href ? (
                    <Link href={href} className="flex w-full items-center gap-2 transition-colors hover:text-primary">
                        {heading}
                    </Link>
                ) : (
                    <span className="flex w-full items-center gap-2">{heading}</span>
                )}
            </h2>
            {children.length ? (
                <ul className="m-0 list-none divide-y divide-border/70 p-0">{children}</ul>
            ) : (
                <p className="m-0 px-4 py-4 text-xs text-muted">{empty}</p>
            )}
        </section>
    );
}

export function PortalHomeRow({href, icon, label, meta}: {
    href: string;
    icon: ReactNode;
    label: ReactNode;
    meta?: string;
}) {
    return (
        <li>
            <Link
                href={href}
                className={cn('group flex items-center gap-3 px-4 py-2.5 text-[0.8125rem] text-foreground transition-colors hover:bg-[#fafafa] hover:text-primary')}
            >
                <span className="shrink-0" aria-hidden="true">
                    {icon}
                </span>
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {meta && <span className="shrink-0 text-xs tabular-nums text-muted">{meta}</span>}
                <ChevronRight size={15} aria-hidden="true" className="shrink-0 text-slate-300 transition-colors group-hover:text-primary"/>
            </Link>
        </li>
    );
}
