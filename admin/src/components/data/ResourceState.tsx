'use client';
import type {ReactNode} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {EmptyState, ErrorNotice} from '@/components/data/WorkspaceState';
import {
    Button,
    Spinner,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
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

export function DataTable({headers, rows, emptyAction}: { headers: string[]; rows: ReactNode[][]; emptyAction?: ReactNode }) {
    const {t} = useI18n();
    return (
        <SystemTable
            label={t('opsShared.state.dataTable')}
            minWidthClass="min-w-[42.5rem]"
            isEmpty={!rows.length}
            empty={
                <EmptyState
                    title={t('opsShared.state.noMatchingData')}
                    detail={t('opsShared.state.noMatchingDetail')}
                    action={emptyAction}
                />
            }
        >
            <SystemTableHead>
                <tr>{headers.map(h => <SystemTableTh key={h}>{h}</SystemTableTh>)}</tr>
            </SystemTableHead>
            <SystemTableBody>
                {rows.map((row, i) => (
                    <SystemTableRow key={i}>
                        {row.map((cell, j) => <SystemTableTd key={j}>{cell}</SystemTableTd>)}
                    </SystemTableRow>
                ))}
            </SystemTableBody>
        </SystemTable>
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
    return <section aria-label={title} className="overflow-hidden rounded-panel border border-border bg-card">
        <div className="flex items-center justify-between gap-4 border-b border-border bg-[#fafafa] px-4 py-3">
            <h2 className="m-0 text-sm font-semibold text-foreground">{title}</h2>
            <Button size="sm" variant="outline" onClick={onClose}>{t('opsShared.state.closeDetail')}</Button>
        </div>
        <div className="space-y-4 p-4">{children}</div>
    </section>;
}

export const selectClass = 'h-9 min-w-0 rounded-control border-0 bg-slate-900/[0.04] px-3 text-xs font-medium text-foreground outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15';
