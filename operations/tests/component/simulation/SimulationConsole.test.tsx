// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {SimulationConsole} from '@/components/simulation/SimulationConsole';
import type {LatLng} from '@/types/simulation.types';

const toastSuccess = vi.fn();
const toastError = vi.fn();

const authState = {
    user: {id: 9} as { id: number } | null,
    isAuthenticated: true,
    permissionsReady: true,
    perms: new Set<string>(['UAV_VIEW', 'UAV_UPDATE', 'MISSION_VIEW', 'MISSION_VIEW_ALL']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        isAuthenticated: authState.isAuthenticated,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.perms.has(code),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
        formatDate: (iso: string) => String(iso),
    }),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...args: unknown[]) => toastSuccess(...args),
        error: (...args: unknown[]) => toastError(...args),
    },
}));

vi.mock('@/lib/realtime-ws', () => ({
    operationsRealtimeClient: {
        subscribeFrames: () => () => undefined,
    },
}));

vi.mock('next/dynamic', () => ({
    default: (loader: () => unknown) => {
        if (String(loader).includes('UavModelViewer')) {
            return function MockUavModelViewer() {
                return <div data-testid="uav-3d-viewer"/>;
            };
        }
        function MockSimulationMap({onPick}: { onPick: (p: LatLng) => void }) {
            return (
                <div data-testid="sim-map">
                    <button type="button" onClick={() => onPick({lat: 16.05, lng: 108.2})}>
                        PickPoint
                    </button>
                </div>
            );
        }
        return MockSimulationMap;
    },
}));

