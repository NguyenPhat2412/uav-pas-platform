import React, {type HTMLAttributes, type ReactNode, type TdHTMLAttributes, type ThHTMLAttributes} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {cn} from '@/lib/utils';

export type SystemTableAlign = 'left' | 'right' | 'center';

export const SYSTEM_TABLE_SHELL_CLASS = 'min-w-0 w-full overflow-hidden rounded-panel border border-border bg-card';
export const SYSTEM_TABLE_MAX_HEIGHT_CLASS = 'max-h-none';
export const SYSTEM_TABLE_CLASS = 'w-full border-collapse bg-transparent text-left text-xs';
export const SYSTEM_TABLE_HEAD_CLASS =
    'sticky top-0 z-10 border-b border-border bg-[#fafafa] text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600';
export const SYSTEM_TABLE_TH_CLASS = 'px-3 py-2 whitespace-nowrap';
export const SYSTEM_TABLE_BODY_CLASS = 'divide-y divide-border/70';
export const SYSTEM_TABLE_ROW_CLASS = 'transition-colors hover:bg-slate-900/[0.03]';
export const SYSTEM_TABLE_TD_CLASS = 'px-3 py-2 text-xs text-slate-700 align-middle';

export const SYSTEM_TABLE_TR = SYSTEM_TABLE_ROW_CLASS;
export const SYSTEM_TABLE_TD = SYSTEM_TABLE_TD_CLASS;
export const SYSTEM_TABLE_TH = SYSTEM_TABLE_TH_CLASS;

const ALIGN_CLASS: Record<SystemTableAlign, string> = {
    left: 'text-left',
    right: 'text-right',
    center: 'text-center',
};

export interface SystemTableProps {
    label?: string;
    caption?: string;
    maxHeightClass?: string;
    minWidthClass?: string;
    fixedLayout?: boolean;
    borderless?: boolean;
    className?: string;
    tableClassName?: string;
    toolbar?: ReactNode;
    footer?: ReactNode;
    isEmpty?: boolean;
    empty?: ReactNode;
    tabIndex?: number;
    children: ReactNode;
}

export function SystemTable({
    label,
    caption,
    maxHeightClass = SYSTEM_TABLE_MAX_HEIGHT_CLASS,
    minWidthClass,
    fixedLayout = false,
    borderless = false,
    className,
    tableClassName,
    toolbar,
    footer,
    isEmpty = false,
    empty,
    tabIndex,
    children,
}: SystemTableProps) {
    const showEmpty = isEmpty && empty !== undefined;
    const resolvedTabIndex = tabIndex ?? (label ? 0 : undefined);

    const scrollViewportClass = cn(
        'w-full overflow-x-auto',
        maxHeightClass === 'max-h-none' || !maxHeightClass
            ? 'max-h-none overflow-y-visible'
            : cn('overflow-y-auto', maxHeightClass),
    );

    const tableElement = (
        <table
            aria-label={!caption ? label : undefined}
            className={cn(
                SYSTEM_TABLE_CLASS,
                fixedLayout && 'table-fixed',
                minWidthClass,
                tableClassName,
            )}
        >
            {caption ? <caption className="sr-only">{caption}</caption> : null}
            {children}
        </table>
    );

    const tableRegion = showEmpty ? (
        empty
    ) : borderless ? (
        <div
            className={cn('min-w-0 bg-card', scrollViewportClass, className)}
            tabIndex={resolvedTabIndex}
            aria-label={!toolbar && !footer ? label : undefined}
        >
            {tableElement}
        </div>
    ) : (
        <div className={cn(SYSTEM_TABLE_SHELL_CLASS, className)}>
            <div
                className={scrollViewportClass}
                tabIndex={resolvedTabIndex}
                aria-label={!toolbar && !footer ? label : undefined}
            >
                {tableElement}
            </div>
        </div>
    );

    if (!toolbar && !footer) {
        return tableRegion;
    }

    return (
        <div className="min-w-0 w-full" aria-label={label}>
            {toolbar}
            {tableRegion}
            {!showEmpty ? footer : null}
        </div>
    );
}

export const SystemTableHead = React.forwardRef<HTMLTableSectionElement, HTMLAttributes<HTMLTableSectionElement>>(
    ({className, ...props}, ref) => (
        <thead
            ref={ref}
            className={cn(SYSTEM_TABLE_HEAD_CLASS, className)}
            {...props}
        />
    ),
);
SystemTableHead.displayName = 'SystemTableHead';

export interface SystemTableThProps extends ThHTMLAttributes<HTMLTableCellElement> {
    align?: SystemTableAlign;
}

