import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen} from '@testing-library/react';
import {FleetMaintenanceScreen} from '@/components/uav/FleetMaintenanceScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, mutations, q} from '../_setup/query';
import {simState} from '../_setup/fixtures';
import {router} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    overview: {} as Record<string, unknown>,
    telemetry: {} as Record<string, unknown>,
    telemetryByUavId: new Map<number, Record<string, unknown>>(),
    orders: {} as Record<string, unknown>,
    orderActions: {} as Record<string, ReturnType<typeof m>>,
    simulations: {} as Record<string, unknown>,
    simRuns: {} as Record<string, unknown>,
    simActions: {} as Record<string, ReturnType<typeof m>>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useNotifications', () => ({
    useNotifications: () => ({unreadCount: 3}),
}));
vi.mock('@/hooks/useFleetAndMaintenance', () => ({
    useFleetOverview: () => ({
        overview: h.overview,
        telemetry: h.telemetry,
        telemetryByUavId: h.telemetryByUavId,
    }),
    useMaintenanceOrders: () => h.orders,
    useMaintenanceOrderActions: () => h.orderActions,
}));
vi.mock('@/hooks/useSimulation', () => ({
    useSimulations: () => h.simulations,
    useSimulationRuns: () => h.simRuns,
    useSimulationActions: () => h.simActions,
}));
vi.mock('@/components/uav/MobileUavHealthAnalyticsCard', () => ({
    MobileUavHealthAnalyticsCard: ({onSelectUav}: { onSelectUav?: (p: Record<string, unknown>) => void }) =>
        React.createElement(
            'button',
            {
                type: 'button',
                'data-testid': 'select-health-uav',
                onClick: () =>
                    onSelectUav?.({
                        uavId: 1,
                        serialNumber: 'UAV-001',
                        model: 'M350',
                        airframeClass: 'HEXACOPTER',
                        batteryStateOfHealthPct: 92,
                    }),
            },
            'Select Health UAV',
        ),
}));
vi.mock('@/components/uav/MobileUav3DViewerCard', () => ({
    MobileUav3DViewerCard: ({serialNumber}: { serialNumber: string }) =>
        React.createElement('div', {'data-testid': 'viewer-3d'}, serialNumber),
}));

function makeMutBoth() {
    return {
        ...m(),
        mutate: vi.fn((_v: unknown, opts?: { onSuccess?: () => void; onError?: (e: unknown) => void }) => {
            opts?.onSuccess?.();
            opts?.onError?.(new Error('action failed'));
        }),
    };
}

