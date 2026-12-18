// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {MaintenanceSchedule} from '@/types/maintenance.types';

let mockSearchParams = new URLSearchParams();
vi.mock('next/navigation', () => ({
    useSearchParams: () => mockSearchParams,
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, string | number>) => (p ? `${k}:${JSON.stringify(p)}` : k),
    }),
}));

const authState = {canReadUav: true};
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({can: () => authState.canReadUav}),
}));

const uavsMock = {
    data: [{id: 1, serialNumber: 'UAV-001', model: 'M30'}] as Array<{id: number; serialNumber: string; model: string}> | undefined,
    error: null as Error | null,
    refetch: vi.fn(),
};

vi.mock('@/hooks/useCollection', () => ({
    useCollection: () => uavsMock,
}));

let capturedOnPages: ((p: {schedulePage?: number; orderPage?: number}) => void) | undefined;
const listsMock = {
    schedules: {
        data: {content: [] as MaintenanceSchedule[], totalElements: 0, totalPages: 1},
        error: null as Error | null,
        isPending: false,
        isFetching: false,
        refetch: vi.fn(),
    },
    orders: {
        data: {content: [] as Array<Record<string, unknown>>, totalElements: 0, totalPages: 1},
        error: null as Error | null,
        isPending: false,
        isFetching: false,
        refetch: vi.fn(),
    },
    refresh: vi.fn(),
};

vi.mock('@/hooks/useMaintenance', () => ({
    useMaintenanceLists: (opts: {onPages?: typeof capturedOnPages}) => {
        capturedOnPages = opts.onPages;
        return listsMock;
    },
}));

const actionMock = {
    blocked: false,
    busy: false,
    run: vi.fn(),
};

vi.mock('@/hooks/useMaintenanceAction', () => ({
    useMaintenanceAction: () => actionMock,
}));

vi.mock('@/components/maintenance/Feedback', () => ({
    ActionFeedback: () => <div data-testid="action-fb" />,
    Feedback: ({error}: {error: string}) => <div role="alert">{error}</div>,
}));

vi.mock('@/components/maintenance/ScheduleForm', () => ({
    ScheduleForm: ({schedule, onClose}: {schedule?: MaintenanceSchedule; onClose: () => void}) => (
        <div data-testid="schedule-form" data-id={schedule?.id ?? 'new'}>
            <button type="button" onClick={onClose}>close-sched</button>
        </div>
    ),
}));

vi.mock('@/components/maintenance/OrderCreate', () => ({
    OrderCreate: ({schedule, onClose, onCreated}: {
        schedule?: MaintenanceSchedule;
        onClose: () => void;
        onCreated: (o: {id: number}) => void;
    }) => (
        <div data-testid="order-create" data-sched={schedule?.id ?? 'new'}>
            <button type="button" onClick={onClose}>close-order-create</button>
            <button type="button" onClick={() => onCreated({id: 88})}>order-created</button>
        </div>
    ),
}));

vi.mock('@/components/maintenance/OrderDetail', () => ({
    OrderDetail: ({id, onClose}: {id: number; onClose: () => void}) => (
        <div data-testid="order-detail" data-id={id}>
            <button type="button" onClick={onClose}>close-order-detail</button>
        </div>
    ),
}));

import {MaintenanceWorkspace} from '@/components/maintenance/MaintenanceWorkspace';

const schedActive: MaintenanceSchedule = {
    id: 10,
    title: 'Motor Check',
    uavSerialNumber: 'UAV-001',
    intervalDays: 30,
    nextDueDate: '2026-07-01',
    lastCompletedDate: '2026-06-01',
    dueStatus: 'OVERDUE',
    active: true,
} as MaintenanceSchedule;

const schedPaused: MaintenanceSchedule = {
    id: 11,
    title: 'Propeller Swap',
    uavSerialNumber: 'UAV-001',
    intervalDays: 14,
    nextDueDate: '2026-07-10',
    lastCompletedDate: null,
    dueStatus: 'DUE',
    active: false,
} as MaintenanceSchedule;

const schedUpcoming: MaintenanceSchedule = {
    id: 12,
    title: 'Battery Calib',
    uavSerialNumber: 'UAV-001',
    intervalDays: 60,
    nextDueDate: '2026-08-10',
    lastCompletedDate: null,
    dueStatus: 'UPCOMING',
    active: true,
} as MaintenanceSchedule;

