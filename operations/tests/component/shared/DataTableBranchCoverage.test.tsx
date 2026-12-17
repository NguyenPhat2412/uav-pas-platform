// @vitest-environment jsdom
import React from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {DataTable, options, type TableColumn} from '@/components/data/DataTable';
import {Drawer, Metadata, Tabs} from '@/components/data/Drawer';

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
    }),
}));

interface RowItem {
    id: number;
    name: string;
    status: string;
}

const rows: RowItem[] = Array.from({length: 7}, (_, i) => ({
    id: i + 1,
    name: `Item ${i + 1}`,
    status: i % 2 === 0 ? 'ACTIVE' : 'PAUSED',
}));

const columns: TableColumn<RowItem>[] = [
    {accessorKey: 'name', header: 'Name'},
    {id: 'custom', accessorFn: (r: RowItem) => r.status, header: () => <span>StatusHdr</span>, enableSorting: false},
    {accessorKey: 'status', header: 'Status'},
];

describe('DataTable branch coverage', () => {
    afterEach(() => cleanup());

    it('covers sorting (asc/desc/none), density toggle, columns menu outside click & Escape, empty filtered clearFilters, and pagination prev/next/pageSize', () => {
        render(
            <div>
                <button type="button" data-testid="outside">Outside</button>
                <DataTable
                    label="Items"
                    data={rows}
                    columns={columns}
                    pageSize={5}
                    filters={[{column: 'status', label: 'Status', options: options(['ACTIVE', 'PAUSED', 'CUSTOM_STATUS', undefined])}]}
                    searchLabel="Custom Search"
                    toolbar={<div data-testid="toolbar">TB</div>}
                    actions={<button type="button">Act</button>}
                />
            </div>,
        );

        // Density toggle compact -> standard -> compact
        const densityBtn = screen.getByRole('button', {name: 'console.table.densityStandard'});
        expect(densityBtn.getAttribute('aria-pressed')).toBe('true');
        fireEvent.click(densityBtn);
        expect(densityBtn.getAttribute('aria-pressed')).toBe('false');
        fireEvent.click(densityBtn);
        expect(densityBtn.getAttribute('aria-pressed')).toBe('true');

        // Columns menu: open, Escape closes it, reopen, outside mousedown closes it
        const details = document.querySelector('details') as HTMLDetailsElement;
        expect(details).toBeTruthy();
        // Closed initially -> mousedown/keydown are no-ops
        fireEvent.mouseDown(screen.getByTestId('outside'));
        fireEvent.keyDown(document, {key: 'Escape'});

        details.open = true;
        fireEvent.keyDown(document, {key: 'Enter'});
        expect(details.open).toBe(true);
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(details.open).toBe(false);

        details.open = true;
        fireEvent.mouseDown(details.querySelector('summary')!);
        expect(details.open).toBe(true);
        fireEvent.mouseDown(screen.getByTestId('outside'));
        expect(details.open).toBe(false);

        // Sorting cycle: unsorted -> asc -> desc -> unsorted
        const sortNameBtn = screen.getByRole('button', {name: /console\.table\.sort.*Name/});
        fireEvent.click(sortNameBtn);
        expect(sortNameBtn.closest('th')?.getAttribute('aria-sort')).toBe('ascending');
        fireEvent.click(sortNameBtn);
        expect(sortNameBtn.closest('th')?.getAttribute('aria-sort')).toBe('descending');
        fireEvent.click(sortNameBtn);
        expect(sortNameBtn.closest('th')?.getAttribute('aria-sort')).toBeNull();

        // Pagination next & prev & pageSize select
        fireEvent.click(screen.getByRole('button', {name: 'console.table.next'}));
        expect(screen.getByText(/6–7 \/ 7/)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'console.table.previous'}));
        expect(screen.getByText(/1–5 \/ 7/)).toBeTruthy();
        fireEvent.change(screen.getByLabelText('console.table.rowsPerPage'), {target: {value: '10'}});
        expect(screen.getByText(/1–7 \/ 7/)).toBeTruthy();

        // Search -> no results -> clear filters button
        const searchInput = screen.getByLabelText('Custom Search');
        fireEvent.change(searchInput, {target: {value: 'NO_MATCH_XYZ'}});
        expect(screen.getByText('console.table.noResults')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'console.table.clearFilters'}));
        expect(screen.getByText(/1–7 \/ 7/)).toBeTruthy();
    });

    it('renders noData state without table shell or pagination footer when data array is empty', () => {
        render(
            <DataTable
                label="EmptyTable"
                data={[]}
                columns={columns}
                emptyAction={<button type="button">Create first</button>}
            />,
        );
        expect(screen.getByText('console.table.noData')).toBeTruthy();
        expect(screen.getByRole('button', {name: 'Create first'})).toBeTruthy();
        expect(screen.queryByRole('table')).toBeNull();
        expect(screen.queryByText(/0–0 \/ 0/)).toBeNull();
    });

    it('covers Drawer (wide, onCancel, backdrop mousedown), Tabs keyboard navigation (ArrowRight/ArrowLeft/Home/End/other), and Metadata fallback', () => {
        HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) { this.open = true; });
        HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) { this.open = false; });
        const onClose = vi.fn();
        const onChange = vi.fn();
        const {unmount} = render(
            <Drawer title="Details" onClose={onClose} wide>
                <Tabs
                    items={[{id: 'a', label: 'Tab A'}, {id: 'b', label: 'Tab B'}, {id: 'c', label: 'Tab C'}]}
                    value="a"
                    onChange={onChange}
                />
                <Metadata items={[['Key1', 'Val1'], ['EmptyKey', null]]} />
            </Drawer>,
        );
        const dialog = document.querySelector('dialog')!;
        fireEvent.mouseDown(dialog);
        expect(onClose).toHaveBeenCalledTimes(1);
        fireEvent(dialog, new Event('cancel', {cancelable: true}));
        expect(onClose).toHaveBeenCalledTimes(2);

        const tabA = screen.getByRole('tab', {name: 'Tab A'});
        fireEvent.keyDown(tabA, {key: 'ArrowRight'});
        expect(onChange).toHaveBeenLastCalledWith('b');
        fireEvent.keyDown(tabA, {key: 'ArrowLeft'});
        expect(onChange).toHaveBeenLastCalledWith('c');
        fireEvent.keyDown(tabA, {key: 'End'});
        expect(onChange).toHaveBeenLastCalledWith('c');
        fireEvent.keyDown(tabA, {key: 'Home'});
        expect(onChange).toHaveBeenLastCalledWith('a');
        fireEvent.keyDown(tabA, {key: 'Tab'});
        expect(screen.getByText('—')).toBeTruthy();
        unmount();
    });
});
