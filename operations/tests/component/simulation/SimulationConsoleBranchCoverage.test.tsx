// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {SimulationState} from '@/types/simulation.types';

const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode; [k: string]: unknown}) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('next/dynamic', () => ({
    default: (loader: () => unknown) => {
        if (String(loader).includes('UavModelViewer')) {
            return function MockUavModelViewer() {
                return <div data-testid="uav-3d-viewer"/>;
            };
        }
        return function MockSimMap(props: {
            onPick: (p: {lat: number; lng: number}) => void;
            airspaceBadgeLabel?: string;
        }) {
            return (
                <div data-testid="sim-map" data-badge={props.airspaceBadgeLabel ?? ''}>
                    <button type="button" onClick={() => props.onPick({lat: 21.0, lng: 105.8})}>map-pick</button>
                </div>
            );
        };
    },
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
        formatDate: (d: string) => d,
    }),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastSuccess(...a),
        error: (...a: unknown[]) => toastError(...a),
    },
}));

const authState = {
    isAuthenticated: true,
    permissionsReady: true,
    perms: new Set<string>(['UAV_UPDATE', 'MISSION_VIEW']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        isAuthenticated: authState.isAuthenticated,
        permissionsReady: authState.permissionsReady,
        can: (c: string) => authState.perms.has(c),
    }),
}));

const mocks = {
    uavs: {data: {content: [{id: 1, serialNumber: 'U-1', model: 'M30', status: 'AVAILABLE'}]} as {content: Array<{id: number; serialNumber: string; model: string; status: string}>} | undefined, isLoading: false},
    sims: {data: [] as SimulationState[]},
    runs: {data: []},
    airspace: {data: [{id: 1}] as unknown[]},
    opsMissions: [{id: 10, code: 'MS-10', title: 'Ops Mission', uavId: 1}],
    providerOrders: {data: [{id: 10, code: 'MS-10', title: 'Dup'}, {id: 20, code: 'ORD-20', title: 'Provider Order', uavId: 2}]},
    start: {mutate: vi.fn(), isPending: false},
    rehearseMission: {mutate: vi.fn(), isPending: false},
    command: {mutate: vi.fn(), isPending: false},
    stop: {mutate: vi.fn(), isPending: false},
    surveyPlan: {mutate: vi.fn(), isPending: false},
};

vi.mock('@/hooks/useUavs', () => ({useUavs: () => mocks.uavs}));
vi.mock('@/hooks/useSimulation', () => ({
    useSimulations: () => mocks.sims,
    useSimulationRuns: () => mocks.runs,
    useSimulationMutations: () => ({
        start: mocks.start,
        rehearseMission: mocks.rehearseMission,
        command: mocks.command,
        stop: mocks.stop,
        surveyPlan: mocks.surveyPlan,
    }),
}));
vi.mock('@/hooks/useAirspace', () => ({useAirspaceZones: () => mocks.airspace}));
vi.mock('@/hooks/useOperationsMissions', () => ({useMissions: () => ({missions: mocks.opsMissions})}));
vi.mock('@/hooks/useMarketplace', () => ({useProviderOrders: () => mocks.providerOrders}));

vi.mock('@/components/visuals/UavModelViewer', () => ({
    UavModelViewer: ({serial, status}: {serial: string; status: string}) => <div data-testid="uav-viewer">{serial}:{status}</div>,
}));

vi.mock('@/components/simulation/SimulationRunHistoryCard', () => ({
    SimulationRunHistoryCard: () => <div data-testid="run-history" />,
}));

vi.mock('@/components/simulation/SimulationTargetCard', () => ({
    SimulationTargetCard: ({onSelectUav, onSelectMission, onRehearseMission}: {
        onSelectUav: (id: number) => void;
        onSelectMission: (id: number | '') => void;
        onRehearseMission: () => void;
    }) => (
        <div>
            <button type="button" onClick={() => onSelectUav(2)}>pick-uav-2</button>
            <button type="button" onClick={() => onSelectMission('')}>clear-mission</button>
            <button type="button" onClick={() => onSelectMission(20)}>select-mission-20</button>
            <button type="button" onClick={onRehearseMission}>trigger-rehearse</button>
        </div>
    ),
}));