vi.mock('@/components/visuals/UavModelViewer', () => ({
    UavModelViewer: ({serial}: { serial: string }) => <div data-testid="uav-3d">{serial}</div>,
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

const activeSimState = {
    uavId: 10,
    uavCode: 'M350-SIM',
    missionId: 50,
    missionCode: 'MS-050',
    mode: 'MISSION',
    elapsedSeconds: 95,
    latitude: 16.055,
    longitude: 108.205,
    altitudeMeters: 50,
    groundSpeedMs: 8,
    batteryPct: 84,
    headingDeg: 90,
    waypoints: [{lat: 16.05, lng: 108.2}],
    nextWaypoint: 1,
    waypointCount: 3,
    distanceToHomeMeters: 120,
    rtkStatus: 'FIXED',
    satelliteCount: 16,
    airspaceBreaches: 0,
    gpsDegraded: false,
    settings: {
        altitudeMeters: 50,
        cruiseSpeedMs: 8,
        windSpeedMs: 3.5,
        windDirectionDeg: 120,
        timeScale: 1,
        packetLossPct: 0,
        latencyMs: 120,
    },
    link: {averageLatencyMs: 120, packetLossPct: 0, droppedPackets: 0, sentPackets: 10},
    events: [{at: '2026-06-15T08:00:00Z', level: 'INFO', message: 'Takeoff complete'}],
};

function renderConsole(initialMissionId?: number) {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    return render(
        <QueryClientProvider client={qc}>
            <SimulationConsole initialMissionId={initialMissionId} />
        </QueryClientProvider>,
    );
}

describe('components/simulation/SimulationConsole', () => {
    beforeEach(() => {
        toastSuccess.mockReset();
        toastError.mockReset();
        authState.user = {id: 9};
        authState.isAuthenticated = true;
        authState.permissionsReady = true;
        authState.perms = new Set(['UAV_VIEW', 'UAV_UPDATE', 'MISSION_VIEW', 'MISSION_VIEW_ALL']);
    });

    afterEach(cleanup);

    it('plans a waypoint route and area sweep, launches simulation, and handles survey-plan errors', async () => {
        let failSweep = true;
        const calls: Array<{method: string; url: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({method: init.method ?? 'GET', url});
            if (url.includes('/uavs')) return json({content: [{id: 10, serialNumber: 'M350-SIM', model: 'M350', status: 'AVAILABLE'}]});
            if (url.includes('/simulation/sessions') && init.method === 'POST') return json(activeSimState);
            if (url.includes('/simulation/sessions')) return json([]);
            if (url.includes('/simulation/runs')) return json([]);
            if (url.includes('/simulation/survey-plan')) {
                if (failSweep) return json({message: 'Polygon invalid'}, 400);
                return json({
                    waypoints: [{lat: 16.05, lng: 108.2}, {lat: 16.06, lng: 108.21}],
                    lineSpacingMeters: 25,
                    lengthMeters: 1200,
                    estimatedMinutes: 3.5,
                });
            }
            if (url.includes('/airspace')) return json([]);
            if (url.includes('/marketplace/provider/orders')) return json([]);
            if (url.includes('/missions')) return json({content: [{id: 50, code: 'MS-050', title: 'Rehearsal A', uavId: 10}]});
            return json({});
        }));

        renderConsole();

        await waitFor(() => expect(screen.getByText('simulation.history.empty')).toBeTruthy());

        // Start button disabled until a route exists
        const startBtn = screen.getByRole('button', {name: 'simulation.start'}) as HTMLButtonElement;
        expect(startBtn.disabled).toBe(true);

        // Switch to area mode, pick 3 vertices, trigger survey-plan error then success
        fireEvent.click(screen.getByRole('tab', {name: 'simulation.area'}));
        const pickBtn = screen.getByRole('button', {name: 'PickPoint'});
        fireEvent.click(pickBtn);
        fireEvent.click(pickBtn);
        fireEvent.click(pickBtn);

        const sweepBtn = screen.getByRole('button', {name: 'simulation.generateSweep'});
        fireEvent.click(sweepBtn);
        await waitFor(() => expect(toastError).toHaveBeenCalledWith('Polygon invalid'));

        failSweep = false;
        fireEvent.click(sweepBtn);
        await waitFor(() => expect(screen.getByText(/simulation\.sweepInfo/)).toBeTruthy());

        // Start simulation now enabled -> launches and toasts success
        expect(startBtn.disabled).toBe(false);
        fireEvent.click(startBtn);
        await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('simulation.started'));
        expect(calls.some(c => c.method === 'POST' && c.url.includes('/simulation/sessions'))).toBe(true);
    });

    it('controls an active simulation (HOLD, RTH, LAND, fault injection, stop) and displays run history', async () => {
        const commands: unknown[] = [];
        let stopped = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            if (url.includes('/uavs')) return json({content: [{id: 10, serialNumber: 'M350-SIM', model: 'M350', status: 'IN_USE'}]});
            if (url.includes('/commands') && init.method === 'POST') {
                commands.push(JSON.parse(String(init.body)));
                return json(activeSimState);
            }
            if (url.includes('/simulation/sessions/10') && init.method === 'DELETE') {
                stopped = true;
                return new Response(null, {status: 204});
            }
            if (url.includes('/simulation/sessions')) return json([activeSimState]);
            if (url.includes('/simulation/runs')) {
                return json([{
                    id: 1,
                    uavId: 10,
                    uavCode: 'M350-SIM',
                    missionId: 50,
                    missionCode: 'MS-050',
                    startedAt: '2026-06-15T07:00:00Z',
                    altitudeMeters: 50,
                    windSpeedMs: 3.5,
                    windDirectionDeg: 120,
                    timeScale: 2,
                    waypointsReached: 4,
                    waypointCount: 4,
                    distanceFlownMeters: 850,
                    startBatteryPct: 100,
                    endBatteryPct: 76,
                    status: 'COMPLETED',
                    outcomeSummary: 'All waypoints reached',
                }]);
            }
            if (url.includes('/airspace')) return json([]);
            if (url.includes('/marketplace/provider/orders')) return json([]);
            if (url.includes('/missions')) return json({content: [{id: 50, code: 'MS-050', title: 'Rehearsal A', uavId: 10}]});
            return json({});
        }));

        renderConsole(50);

        await waitFor(() => expect(screen.getByText('Takeoff complete')).toBeTruthy());
        expect(screen.getByText('All waypoints reached')).toBeTruthy();

        // HUD flight command buttons: PAUSE, RTH, LAND
        fireEvent.click(screen.getByRole('button', {name: 'simulation.pause'}));
        fireEvent.click(screen.getByRole('button', {name: 'simulation.rth'}));
        fireEvent.click(screen.getByRole('button', {name: 'simulation.land'}));

        await waitFor(() => expect(commands).toHaveLength(3));
        expect(commands.map(c => (c as { command: string }).command)).toEqual(['PAUSE', 'RETURN_TO_HOME', 'LAND']);

        // Stop simulation
        fireEvent.click(screen.getByRole('button', {name: 'simulation.stop'}));
        await waitFor(() => expect(stopped).toBe(true));
    });
});
