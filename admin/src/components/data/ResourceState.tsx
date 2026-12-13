'use client';
import type {ReactNode} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {EmptyState, ErrorNotice} from '@/components/data/WorkspaceState';
import {Button, Spinner} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';

export {ErrorNotice};

export function ResourceState({query, children}: {
    query: { isPending: boolean; error: Error | null; refetch: () => unknown };
    children: ReactNode
}) {
    const {t} = useI18n();
    if (query.error) return <div className="space-y-3"><ErrorNotice error={query.error}/><Button variant="outline"
                                                                                                 onClick={() => void query.refetch()}>{t('opsShared.state.retry')}</Button></div>;
    if (query.isPending) return <div className="flex min-h-32 items-center justify-center"><Spinner
        label={t('opsShared.state.loadingData')}/></div>;
    return children;
}

export function DataTable({headers, rows}: { headers: string[]; rows: ReactNode[][] }) {
    const {t} = useI18n();
    if (!rows.length) {
        return (
            <div className="border-y border-border bg-transparent p-6">
                <EmptyState title={t('opsShared.state.noMatchingData')} detail={t('opsShared.state.noMatchingDetail')}/>
            </div>
        );
    }
    return (
        <div className="max-h-[calc(100dvh-280px)] overflow-auto bg-transparent" tabIndex={0} aria-label={t('opsShared.state.dataTable')}>
            <table className="w-full min-w-[680px] border-collapse bg-transparent text-left text-xs">
                <thead className="sticky top-0 z-10 border-y border-border bg-background text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>{headers.map(h => <th key={h} className="px-3 py-2 whitespace-nowrap">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                    {rows.length ? (
                        rows.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-900/[0.03] transition-colors">
                                {row.map((cell, j) => <td key={j} className="px-3 py-2 text-xs text-slate-700">{cell}</td>)}
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td colSpan={headers.length} className="px-4 py-10 text-center text-secondary">{t('opsShared.state.empty')}</td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}

export function Pagination({page, pages, onPage}: { page: number; pages?: number; onPage: (page: number) => void }) {
    const {t} = useI18n();
    if (!pages || pages <= 0) return null;
    return (
        <div className="flex items-center justify-end gap-1.5 border-t border-border/70 py-2.5 text-xs text-muted tabular-nums">
            <Button
                size="sm"
                variant="ghost"
                disabled={page === 0}
                aria-label={t('opsShared.state.previousPage')}
                title={t('opsShared.state.previousPage')}
                onClick={() => onPage(page - 1)}
                className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
            >
                <ChevronLeft size={14} aria-hidden="true"/>
            </Button>
            <span className="min-w-[3.5rem] text-center font-medium text-foreground">{page + 1} / {pages}</span>
            <Button
                size="sm"
                variant="ghost"
                disabled={page + 1 >= pages}
                aria-label={t('opsShared.state.nextPage')}
                title={t('opsShared.state.nextPage')}
                onClick={() => onPage(page + 1)}
                className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
            >
                <ChevronRight size={14} aria-hidden="true"/>
            </Button>
        </div>
    );
}

export function Detail({title, onClose, children}: { title: string; onClose: () => void; children: ReactNode }) {
    const {t} = useI18n();
    return <section aria-label={title} className="space-y-4 rounded-panel border border-blue-200 bg-blue-50/30 p-5">
        <div className="flex items-center justify-between gap-4"><h2 className="text-lg font-semibold">{title}</h2>
            <Button size="sm" variant="outline" onClick={onClose}>{t('opsShared.state.closeDetail')}</Button></div>
        {children}</section>;
}

export const selectClass = 'h-9 min-w-0 rounded-control border border-border-input bg-transparent px-3 text-sm focus:bg-background';
