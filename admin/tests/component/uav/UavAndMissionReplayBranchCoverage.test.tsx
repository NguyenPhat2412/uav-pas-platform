// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {UavPanel} from '@/components/uav/UavPanel';
import {Mission3DReplayAndTerrainCard} from '@/components/mission/Mission3DReplayAndTerrainCard';
import {ApiError} from '@/lib/api';
import type {Uav} from '@/types/resources';
import type {MissionTelemetryReplay} from '@/types/telemetry.types';

const state = vi.hoisted(() => ({
    locale: 'vi' as 'vi' | 'en',
    perms: new Set<string>(['UAV_CREATE', 'UAV_UPDATE', 'UAV_STATUS_UPDATE', 'UAV_MAINTENANCE_CREATE', 'UAV_MAINTENANCE_VIEW', 'STATION_VIEW']),
    uavsQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(async () => ({isError: false})),
        data: [] as Uav[],
    },
    stationsQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(async () => ({isError: false})),
        data: [{id: 1, name: 'Station Alpha'}],
    },
    detailQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(async () => ({isError: false})),
        data: undefined as Uav | undefined,
    },
    historyQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(async () => ({isError: false})),
        data: undefined as {content: Array<{id: number; fromStatus?: string | null; toStatus: string; createdAt: string; changedBy?: string | null; reason?: string | null}>; totalPages: number} | undefined,
    },
    createMutation: {
        isPending: false,
        error: null as unknown,
        mutateAsync: vi.fn(async () => ({})),
    },
    replayQuery: {
        isLoading: false,
        isError: false,
        data: undefined as MissionTelemetryReplay | undefined,
    },
    lifecycleProps: null as {onRefresh?: () => Promise<boolean>; onBusy?: (busy: boolean) => void} | null,
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, role: 'ROLE_ADMIN'},
        permissionsReady: true,
        can: (c: string) => state.perms.has(c),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: state.locale,
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatNumber: (v: number) => String(v),
        formatDate: (v: string) => v,
    }),
}));

vi.mock('@/hooks/useCollection', () => ({
    useCollection: (name: string) => (name === 'uavs' ? state.uavsQuery : state.stationsQuery),
}));

vi.mock('@/hooks/useUavs', () => ({
    useUav: () => state.detailQuery,
    useUavHistory: () => state.historyQuery,
    useUavMutations: () => ({create: state.createMutation}),
}));

vi.mock('@/hooks/useTelemetry', () => ({
    useMissionTelemetryReplay: () => state.replayQuery,
}));

vi.mock('@/components/visuals/UavModelViewer', () => ({
    UavModelViewer: (props: {serial: string; model: string; status: string}) => (
        <div data-testid="uav-3d">{props.serial}|{props.model}|{props.status}</div>
    ),
}));

vi.mock('@/components/uav/UavHealthAnalyticsSection', () => ({
    UavHealthAnalyticsSection: ({onSelectUav}: {onSelectUav: (id: number, tab?: string) => void}) => (
        <button type="button" onClick={() => onSelectUav(2, 'assignment')}>analytics-select</button>
    ),
}));

vi.mock('@/components/uav/UavLifecyclePanel', () => ({
    UavLifecyclePanel: (props: {onRefresh: () => Promise<boolean>; onBusy: (b: boolean) => void}) => {
        state.lifecycleProps = props;
        return (
            <div>
                <button type="button" onClick={() => void props.onRefresh()}>lc-refresh</button>
                <button type="button" onClick={() => props.onBusy(true)}>lc-busy-on</button>
                <button type="button" onClick={() => props.onBusy(false)}>lc-busy-off</button>
            </div>
        );
    },
}));

beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function () {
        this.removeAttribute('open');
    };
});

