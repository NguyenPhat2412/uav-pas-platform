'use client';
import {displayLabel} from "@/lib/presentation";
import {type ReactNode, useEffect, useMemo, useRef, useState} from 'react';
import {
    type ColumnFiltersState,
    flexRender,
    getCoreRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    type SortingState,
    useReactTable,
    type VisibilityState
} from '@tanstack/react-table';
import {ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Rows3, Rows4, Search, SlidersHorizontal} from 'lucide-react';
import {
    Button,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {EmptyState} from "@/components/data/WorkspaceState";
import {useI18n} from '@/providers/I18nContext';
import type {TableColumn, TableFilter} from '@/types/ui';

export type {TableColumn, TableFilter};

export function DataTable<T extends { id: number }>({
                                                        data,
                                                        columns,
                                                        label,
                                                        filters = [],
                                                        actions,
                                                        emptyAction,
                                                        pageSize = 10,
                                                        toolbar,
                                                        searchLabel
                                                    }: {
    data: T[];
    columns: TableColumn<T>[];
    label: string;
    filters?: TableFilter[];
    actions?: ReactNode;
    emptyAction?: ReactNode;
    pageSize?: number;
    toolbar?: ReactNode;
    searchLabel?: string
}) {
    const {t} = useI18n();
    const [search, setSearch] = useState('');
    const [sorting, setSorting] = useState<SortingState>([]);
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const [visibility, setVisibility] = useState<VisibilityState>({});
    const [density, setDensity] = useState<'standard' | 'compact'>('compact');
    const [pagination, setPagination] = useState({pageIndex: 0, pageSize});
    // TanStack v8 exposes mutable table callbacks; this component intentionally isn't compiler-memoized.
    // eslint-disable-next-line react-hooks/incompatible-library
    const table = useReactTable({
        data,
        columns,
        state: {globalFilter: search, sorting, columnFilters, columnVisibility: visibility, pagination},
        onGlobalFilterChange: setSearch,
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        onColumnVisibilityChange: setVisibility,
        onPaginationChange: setPagination,
        getRowId: row => String(row.id),
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        globalFilterFn: 'includesString',
    });
    const count = table.getFilteredRowModel().rows.length;
    const namedColumns = table.getAllLeafColumns().filter(column => column.getCanHide());
    const headers = useMemo(() => new Map(columns.map(column => [column.id || ('accessorKey' in column ? String(column.accessorKey) : ''), typeof column.header === 'string' ? column.header : ''])), [columns]);
    const columnsMenuRef = useRef<HTMLDetailsElement>(null);
    useEffect(() => {
        const handleMouseDown = (event: MouseEvent) => {
            const el = columnsMenuRef.current;
            if (!el?.open) return;
            if (event.target instanceof Node && !el.contains(event.target)) {
                el.open = false;
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            const el = columnsMenuRef.current;
            if (event.key === 'Escape' && el?.open) {
                event.stopPropagation();
                el.open = false;
                el.querySelector('summary')?.focus();
            }
        };
        document.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleMouseDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []);
    return (
        <section className="overflow-visible bg-transparent" aria-label={label}>
            <div className="flex flex-wrap items-center gap-2 pb-3">
                <label className="relative flex min-w-[12.5rem] max-w-sm flex-1 items-center">
                    <Search size={15} className="pointer-events-none absolute left-3 text-slate-400"/>
                    <input
                        className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] pl-9 pr-3 text-[0.8125rem] text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                        aria-label={searchLabel || `${t('console.table.search')} ${label}`}
                        placeholder={`${t('console.table.search')}…`}
                        value={search}
                        onChange={event => {
                            setSearch(event.target.value);
                            table.setPageIndex(0);
                        }}
                    />
                </label>
                {filters.map(filter => (
                    <label key={filter.column} className="inline-flex items-center">
                        <span className="sr-only">{filter.label}</span>
                        <select
                            className="h-9 rounded-control border-0 bg-slate-900/[0.04] px-3 text-xs font-medium text-foreground outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                            aria-label={filter.label}
                            value={String(table.getColumn(filter.column)?.getFilterValue() || '')}
                            onChange={event => {
                                table.getColumn(filter.column)?.setFilterValue(event.target.value);
                                table.setPageIndex(0);
                            }}
                        >
                            <option value="">{filter.label}: {t('console.table.all')}</option>
                            {filter.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </select>
                    </label>
                ))}
                <button
                    type="button"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground cursor-pointer"
                    aria-pressed={density === 'compact'}
                    aria-label={density === 'standard' ? t('console.table.densityCompact') : t('console.table.densityStandard')}
                    title={density === 'standard' ? t('console.table.densityCompact') : t('console.table.densityStandard')}
                    onClick={() => setDensity(value => value === 'standard' ? 'compact' : 'standard')}
                >
                    {density === 'standard' ? <Rows4 size={15} aria-hidden="true"/> : <Rows3 size={15} aria-hidden="true"/>}
                </button>
                <details ref={columnsMenuRef} className="relative">
                    <summary
                        className="inline-flex h-9 w-9 list-none items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground cursor-pointer [&::-webkit-details-marker]:hidden"
                        aria-label={t('console.table.columns')}
                        title={t('console.table.columns')}
                    >
                        <SlidersHorizontal size={15} aria-hidden="true"/>
                    </summary>
                    <div className="absolute right-0 z-30 mt-1.5 w-48 space-y-1.5 rounded-overlay border border-border bg-card p-3 shadow-lg">
                        {namedColumns.map(column => (
                            <label key={column.id} className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="rounded-control border-border-input text-primary focus:ring-ring"
                                    checked={column.getIsVisible()}
                                    onChange={column.getToggleVisibilityHandler()}
                                />
                                {headers.get(column.id) || column.id}
                            </label>
                        ))}
                    </div>
                </details>
                {actions}
            </div>
            <SystemTable
                caption={label}
                tableClassName={density === 'standard' ? 'text-sm' : undefined}
                toolbar={toolbar}
                isEmpty={count === 0}
                empty={
                    <EmptyState
                        title={data.length ? t('console.table.noResults') : t('console.table.noData')}
                        detail={data.length ? t('console.table.changeFilter') : undefined}
                        action={
                            data.length ? (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        setSearch('');
                                        setColumnFilters([]);
                                    }}
                                >
                                    {t('console.table.clearFilters')}
                                </Button>
                            ) : emptyAction
                        }
                    />
                }
                footer={
                    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-transparent py-2.5 text-xs text-muted tabular-nums">
                        <span>
                            {pagination.pageIndex * pagination.pageSize + 1}–{Math.min((pagination.pageIndex + 1) * pagination.pageSize, count)} / {count}
                        </span>
                        <div className="flex items-center gap-2">
                            <label className="inline-flex items-center gap-1.5">
                                <span className="sr-only">{t('console.table.showing')}</span>
                                <select
                                    className="h-[1.75rem] rounded-control border border-border-input bg-card px-[0.5rem] text-[0.75rem] font-medium text-foreground"
                                    aria-label={t('console.table.rowsPerPage')}
                                    value={pagination.pageSize}
                                    onChange={event => table.setPageSize(Number(event.target.value))}
                                >
                                    {[5, 10, 20, 50].map(size => <option key={size} value={size}>{size}</option>)}
                                </select>
                            </label>
                            <Button
                                size="sm"
                                variant="ghost"
                                disabled={!table.getCanPreviousPage()}
                                aria-label={t('console.table.previous')}
                                title={t('console.table.previous')}
                                onClick={() => table.previousPage()}
                                className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                            >
                                <ChevronLeft size={14} aria-hidden="true"/>
                            </Button>
                            <span className="min-w-[3.5rem] text-center font-medium text-foreground">
                                {pagination.pageIndex + 1} / {Math.max(1, table.getPageCount())}
                            </span>
                            <Button
                                size="sm"
                                variant="ghost"
                                disabled={!table.getCanNextPage()}
                                aria-label={t('console.table.next')}
                                title={t('console.table.next')}
                                onClick={() => table.nextPage()}
                                className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                            >
                                <ChevronRight size={14} aria-hidden="true"/>
                            </Button>
                        </div>
                    </footer>
                }
            >
                <SystemTableHead>
                    {table.getHeaderGroups().map(group => (
                        <tr key={group.id}>
                            {group.headers.map(header => (
                                <SystemTableTh
                                    key={header.id}
                                    className={density === 'standard' ? 'px-4 py-3 whitespace-nowrap' : undefined}
                                    aria-sort={
                                        header.column.getIsSorted() === 'asc'
                                            ? 'ascending'
                                            : header.column.getIsSorted() === 'desc'
                                                ? 'descending'
                                                : undefined
                                    }
                                >
                                    {header.isPlaceholder ? null : header.column.getCanSort() ? (
                                        <button
                                            type="button"
                                            className="inline-flex cursor-pointer items-center gap-1 font-bold tracking-wider whitespace-nowrap uppercase text-slate-600 hover:text-slate-900"
                                            onClick={header.column.getToggleSortingHandler()}
                                            aria-label={t('console.table.sort', {column: String(header.column.columnDef.header)})}
                                        >
                                            {flexRender(header.column.columnDef.header, header.getContext())}
                                            {header.column.getIsSorted() === 'asc' ? (
                                                <ArrowUp size={13}/>
                                            ) : header.column.getIsSorted() === 'desc' ? (
                                                <ArrowDown size={13}/>
                                            ) : (
                                                <ChevronsUpDown size={13}/>
                                            )}
                                        </button>
                                    ) : (
                                        flexRender(header.column.columnDef.header, header.getContext())
                                    )}
                                </SystemTableTh>
                            ))}
                        </tr>
                    ))}
                </SystemTableHead>
                <SystemTableBody>
                    {table.getRowModel().rows.map(row => (
                        <SystemTableRow key={row.id}>
                            {row.getVisibleCells().map(cell => (
                                <SystemTableTd
                                    key={cell.id}
                                    className={density === 'standard' ? 'px-4 py-3 text-sm text-slate-700' : undefined}
                                >
                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </SystemTableTd>
                            ))}
                        </SystemTableRow>
                    ))}
                </SystemTableBody>
            </SystemTable>
        </section>
    );
}

export function options(values: (string | undefined)[]) {
    return [...new Set(values.filter((value): value is string => !!value))].sort((a, b) => a.localeCompare(b)).map(value => ({
        value,
        label: displayLabel(value) === value ? value.replaceAll('_', ' ') : displayLabel(value)
    }));
}
