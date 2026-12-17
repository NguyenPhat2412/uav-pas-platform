import React, {type HTMLAttributes, type ReactNode, type TdHTMLAttributes, type ThHTMLAttributes} from 'react';
import {cn} from '@/lib/utils';

export type SystemTableAlign = 'left' | 'right' | 'center';

export const SYSTEM_TABLE_SHELL_CLASS = 'overflow-auto rounded-panel border border-border bg-card';
export const SYSTEM_TABLE_MAX_HEIGHT_CLASS = 'max-h-[calc(100dvh-17.5rem)]';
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

    const tableRegion = showEmpty ? (
        empty
    ) : (
        <div
            className={cn(
                borderless ? 'overflow-auto bg-card' : SYSTEM_TABLE_SHELL_CLASS,
                maxHeightClass,
                className,
            )}
            tabIndex={resolvedTabIndex}
            aria-label={!toolbar && !footer ? label : undefined}
        >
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
        </div>
    );

    if (!toolbar && !footer) {
        return tableRegion;
    }

    return (
        <div className="w-full" aria-label={label}>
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