describe('FleetMaintenanceScreen branch coverage', () => {
    beforeEach(() => {
        resetAuth();
        h.telemetryByUavId = new Map([
            [1, {uavId: 1, altitudeAglMeters: 45, groundSpeedMs: 8.5, batteryPct: 80, headingDeg: 180}],
        ]);
        h.overview = q({
            uavs: [
                {id: 1, serialNumber: 'UAV-001', model: 'M350', status: 'AVAILABLE', activeMissionId: 42},
                {id: 2, serialNumber: 'UAV-002', model: 'M30', status: 'IN_USE', activeMissionId: 43},
                {id: 3, serialNumber: 'UAV-003', model: 'M3E', status: 'ASSIGNED'},
                {id: 4, serialNumber: 'UAV-004', model: 'T40', status: 'MAINTENANCE'},
            ],
            stations: [{id: 10, code: 'ST-01', name: 'Trạm Hà Nội', status: 'ACTIVE', availableUavs: 2, totalUavs: 4}],
        });
        h.telemetry = q([]);
        h.orders = q({
            content: [
                {id: 100, code: 'WO-1', uavSerialNumber: 'UAV-004', status: 'OPEN', version: 1, summary: 'Thay cánh'},
                {id: 101, code: 'WO-2', uavSerialNumber: 'UAV-002', status: 'IN_PROGRESS', version: 2, summary: 'Hiệu chuẩn IMU'},
            ],
        });
        h.orderActions = {
            startOrder: makeMutBoth(),
            completeOrder: makeMutBoth(),
        } as unknown as Record<string, ReturnType<typeof m>>;
        h.simulations = q([simState({uavId: 1, missionId: 42})]);
        h.simRuns = q([
            {
                id: 50,
                missionId: 42,
                missionCode: 'MS-42',
                uavSerialNumber: 'UAV-001',
                status: 'COMPLETED',
                altitudeMeters: 60,
                windSpeedMs: 4.2,
                timeScale: 2,
                waypointsReached: 5,
                waypointCount: 5,
                startBatteryPct: 98,
                endBatteryPct: 75,
                outcomeSummary: 'Hoàn tất an toàn',
                startedAt: '2026-12-06T08:00:00Z',
            },
        ]);
        h.simActions = {
            command: makeMutBoth(),
            stop: makeMutBoth(),
            rehearseMission: makeMutBoth(),
        } as unknown as Record<string, ReturnType<typeof m>>;
        toast.show.mockClear();
        router.push.mockClear();
    });

    test('covers UAV selection toggle, health profile select, stations tab, maintenance tab actions, and simulation tab actions', () => {
        renderWithProviders(<FleetMaintenanceScreen/>);

        // Select UAV via health analytics card & toggle UAV card selection
        fireEvent.click(screen.getByTestId('select-health-uav'));
        expect(screen.getByTestId('viewer-3d').textContent).toBe('UAV-001');

        // Click UAV card buttons (toggle select & open mission)
        const uavBtn = screen.getAllByRole('button').find(b => /UAV-001/.test(b.textContent ?? ''));
        if (uavBtn) {
            fireEvent.click(uavBtn);
            fireEvent.click(uavBtn);
        }

        // Switch to Stations tab
        fireEvent.click(screen.getByRole('button', {name: /trạm/i}));
        expect(screen.getByText(/ST-01/)).toBeTruthy();

        // Switch to Maintenance tab -> start & complete repair orders
        fireEvent.click(screen.getByRole('button', {name: /bảo trì/i}));
        for (const box of screen.queryAllByRole('textbox')) {
            fireEvent.change(box, {target: {value: 'Đã thay thế xong'}});
        }
        const maintBtns = screen.getAllByRole('button').filter(b =>
            /bắt đầu|hoàn tất|lưu/i.test(b.textContent ?? ''),
        );
        maintBtns.forEach(b => fireEvent.click(b));

        // Switch to Simulation tab -> run commands, stop, open mission
        fireEvent.click(screen.getByRole('button', {name: /mô phỏng/i}));
        const simBtns = screen.getAllByRole('button').filter(b =>
            !/uav|trạm|bảo trì|mô phỏng/i.test(b.textContent ?? ''),
        );
        simBtns.forEach(b => fireEvent.click(b));
        expect(h.simActions.command.mutate).toHaveBeenCalled();
        expect(h.simActions.stop.mutate).toHaveBeenCalled();
    });

    test('covers loading, error, empty, and permission-denied branches across all 4 tabs', () => {
        // Loading across UAVs, Stations, Maintenance, Simulation
        h.overview = loading();
        h.orders = loading();
        h.simulations = loading();
        h.simRuns = loading();
        const {unmount: uLoad} = renderWithProviders(<FleetMaintenanceScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /trạm/i}));
        fireEvent.click(screen.getByRole('button', {name: /bảo trì/i}));
        fireEvent.click(screen.getByRole('button', {name: /mô phỏng/i}));
        uLoad();

        // Error across UAVs, Stations, Maintenance
        h.overview = failed();
        h.orders = failed();
        h.simulations = q([]);
        h.simRuns = q([]);
        const {unmount: uErr} = renderWithProviders(<FleetMaintenanceScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        fireEvent.click(screen.getByRole('button', {name: /trạm/i}));
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        fireEvent.click(screen.getByRole('button', {name: /bảo trì/i}));
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        fireEvent.click(screen.getByRole('button', {name: /mô phỏng/i}));
        uErr();

        // Empty + permission denied (no UAV_VIEW, no UAV_MAINTENANCE_VIEW)
        authState.denied = new Set(['UAV_VIEW', 'UAV_MAINTENANCE_VIEW']);
        h.overview = q({uavs: [], stations: []});
        h.orders = q({content: []});
        renderWithProviders(<FleetMaintenanceScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /trạm/i}));
        fireEvent.click(screen.getByRole('button', {name: /bảo trì/i}));
    });
});