vi.mock('@/components/simulation/SimulationSetupCard', () => ({
    SimulationSetupCard: (props: {
        onChangeDrawMode: (m: 'waypoints' | 'area') => void;
        onUndoPoint: () => void;
        onClearPoints: () => void;
        onGenerateSweep: () => void;
        onClearSweep: () => void;
        onLaunch: () => void;
    }) => (
        <div data-testid="setup-card">
            <button type="button" onClick={() => props.onChangeDrawMode('area')}>mode-area</button>
            <button type="button" onClick={() => props.onChangeDrawMode('waypoints')}>mode-wp</button>
            <button type="button" onClick={props.onUndoPoint}>undo-pt</button>
            <button type="button" onClick={props.onClearPoints}>clear-pts</button>
            <button type="button" onClick={props.onGenerateSweep}>gen-sweep</button>
            <button type="button" onClick={props.onClearSweep}>clear-sweep</button>
            <button type="button" onClick={props.onLaunch}>launch-sim</button>
        </div>
    ),
}));

vi.mock('@/components/simulation/SimulationTelemetryHud', () => ({
    SimulationTelemetryHud: ({onCommand, onToggleGpsFault, onInjectBatteryDrop, onStop}: {
        onCommand: (cmd: 'RESUME' | 'RETURN_TO_HOME' | 'LAND') => void;
        onToggleGpsFault: () => void;
        onInjectBatteryDrop: () => void;
        onStop: () => void;
    }) => (
        <div data-testid="sim-hud">
            <button type="button" onClick={() => onCommand('RESUME')}>hud-resume</button>
            <button type="button" onClick={() => onCommand('RETURN_TO_HOME')}>hud-rth</button>
            <button type="button" onClick={() => onCommand('LAND')}>hud-land</button>
            <button type="button" onClick={onToggleGpsFault}>gps-fault</button>
            <button type="button" onClick={onInjectBatteryDrop}>batt-drop</button>
            <button type="button" onClick={onStop}>stop-sim</button>
        </div>
    ),
}));

import {SimulationConsole} from '@/components/simulation/SimulationConsole';

