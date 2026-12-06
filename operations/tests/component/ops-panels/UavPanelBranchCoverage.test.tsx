// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {Uav} from '@/types/resources';

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode; [k: string]: unknown}) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({locale: 'vi', t: (k: string) => k}),
}));

const authState = {
    perms: new Set<string>(['UAV_CREATE', 'UAV_UPDATE', 'UAV_STATUS_UPDATE', 'UAV_MAINTENANCE_CREATE', 'UAV_MAINTENANCE_VIEW', 'STATION_VIEW']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({can: (c: string) => authState.perms.has(c)}),
}));

const uavsQuery = {
    data: [] as Uav[],
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn().mockResolvedValue({isError: false}),
};

const stationsQuery = {
    data: [{id: 1, name: 'Station A'}],
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn().mockResolvedValue({isError: false}),
};

vi.mock('@/hooks/useCollection', () => ({
    useCollection: (name: string) => (name === 'uavs' ? uavsQuery : stationsQuery),
}));

const detailQuery = {
    data: undefined as Uav | undefined,
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn().mockResolvedValue({isError: false}),
};

const historyQuery = {
    data: {
        content: [
            {id: 1, fromStatus: null, toStatus: 'AVAILABLE', createdAt: '2026-01-01T00:00:00Z', changedBy: '', reason: null},
            {id: 2, fromStatus: 'AVAILABLE', toStatus: 'MAINTENANCE', createdAt: '2026-01-02T00:00:00Z', changedBy: 'ops', reason: 'SCHEDULED'},
        ],
        totalPages: 2,
    } as {content: Array<Record<string, unknown>>; totalPages: number} | undefined,
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn().mockResolvedValue({isError: false}),
};

const createMut = {mutateAsync: vi.fn(), isPending: false, error: null as unknown};

vi.mock('@/hooks/useUavs', () => ({
    useUav: () => detailQuery,
    useUavHistory: () => historyQuery,
    useUavMutations: () => ({create: createMut}),
}));

vi.mock('@/components/visuals/UavModelViewer', () => ({
    UavModelViewer: ({serial, model, status}: {serial: string; model: string; status: string}) => (
        <div data-testid="uav-3d">{serial}|{model}|{status}</div>
    ),
}));

vi.mock('@/components/uav/UavHealthAnalyticsSection', () => ({
    UavHealthAnalyticsSection: ({onSelectUav}: {onSelectUav: (id: number, tab?: string) => void}) => (
        <button type="button" onClick={() => onSelectUav(99, 'maintenance')}>health-select-99</button>
    ),
}));

vi.mock('@/components/uav/UavLifecyclePanel', () => ({
    UavLifecyclePanel: ({mode, onRefresh, onBusy}: {
        mode: string;
        onRefresh: () => Promise<boolean>;
        onBusy: (b: boolean) => void;
    }) => (
        <div data-testid={`lifecycle-${mode}`}>
            <button type="button" onClick={() => void onRefresh()}>trigger-refresh</button>
            <button type="button" onClick={() => onBusy(true)}>busy-on</button>
            <button type="button" onClick={() => onBusy(false)}>busy-off</button>
        </div>
    ),
}));

import {UavPanel} from '@/components/uav/UavPanel';

const uav1: Uav = {
    id: 11,
    model: 'DJI M30T',
    serialNumber: 'M30-001',
    manufacturer: 'DJI',
    status: 'AVAILABLE',
    stationName: '',
} as Uav;

const uav2: Uav = {
    id: 12,
    model: 'DJI M350',
    serialNumber: 'M350-002',
    manufacturer: 'DJI',
    status: 'MAINTENANCE',
    stationName: 'Station A',
} as Uav;