describe('UavPanel branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.history.replaceState({}, '', '/admin/uavs');
        state.perms = new Set(['UAV_CREATE', 'UAV_UPDATE', 'UAV_STATUS_UPDATE', 'UAV_MAINTENANCE_CREATE', 'UAV_MAINTENANCE_VIEW', 'STATION_VIEW']);
        state.createMutation = {isPending: false, error: null, mutateAsync: vi.fn(async () => ({}))};
        state.stationsQuery = {isPending: false, isError: false, error: null, refetch: vi.fn(async () => ({isError: false})), data: [{id: 1, name: 'S1'}]};
        state.historyQuery = {isPending: false, isError: false, error: null, refetch: vi.fn(async () => ({isError: false})), data: {content: [], totalPages: 1}};
    });
    afterEach(cleanup);

    it('covers deep-link ?uav=&tab=, fleet 3D toggle, create form errors/success, drawer tabs, busy guards, permission fallbacks, and history entries', async () => {
        const uav1 = {id: 1, model: 'DJI M30', serialNumber: 'SN-01', manufacturer: 'DJI', status: 'AVAILABLE', stationName: 'S1'} as Uav;
        const uav2 = {id: 2, model: 'DJI T40', serialNumber: 'SN-02', manufacturer: 'DJI', status: 'MAINTENANCE', stationName: ''} as Uav;
        state.uavsQuery.data = [uav1, uav2];
        state.detailQuery.data = uav2;
        state.historyQuery.data = {
            content: [
                {id: 10, fromStatus: null, toStatus: 'AVAILABLE', createdAt: '2026-01-01T00:00:00Z', changedBy: null, reason: null},
                {id: 11, fromStatus: 'AVAILABLE', toStatus: 'MAINTENANCE', createdAt: '2026-01-02T00:00:00Z', changedBy: 'op1', reason: 'SCHEDULED'},
            ],
            totalPages: 2,
        };

        // Deep link directly to uav2 maintenance tab
        window.history.replaceState({}, '', '/admin/uavs?uav=2&tab=maintenance');
        const {rerender} = render(<UavPanel/>);

        // Toggle fleet 3D off and on
        const close3dBtns = screen.getAllByRole('button', {name: 'opsAssets.uav.close3d'});
        fireEvent.click(close3dBtns[0]);
        expect(screen.getByRole('button', {name: 'opsAssets.uav.view3d'})).toBeTruthy();

        // Toggle drawer 3D off to hit modelOnDemand fallback
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uav.close3d'}));
        expect(screen.getByText('opsAssets.uav.modelOnDemand')).toBeTruthy();

        // Trigger lifecycle refresh & busy guard
        fireEvent.click(screen.getByText('lc-refresh'));
        await waitFor(() => expect(state.uavsQuery.refetch).toHaveBeenCalled());

        fireEvent.click(screen.getByText('lc-busy-on'));
        // While busy, switching tabs or selecting uav from analytics is blocked
        fireEvent.click(screen.getByText('analytics-select'));
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.activity'}));
        fireEvent.click(screen.getByText('lc-busy-off'));

        // Switch through all tabs: assignment (with stations error), activity (populated + empty), media, overview
        state.stationsQuery.error = new Error('stations down');
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.assignment'}));
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.activity'}));
        expect(screen.getByText(/opsAssets\.uav\.newStatus/)).toBeTruthy();
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.media'}));
        expect(screen.getByText('opsAssets.uav.mediaNote')).toBeTruthy();
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.overview'}));
        expect(screen.getByText('opsAssets.uav.overviewNote')).toBeTruthy();

        // Remove management perms and visit maintenance/assignment -> shows noManagePermission
        state.perms = new Set(['UAV_CREATE']);
        rerender(<UavPanel/>);
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.maintenance'}));
        expect(screen.getByText('opsAssets.uav.noManagePermission')).toBeTruthy();

        // Close drawer -> clears URL
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.state.close'}));

        // Open create form, fill fields, submit error (non-field) then success
        fireEvent.click(screen.getByRole('button', {name: /opsAssets\.uav\.add/}));
        fireEvent.change(document.getElementById('uav-model')!, {target: {value: 'Matrice 350'}});
        fireEvent.change(document.getElementById('uav-serial')!, {target: {value: 'SN-350'}});
        fireEvent.change(document.getElementById('uav-maker')!, {target: {value: 'DJI'}});

        state.createMutation.mutateAsync.mockRejectedValueOnce(new Error('dup serial'));
        state.createMutation.error = new ApiError(500, 'Err', 'dup serial', '/uavs');
        fireEvent.submit(document.querySelector('form')!);
        await waitFor(() => expect(state.createMutation.mutateAsync).toHaveBeenCalledTimes(1));

        state.createMutation.mutateAsync.mockResolvedValueOnce({});
        state.createMutation.error = null;
        fireEvent.submit(document.querySelector('form')!);
        await waitFor(() => expect(state.createMutation.mutateAsync).toHaveBeenCalledTimes(2));

        // Click table detail & maintenance buttons
        state.perms = new Set(['UAV_MAINTENANCE_CREATE', 'UAV_STATUS_UPDATE']);
        rerender(<UavPanel/>);
        fireEvent.click(screen.getAllByRole('button', {name: 'opsAssets.uav.openDetail'})[0]);
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uav.completeMaintenance'}));
    });
});

