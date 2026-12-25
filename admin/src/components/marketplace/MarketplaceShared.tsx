'use client';

import type {ReactNode} from 'react';
import {ChevronLeft, ChevronRight, Inbox, RefreshCw, RotateCcw} from 'lucide-react';
import {Alert, Button} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {readableErrorText} from '@/lib/api';

export function MarketplaceCardListSkeleton({rows = 3}: { rows?: number }) {
    const {t} = useI18n();
    return (
        <div role="status" aria-busy="true" aria-label={t('opsShared.state.loadingData')} className="divide-y divide-border">
            <span className="sr-only">{t('opsShared.state.loadingData')}</span>
            {Array.from({length: rows}).map((_, idx) => (
                <div key={idx} className="space-y-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-2">
                            <div className="h-5 w-52 animate-pulse rounded-control bg-slate-100"/>
                            <div className="h-3.5 w-72 max-w-full animate-pulse rounded-control bg-slate-100"/>
                        </div>
                        <div className="h-6 w-24 animate-pulse rounded-control bg-slate-100"/>
                    </div>
                    <div className="h-12 w-full animate-pulse rounded-panel bg-slate-100"/>
                </div>
            ))}
        </div>
    );
}

export function MarketplaceErrorPanel({
    message,
    error,
    onRetry,
}: {
    message: string;
    error?: unknown;
    onRetry: () => void;
}) {
    const {t} = useI18n();
    const detail = error instanceof Error && error.message ? readableErrorText(error.message) : message;
    return (
        <div className="space-y-3 p-5" role="alert">
            <Alert variant="error" className="text-xs">
                {detail}
            </Alert>
            <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onRetry}
                leftIcon={<RefreshCw size={14} aria-hidden="true"/>}
                className="whitespace-nowrap"
            >
                {t('adminCommerce.marketplace.retry')}
            </Button>
        </div>
    );
}

export function MarketplaceEmptyPanel({
    icon,
    title,
    detail,
    hasFilter,
    onClearFilter,
}: {
    icon?: ReactNode;
    title: string;
    detail: string;
    hasFilter?: boolean;
    onClearFilter?: () => void;
    onRefresh?: () => void;
}) {
    const {t} = useI18n();
    return (
        <div role="status" className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--uav-color-primary-light)] text-primary">
                {icon ?? <Inbox size={20} aria-hidden="true"/>}
            </div>
            <h3 className="m-0 text-sm font-semibold text-on-surface">{title}</h3>
            <p className="m-0 max-w-md text-xs text-muted">{detail}</p>
            {hasFilter && onClearFilter ? (
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onClearFilter}
                    leftIcon={<RotateCcw size={14} aria-hidden="true"/>}
                    className="mt-2 whitespace-nowrap"
                >
                    {t('adminCommerce.marketplace.clearFilter')}
                </Button>
            ) : null}
        </div>
    );
}

export function MarketplaceStatusTabs<T extends string>({
    ariaLabel,
    value,
    items,
    onChange,
}: {
    ariaLabel: string;
    value: T;
    items: { value: T; label: string; icon?: ReactNode }[];
    onChange: (next: T) => void;
}) {
    return (
        <div className="max-w-full overflow-x-auto pb-0.5">
            <div role="tablist" aria-label={ariaLabel} className="inline-flex flex-nowrap gap-1">
                {items.map(item => {
                    const selected = item.value === value;
                    return (
                        <button
                            key={item.value || 'ALL'}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => onChange(item.value)}
                            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors"
                        >
                            {item.icon}
                            <span>{item.label}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export function MarketplacePagination({
    page,
    size = 20,
    totalElements = 0,
    onPageChange,
}: {
    page: number;
    size?: number;
    totalElements?: number;
    onPageChange: (nextPage: number) => void;
}) {
    const {t} = useI18n();
    const totalPages = Math.max(1, Math.ceil(totalElements / Math.max(1, size)));
    if (totalElements === 0 && page === 0) return null;
    const from = Math.min(totalElements, page * size + 1);
    const to = Math.min(totalElements, (page + 1) * size);

    return (
        <div className="flex items-center justify-between gap-3 border-t border-border/70 py-2.5 text-xs text-muted tabular-nums">
            <span className="whitespace-nowrap">
                {from}–{to} / {totalElements}
            </span>
            <div className="flex items-center gap-1.5">
                <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={page <= 0}
                    aria-label={t('adminCommerce.marketplace.prevPage')}
                    title={t('adminCommerce.marketplace.prevPage')}
                    onClick={() => onPageChange(page - 1)}
                    className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                >
                    <ChevronLeft size={14} aria-hidden="true"/>
                </Button>
                <span className="min-w-[3.5rem] text-center font-medium text-foreground">
                    {page + 1} / {totalPages}
                </span>
                <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={page + 1 >= totalPages}
                    aria-label={t('adminCommerce.marketplace.nextPage')}
                    title={t('adminCommerce.marketplace.nextPage')}
                    onClick={() => onPageChange(page + 1)}
                    className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                >
                    <ChevronRight size={14} aria-hidden="true"/>
                </Button>
            </div>
        </div>
    );
}