describe('UavPanel branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) { this.open = true; });
        HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) { this.open = false; });
        window.history.replaceState(null, '', '/operations/uavs');
        authState.perms = new Set(['UAV_CREATE', 'UAV_UPDATE', 'UAV_STATUS_UPDATE', 'UAV_MAINTENANCE_CREATE', 'UAV_MAINTENANCE_VIEW', 'STATION_VIEW']);
        uavsQuery.data = [uav1, uav2];
        stationsQuery.data = [{id: 1, name: 'Station A'}];
        stationsQuery.error = null;
        detailQuery.data = uav1;
        historyQuery.data = {
            content: [
                {id: 1, fromStatus: null, toStatus: 'AVAILABLE', createdAt: '2026-01-01T00:00:00Z', changedBy: '', reason: null},
                {id: 2, fromStatus: 'AVAILABLE', toStatus: 'MAINTENANCE', createdAt: '2026-01-02T00:00:00Z', changedBy: 'ops', reason: 'SCHEDULED'},
            ],
            totalPages: 2,
        };
        createMut.mutateAsync = vi.fn().mockResolvedValue({});
        createMut.error = null;
    });

    afterEach(() => cleanup());

    it('handles deep-link ?uav & ?tab, drawer tabs (overview/maintenance/assignment/activity/media), busy guards, 3D toggle, refreshUav, and close drawer', async () => {
        window.history.replaceState(null, '', '/operations/uavs?uav=M30-001&tab=maintenance');
        render(<UavPanel />);

        // Deep link auto-opened drawer on maintenance tab
        expect(screen.getByTestId('lifecycle-maintenance')).toBeTruthy();

        // Trigger refreshUav with STATION_VIEW
        fireEvent.click(screen.getByText('trigger-refresh'));
        await waitFor(() => expect(stationsQuery.refetch).toHaveBeenCalled());

        // Toggle 3D inside drawer off -> shows modelOnDemand placeholder
        const close3dBtns = screen.getAllByText('opsAssets.uav.close3d');
        fireEvent.click(close3dBtns[1]);
        expect(screen.getByText('opsAssets.uav.modelOnDemand')).toBeTruthy();
        fireEvent.click(screen.getByText('opsAssets.uav.view3d'));

        // Switch tabs: assignment (with stations.error), activity (history items), media, overview
        stationsQuery.error = new Error('Station err');
        fireEvent.click(screen.getByText('opsAssets.uav.tabs.assignment'));
        expect(screen.getByTestId('lifecycle-assignment')).toBeTruthy();

        fireEvent.click(screen.getByText('opsAssets.uav.tabs.activity'));
        expect(screen.getByText(/opsAssets\.uav\.newStatus/)).toBeTruthy();

        fireEvent.click(screen.getByText('opsAssets.uav.tabs.media'));
        expect(screen.getByText('opsAssets.uav.mediaNote')).toBeTruthy();

        // Busy guard prevents tab switch, openUav, and drawer close
        fireEvent.click(screen.getByText('opsAssets.uav.tabs.maintenance'));
        fireEvent.click(screen.getByText('busy-on'));
        fireEvent.click(screen.getByText('opsAssets.uav.tabs.overview'));
        expect(screen.getByTestId('lifecycle-maintenance')).toBeTruthy();
        fireEvent.click(screen.getByText('health-select-99'));
        fireEvent.click(screen.getByLabelText('opsShared.state.close'));
        expect(screen.getByTestId('lifecycle-maintenance')).toBeTruthy();

        // Turn busy off -> close drawer clears URL
        fireEvent.click(screen.getByText('busy-off'));
        fireEvent.click(screen.getByLabelText('opsShared.state.close'));
        expect(window.location.search).toBe('');
    });

    it('covers table action buttons, fallback 3D defaults when rows empty, create form error notice, no-permission branch, and unknown UAV id syncUavUrl', async () => {
        uavsQuery.data = [];
        createMut.error = new Error('Generic create error');
        authState.perms = new Set(['UAV_CREATE']);
        const {rerender} = render(<UavPanel />);

        // Empty rows -> fallback serial/model/status on UavModelViewer
        expect(screen.getByTestId('uav-3d').textContent).toBe('UAV-350-GNSS|Enterprise GNSS Quadcopter|AVAILABLE');

        // Open create form -> shows generic ErrorNotice (no field errors)
        fireEvent.click(screen.getByText('opsAssets.uav.add'));
        expect(screen.getByRole('alert')).toBeTruthy();

        // Select unknown UAV id (99) via health analytics -> slug falls back to '99' when detail.data is absent
        detailQuery.data = undefined;
        fireEvent.click(screen.getByText('health-select-99'));
        expect(window.location.search).toContain('uav=99');
        detailQuery.data = {...uav2, id: 99, stationName: ''};
        rerender(<UavPanel />);
        expect(screen.getByText('opsAssets.uav.noManagePermission')).toBeTruthy();

        // Populate rows -> click openDetail & maintenance action buttons in DataTable
        uavsQuery.data = [uav1, uav2];
        authState.perms = new Set(['UAV_STATUS_UPDATE', 'UAV_MAINTENANCE_CREATE']);
        rerender(<UavPanel />);
        fireEvent.click(screen.getAllByText('opsAssets.uav.openDetail')[0]);
        fireEvent.click(screen.getByText('opsAssets.uav.completeMaintenance'));
        fireEvent.click(screen.getByText('opsAssets.uav.maintenance'));
    });
});