export const SystemTableTh = React.forwardRef<HTMLTableCellElement, SystemTableThProps>(
    ({align, scope = 'col', className, ...props}, ref) => (
        <th
            ref={ref}
            scope={scope}
            className={cn(SYSTEM_TABLE_TH_CLASS, align && ALIGN_CLASS[align], className)}
            {...props}
        />
    ),
);
SystemTableTh.displayName = 'SystemTableTh';

export const SystemTableBody = React.forwardRef<HTMLTableSectionElement, HTMLAttributes<HTMLTableSectionElement>>(
    ({className, ...props}, ref) => (
        <tbody ref={ref} className={cn(SYSTEM_TABLE_BODY_CLASS, className)} {...props} />
    ),
);
SystemTableBody.displayName = 'SystemTableBody';

export const SystemTableRow = React.forwardRef<HTMLTableRowElement, HTMLAttributes<HTMLTableRowElement>>(
    ({className, ...props}, ref) => (
        <tr
            ref={ref}
            className={cn(SYSTEM_TABLE_ROW_CLASS, className)}
            {...props}
        />
    ),
);
SystemTableRow.displayName = 'SystemTableRow';

export interface SystemTableTdProps extends TdHTMLAttributes<HTMLTableCellElement> {
    align?: SystemTableAlign;
}

export const SystemTableTd = React.forwardRef<HTMLTableCellElement, SystemTableTdProps>(
    ({align, className, ...props}, ref) => (
        <td
            ref={ref}
            className={cn(SYSTEM_TABLE_TD_CLASS, align && ALIGN_CLASS[align], className)}
            {...props}
        />
    ),
);
SystemTableTd.displayName = 'SystemTableTd';

export interface SystemTablePaginationProps {
    pageIndex: number;
    pageCount: number;
    pageSize: number;
    totalCount: number;
    visibleCount?: number;
    pageSizeOptions?: readonly number[];
    onPageChange: (nextPageIndex: number) => void;
    onPageSizeChange?: (nextPageSize: number) => void;
    statusSuffix?: string;
    labels?: {
        showing?: string;
        rowsPerPage?: string;
        previous?: string;
        next?: string;
    };
}

export function SystemTablePagination({
    pageIndex,
    pageCount,
    pageSize,
    totalCount,
    visibleCount,
    pageSizeOptions = [5, 10, 20, 50],
    onPageChange,
    onPageSizeChange,
    statusSuffix,
    labels,
}: SystemTablePaginationProps) {
    if (totalCount <= 0) return null;
    const safePageCount = Math.max(1, pageCount);
    const safePageIndex = Math.min(Math.max(0, pageIndex), safePageCount - 1);
    const start = safePageIndex * pageSize + 1;
    const end = visibleCount !== undefined
        ? Math.min(safePageIndex * pageSize + visibleCount, totalCount)
        : Math.min((safePageIndex + 1) * pageSize, totalCount);
    const prevLabel = labels?.previous ?? 'Previous page';
    const nextLabel = labels?.next ?? 'Next page';
    const rowsLabel = labels?.rowsPerPage ?? 'Rows per page';
    const showingLabel = labels?.showing ?? 'Showing';

    return (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-transparent py-2.5 text-xs text-muted tabular-nums">
            <span role="status">
                {start}–{end} / {totalCount}
                {statusSuffix ? statusSuffix : null}
            </span>
            <div className="flex items-center gap-2">
                {onPageSizeChange && (
                    <label className="inline-flex items-center gap-1.5">
                        <span className="sr-only">{showingLabel}</span>
                        <select
                            className="h-[1.75rem] rounded-control border border-border-input bg-card px-[0.5rem] text-[0.75rem] font-medium text-foreground"
                            aria-label={rowsLabel}
                            value={pageSize}
                            onChange={event => onPageSizeChange(Number(event.target.value))}
                        >
                            {pageSizeOptions.map(size => <option key={size} value={size}>{size}</option>)}
                        </select>
                    </label>
                )}
                <button
                    type="button"
                    disabled={safePageIndex <= 0}
                    aria-label={prevLabel}
                    title={prevLabel}
                    onClick={() => onPageChange(safePageIndex - 1)}
                    className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                    <ChevronLeft size={14} aria-hidden="true"/>
                </button>
                <span className="min-w-[3.5rem] text-center font-medium text-foreground">
                    {safePageIndex + 1} / {safePageCount}
                </span>
                <button
                    type="button"
                    disabled={safePageIndex + 1 >= safePageCount}
                    aria-label={nextLabel}
                    title={nextLabel}
                    onClick={() => onPageChange(safePageIndex + 1)}
                    className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                    <ChevronRight size={14} aria-hidden="true"/>
                </button>
            </div>
        </footer>
    );
}