describe('SimulationConsole branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.history.replaceState(null, '', '/operations/simulation?uavId=1&missionId=10');
        authState.perms = new Set(['UAV_UPDATE', 'MISSION_VIEW']);
        mocks.uavs = {data: {content: [{id: 1, serialNumber: 'U-1', model: 'M30', status: 'AVAILABLE'}]}, isLoading: false};
        mocks.sims = {data: []};
        mocks.airspace = {data: [{id: 1}]};
        mocks.start.mutate = vi.fn();
        mocks.rehearseMission.mutate = vi.fn();
        mocks.command.mutate = vi.fn();
        mocks.stop.mutate = vi.fn();
        mocks.surveyPlan.mutate = vi.fn();
    });

    afterEach(() => cleanup());

    it('covers URL query parsing, setup draw modes (waypoints/area undo/clear/sweep), launch error/success, and rehearse mission callbacks', () => {
        render(<SimulationConsole />);

        // Airspace badge present
        expect(screen.getByTestId('sim-map').getAttribute('data-badge')).toContain('simulation.airspaceZonesOverlay');

        // Waypoints pick + undo + clear
        fireEvent.click(screen.getByText('map-pick'));
        fireEvent.click(screen.getByText('undo-pt'));
        fireEvent.click(screen.getByText('clear-pts'));

        // Area mode pick + generateSweep (success & error) + clearSweep + undo + clear
        fireEvent.click(screen.getByText('mode-area'));
        fireEvent.click(screen.getByText('map-pick'));
        fireEvent.click(screen.getByText('gen-sweep'));
        const [, sweepOpts] = mocks.surveyPlan.mutate.mock.calls[0];
        sweepOpts.onError(new Error('Sweep err'));
        expect(toastError).toHaveBeenCalledWith('Sweep err');
        sweepOpts.onError('plain');
        expect(toastError).toHaveBeenCalledWith('simulation.failed');
        fireEvent.click(screen.getByText('clear-sweep'));
        fireEvent.click(screen.getByText('undo-pt'));
        fireEvent.click(screen.getByText('clear-pts'));

        // Launch simulation callbacks
        fireEvent.click(screen.getByText('launch-sim'));
        const [, launchOpts] = mocks.start.mutate.mock.calls[0];
        launchOpts.onSuccess();
        expect(toastSuccess).toHaveBeenCalledWith('simulation.started');
        launchOpts.onError(new Error('Launch fail'));
        expect(toastError).toHaveBeenCalledWith('Launch fail');

        // Rehearse mission: with selectedMissionId -> onSuccess (with & without missionCode) & onError
        fireEvent.click(screen.getByText('trigger-rehearse'));
        const [, rehearseOpts] = mocks.rehearseMission.mutate.mock.calls[0];
        rehearseOpts.onSuccess({uavId: 1, missionCode: 'MS-10'});
        rehearseOpts.onSuccess({uavId: 1});
        rehearseOpts.onError(new Error('Rehearse err'));

        // Clear mission -> rehearse no-op guard
        fireEvent.click(screen.getByText('clear-mission'));
        fireEvent.click(screen.getByText('trigger-rehearse'));
        expect(mocks.rehearseMission.mutate).toHaveBeenCalledTimes(1);
    });

    it('covers active simulation banner failsafe (HOLD->RESUME, RTH, LAND), HUD fault/stop callbacks, multiple running sims switcher, and non-fly permission', () => {
        window.history.replaceState(null, '', '/operations/simulation');
        mocks.airspace = {data: []};
        mocks.sims = {
            data: [
                {
                    uavId: 1,
                    uavCode: 'UAV-1',
                    missionCode: 'MS-10',
                    mode: 'HOLD',
                    batteryPct: 75,
                    link: {averageLatencyMs: 42},
                    events: [{at: '2026-06-01T10:00:00Z', level: 'CRITICAL', message: 'Low signal'}],
                } as unknown as SimulationState,
                {
                    uavId: 2,
                    uavCode: 'UAV-2',
                    missionCode: null,
                    mode: 'LANDED',
                    batteryPct: 90,
                    link: {averageLatencyMs: 20},
                    events: [],
                } as unknown as SimulationState,
            ],
        };

        const {rerender} = render(<SimulationConsole initialMissionId={10} />);

        // Active map pick is ignored
        fireEvent.click(screen.getByText('map-pick'));

        // HUD flight commands -> sends RESUME, RTH, LAND
        fireEvent.click(screen.getByText('hud-resume'));
        expect(mocks.command.mutate).toHaveBeenCalledWith({uavId: 1, command: 'RESUME'}, expect.any(Object));
        const [, cmdOpts] = mocks.command.mutate.mock.calls[0];
        cmdOpts.onError(new Error('cmd err'));

        fireEvent.click(screen.getByText('hud-rth'));
        fireEvent.click(screen.getByText('hud-land'));

        // HUD fault injections and stop with error callback
        fireEvent.click(screen.getByText('gps-fault'));
        fireEvent.click(screen.getByText('batt-drop'));
        fireEvent.click(screen.getByText('stop-sim'));
        const [, stopOpts] = mocks.stop.mutate.mock.calls[0];
        stopOpts.onError(new Error('stop err'));

        // Switch running sim pill to UAV-2
        fireEvent.click(screen.getByText('UAV-2'));

        // Re-render without fly permissions & empty uavs/sims -> launch no-op guard
        authState.perms = new Set();
        mocks.sims = {data: []};
        mocks.uavs = {data: {content: []}, isLoading: false};
        rerender(<SimulationConsole initialMissionId={999} />);
        expect(screen.queryByText('opsMarketplace.orders.card.startSimulation')).toBeNull();
    });
});