describe('MaintenanceWorkspace branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) { this.open = true; });
        HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) { this.open = false; });
        mockSearchParams = new URLSearchParams();
        window.history.replaceState(null, '', '/operations/maintenance');
        authState.canReadUav = true;
        uavsMock.data = [{id: 1, serialNumber: 'UAV-001', model: 'M30'}];
        uavsMock.error = null;
        actionMock.blocked = false;
        actionMock.busy = false;
        actionMock.run = vi.fn((fn: (svc: {updateSchedule: ReturnType<typeof vi.fn>}) => Promise<unknown>) =>
            fn({updateSchedule: vi.fn().mockResolvedValue({})}),
        );
        listsMock.schedules = {
            data: {content: [schedActive, schedPaused, schedUpcoming], totalElements: 3, totalPages: 1},
            error: null,
            isPending: false,
            isFetching: false,
            refetch: vi.fn(),
        };
        listsMock.orders = {
            data: {
                content: [{id: 55, title: 'Fix ESC', uavSerialNumber: 'UAV-001', plannedDate: '2026-06-20', technicianName: 'Tech A', totalMaterialCost: 200000, status: 'OPEN'}],
                totalElements: 1,
                totalPages: 1,
            },
            error: null,
            isPending: false,
            isFetching: false,
            refetch: vi.fn(),
        };
    });

    afterEach(() => cleanup());

    it('covers schedule edit/create/pause/activate drawers, order create/detail, status filter, UAV error reload, and onPages', () => {
        mockSearchParams = new URLSearchParams('uavId=999');
        uavsMock.error = new Error('UAVs err');
        listsMock.schedules.isFetching = true;
        render(<MaintenanceWorkspace />);

        // Trigger onPages callback
        capturedOnPages?.({schedulePage: 1, orderPage: 2});

        // UAV error reload button
        fireEvent.click(screen.getByText('opsAssets.maintenance.workspace.reloadUavs'));
        expect(uavsMock.refetch).toHaveBeenCalledTimes(1);

        // Select UAV filter -> known UAV and back to all
        const uavSelect = screen.getByLabelText('opsAssets.maintenance.workspace.filterUav');
        fireEvent.change(uavSelect, {target: {value: '1'}});
        expect(window.location.search).toContain('uav=');
        fireEvent.change(uavSelect, {target: {value: ''}});
        expect(window.location.search).toBe('');

        // Re-render with isFetching=false so action buttons are enabled
        listsMock.schedules.isFetching = false;
        cleanup();
        render(<MaintenanceWorkspace />);

        // Edit schedule & close
        fireEvent.click(screen.getAllByText('opsAssets.maintenance.workspace.editSchedule')[0]);
        expect(screen.getByTestId('schedule-form').getAttribute('data-id')).toBe('10');
        fireEvent.click(screen.getByText('close-sched'));

        // Pause schedule drawer: keep button + busy close guard + confirm
        fireEvent.click(screen.getAllByText('opsAssets.maintenance.workspace.pauseSchedule')[0]);
        fireEvent.click(screen.getByText('opsAssets.maintenance.workspace.keep'));
        expect(screen.queryByText('opsAssets.maintenance.workspace.confirmPause')).toBeNull();

        // Activate paused schedule drawer -> confirm
        fireEvent.click(screen.getByText('opsAssets.maintenance.workspace.activateSchedule'));
        fireEvent.click(screen.getByText('opsAssets.maintenance.workspace.confirmActivate'));
        expect(actionMock.run).toHaveBeenCalled();

        // Create order from schedule -> close, then switch to orders tab
        fireEvent.click(screen.getAllByText('opsAssets.maintenance.workspace.orderFromSchedule')[0]);
        expect(screen.getByTestId('order-create').getAttribute('data-sched')).toBe('10');
        fireEvent.click(screen.getByText('close-order-create'));

        // Switch to orders tab -> filter status, create new order, open order detail & close
        fireEvent.click(screen.getByText('opsAssets.maintenance.workspace.tabs.orders'));
        fireEvent.change(screen.getByLabelText('opsAssets.maintenance.workspace.filterStatus'), {target: {value: 'OPEN'}});
        fireEvent.click(screen.getByText('opsAssets.maintenance.workspace.createOrder'));
        expect(screen.getByTestId('order-create').getAttribute('data-sched')).toBe('new');
        fireEvent.click(screen.getByText('order-created'));
        expect(screen.getByTestId('order-detail').getAttribute('data-id')).toBe('88');
        fireEvent.click(screen.getByText('close-order-detail'));

        fireEvent.click(screen.getByText('opsAssets.maintenance.workspace.openOrder'));
        expect(screen.getByTestId('order-detail').getAttribute('data-id')).toBe('55');
        fireEvent.click(screen.getByText('close-order-detail'));
    });

    it('covers empty orders state and drawer close guard while action.busy is true', () => {
        listsMock.orders.data = {content: [], totalElements: 0, totalPages: 0};
        render(<MaintenanceWorkspace />);
        actionMock.busy = true;
        fireEvent.click(screen.getAllByText('opsAssets.maintenance.workspace.pauseSchedule')[0]);
        fireEvent.click(screen.getByLabelText('opsShared.state.close'));
        expect(screen.getByText('opsAssets.maintenance.workspace.pauseNote')).toBeTruthy();

        fireEvent.click(screen.getByText('opsAssets.maintenance.workspace.tabs.orders'));
        expect(screen.getByText('opsAssets.maintenance.workspace.noOrders')).toBeTruthy();
    });
});