describe('Mission3DReplayAndTerrainCard full branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        state.locale = 'vi';
        state.replayQuery = {isLoading: false, isError: false, data: undefined};
    });
    afterEach(() => {
        vi.useRealTimers();
        cleanup();
    });

    const sample = (i: number) => ({
        timestamp: `2026-01-01T00:00:0${i}Z`,
        distanceFromStartMeters: i * 100,
        terrainElevationMeters: 50 + i * 5,
        altitudeAglMeters: 30,
        clearanceMeters: 30,
        groundSpeedMs: 8.5,
        batteryPct: 90 - i * 5,
        pitchDeg: 2.5,
        rollDeg: -1.5,
        headingDeg: 180,
        gimbalPitchDeg: -45,
    });

    it('covers loading, error/null, empty samples, single sample, full playback (1x/2x/wrap), reset, scrubber, and en/vi + safe/unsafe clearance', () => {
        // 1. Loading skeleton
        state.replayQuery = {isLoading: true, isError: false, data: undefined};
        const {rerender} = render(<Mission3DReplayAndTerrainCard missionId={1}/>);
        expect(document.querySelector('.animate-pulse')).toBeTruthy();

        // 2. Error -> null
        state.replayQuery = {isLoading: false, isError: true, data: undefined};
        rerender(<Mission3DReplayAndTerrainCard missionId={1}/>);
        expect(document.body.textContent).toBe('');

        // 3. Empty samples (vi) + unsafe clearance + missing optional props
        state.replayQuery = {
            isLoading: false,
            isError: false,
            data: {
                samples: [],
                totalDistanceMeters: 0,
                terrainClearanceSafe: false,
                minClearanceMeters: 5,
                maxAltitudeMeters: 20,
                airframeClass: '' as MissionTelemetryReplay['airframeClass'],
            } as unknown as MissionTelemetryReplay,
        };
        rerender(<Mission3DReplayAndTerrainCard missionId={5}/>);
        expect(screen.getByText(/Cảnh báo Độ cao thấp/)).toBeTruthy();
        expect(screen.getByText(/Chưa đủ mẫu hành trình/)).toBeTruthy();
        expect(screen.getByText('0.0° / 0.0°')).toBeTruthy();
        expect(screen.getByText('0° / -45°')).toBeTruthy();

        // 4. English + unsafe + empty samples
        state.locale = 'en';
        rerender(<Mission3DReplayAndTerrainCard missionId={5} missionCode="MSN-5"/>);
        expect(screen.getByText(/Low Clearance/)).toBeTruthy();
        expect(screen.getByText(/Insufficient telemetry samples/)).toBeTruthy();

        // 5. English + safe + 2 samples -> play at 1x, toggle 2x, advance timer to wrap around, scrub, reset
        state.replayQuery = {
            isLoading: false,
            isError: false,
            data: {
                samples: [sample(0), sample(1)],
                totalDistanceMeters: 100,
                terrainClearanceSafe: true,
                minClearanceMeters: 30,
                maxAltitudeMeters: 80,
                airframeClass: 'FIXED_WING',
                uavSerialNumber: 'FW-01',
                uavModel: 'Wing-X',
            } as unknown as MissionTelemetryReplay,
        };
        rerender(<Mission3DReplayAndTerrainCard missionId={5} missionCode="MSN-5"/>);
        expect(screen.getByText(/Terrain Safe/)).toBeTruthy();

        // Click Replay 3D -> becomes Pause, advance to next frame then wrap back to 0 (stops playing)
        fireEvent.click(screen.getByRole('button', {name: 'Replay 3D'}));
        expect(screen.getByRole('button', {name: 'Pause'})).toBeTruthy();
        act(() => {
            vi.advanceTimersByTime(650);
        });
        // Switch to 2x speed and advance to wrap
        fireEvent.click(screen.getByRole('button', {name: '1x'}));
        expect(screen.getByRole('button', {name: '2x'})).toBeTruthy();
        act(() => {
            vi.advanceTimersByTime(320);
        });
        expect(screen.getByRole('button', {name: 'Replay 3D'})).toBeTruthy();

        // Toggle speed back to 1x, scrub slider, click Reset
        fireEvent.click(screen.getByRole('button', {name: '2x'}));
        const slider = screen.getByRole('slider');
        fireEvent.change(slider, {target: {value: '1'}});
        fireEvent.click(screen.getByRole('button', {name: 'Reset'}));

        // Vietnamese + safe + 2 samples
        state.locale = 'vi';
        rerender(<Mission3DReplayAndTerrainCard missionId={5} missionCode="MSN-5"/>);
        expect(screen.getByText(/Độ cao Địa hình An toàn/)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Phát lại 3D'}));
        expect(screen.getByRole('button', {name: 'Tạm dừng'})).toBeTruthy();
    });
});
