'use client';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {Button} from "@/components/ui";
import {useI18n} from '@/providers/I18nContext';

export function Pagination({page, totalPages, total, onChange}: {
    page: number;
    totalPages: number;
    total: number;
    onChange: (page: number) => void
}) {
    const {t} = useI18n();
    if (!total && !page) return null;
    const pages = Math.max(1, totalPages);
    return (
        <div className="flex items-center justify-between gap-3 border-t border-border/70 bg-transparent py-2.5 text-xs text-muted tabular-nums">
            <span className="whitespace-nowrap">{t('opsShared.state.paginationSummary', {total, page: totalPages ? page + 1 : 0, pages: totalPages})}</span>
            <div className="flex items-center gap-1.5">
                <Button
                    variant="ghost"
                    size="sm"
                    disabled={page === 0}
                    aria-label={t('opsShared.state.previousPage')}
                    title={t('opsShared.state.previousPage')}
                    onClick={() => onChange(page - 1)}
                    className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                >
                    <ChevronLeft size={14} aria-hidden="true"/>
                </Button>
                <span className="min-w-[3.5rem] text-center font-medium text-foreground">
                    {page + 1} / {pages}
                </span>
                <Button
                    variant="ghost"
                    size="sm"
                    disabled={page + 1 >= pages}
                    aria-label={t('opsShared.state.nextPage')}
                    title={t('opsShared.state.nextPage')}
                    onClick={() => onChange(page + 1)}
                    className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                >
                    <ChevronRight size={14} aria-hidden="true"/>
                </Button>
            </div>
        </div>
    );
}
