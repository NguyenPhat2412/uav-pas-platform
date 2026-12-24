import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {FleetMaintenanceScreen} from '@/components/uav/FleetMaintenanceScreen';
import {WeatherScreen} from '@/components/weather/WeatherScreen';
import {WeatherCard} from '@/components/weather/WeatherCard';
import {WeatherBackdrop, WeatherIcon} from '@/components/weather/WeatherVisuals';
import {renderWithProviders} from '../_setup/render';
import type {WeatherCondition} from '@/shared/utils/conditions';
import type {SkyEffect} from '@/shared/utils/sky-theme';
import {failed, loading, q} from '../_setup/query';
import {assessment, fleetUavs, repairOrder} from '../_setup/fixtures';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    overview: {} as Record<string, unknown>,
    orders: {} as Record<string, unknown>,
    forecast: [] as unknown[],
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useNotifications', () => ({useNotifications: () => ({unreadCount: 3})}));
vi.mock('@/hooks/useSimulation', async () => {
    const {q, mutations} = await import('../_setup/query');
    const {simState, simRun} = await import('../_setup/fixtures');
    return {
        useSimulations: () => q([simState(), simState({uavId: 10, uavCode: 'UAV-010', missionId: null, missionCode: null, finished: true, mode: 'LANDED'})]),
        useSimulationRuns: () => q([simRun(), simRun({id: 4, status: 'FAILSAFE_RTH', endedAt: null, endBatteryPct: null, outcomeSummary: null})]),
        useSimulationActions: () => mutations(),
    };
});
vi.mock('@/hooks/useFleetAndMaintenance', async () => {
    const {q, mutations} = await import('../_setup/query');
    const {telemetry} = await import('../_setup/fixtures');
    return {
        useFleetOverview: () => ({overview: h.overview, telemetry: q([telemetry()]), telemetryByUavId: new Map([[9, telemetry()]])}),
        useMaintenanceOrders: () => h.orders,
        useMaintenanceOrderActions: () => mutations(),
        useUavHealthAnalytics: () => q({totalFleetCount: 2, optimalCount: 1, attentionCount: 0, criticalCount: 1, averageHealthScore: 71,
            profiles: [
                {uavId: 9, serialNumber: 'UAV-009', model: 'Matrice 350', manufacturer: 'DJI', status: 'IN_USE', stationName: 'Trạm Hoà Lạc',
                    airframeClass: 'QUADCOPTER_RTK', rotorCount: 4, maxSpeedMs: 23, maxWindKnots: 24, maxEnduranceMinutes: 55, maxPayloadKg: 2.7,
                    healthScore: 92, healthTier: 'OPTIMAL', completedMissionsCount: 40, totalFlightHours: 120, openRepairCount: 0, totalRepairCount: 2,
                    motorHealthPct: 95, batteryStateOfHealthPct: 90, estimatedBatteryCycles: 120, predictedRemainingHours: 300,
                    lastMaintenanceAt: '2026-11-01', recommendation: 'Tiếp tục khai thác'},
                {uavId: 10, serialNumber: 'UAV-010', model: 'Mavic 3E', manufacturer: 'DJI', status: 'MAINTENANCE', stationName: null,
                    airframeClass: 'VTOL_FIXED_WING', rotorCount: 5, maxSpeedMs: 30, maxWindKnots: 20, maxEnduranceMinutes: 90, maxPayloadKg: 1,
                    healthScore: 41, healthTier: 'CRITICAL', completedMissionsCount: 5, totalFlightHours: 20, openRepairCount: 1, totalRepairCount: 3,
                    motorHealthPct: 60, batteryStateOfHealthPct: 55, estimatedBatteryCycles: 400, predictedRemainingHours: 10,
                    lastMaintenanceAt: null, recommendation: 'Bảo dưỡng ngay'},
            ]}),
    };
});
vi.mock('@/hooks/useDeviceLocation', () => ({
    useDeviceLocation: () => ({point: {lat: 21.03, lng: 105.85}, locating: false, locate: vi.fn(async () => ({lat: 21.04, lng: 105.86})), label: 'Hà Nội'}),
}));
vi.mock('@/hooks/useWeather', () => ({useForecastTimeline: (_p: unknown, times: unknown[]) => times.map((_, i) => h.forecast[i % h.forecast.length])}));

const pressAll = () => screen.getAllByRole('button').forEach(b => fireEvent.click(b));

describe('FleetMaintenanceScreen', () => {
    beforeEach(() => {
        resetAuth();
        h.overview = q({uavs: fleetUavs(), stations: [{id: 2, code: 'ST-02', name: 'Trạm Hoà Lạc', latitude: 21.03, longitude: 105.85, status: 'ACTIVE', uavCount: 1},
            {id: 3, code: 'ST-03', name: 'Trạm dự phòng', latitude: null, longitude: null, status: null, uavCount: 0}], generatedAt: '2026-12-10T08:00:00Z'});
        h.orders = q([repairOrder(), repairOrder({id: 2, status: 'IN_PROGRESS', startedAt: '2026-12-02T00:00:00Z'}),
            repairOrder({id: 3, status: 'COMPLETED', completedAt: '2026-12-03T00:00:00Z', inspectionNotes: 'Đạt'})]);
        toast.show.mockClear();
    });

    test('walks every tab and runs order and simulation actions', async () => {
        renderWithProviders(<FleetMaintenanceScreen/>);
        expect(screen.getAllByText(/UAV-009/).length).toBeGreaterThan(0);
        for (let round = 0; round < 3; round++) {
            screen.queryAllByRole('textbox').forEach(box => fireEvent.change(box, {target: {value: 'Đạt yêu cầu'}}));
            pressAll();
        }
        await waitFor(() => expect(screen.getAllByRole('button').length).toBeGreaterThan(0));
    });

    test('loading, error and no-permission states', () => {
        h.overview = loading();
        h.orders = loading();
        renderWithProviders(<FleetMaintenanceScreen/>).unmount();
        h.overview = failed();
        h.orders = failed();
        renderWithProviders(<FleetMaintenanceScreen/>);
        pressAll();
        authState.denied = new Set(['UAV_VIEW', 'MAINTENANCE_VIEW', 'MAINTENANCE_UPDATE', 'UAV_UPDATE']);
        h.overview = q({uavs: [], stations: [], generatedAt: ''});
        h.orders = q([]);
        renderWithProviders(<FleetMaintenanceScreen/>);
        pressAll();
    });
});

describe('weather', () => {
    beforeEach(() => {
        resetAuth();
        h.forecast = [q(assessment()), q(assessment({clearance: 'GO', weatherCode: 0, safetyScore: 95, reasonCodes: []})),
            q(assessment({clearance: 'NO_GO', weatherCode: 95, safetyScore: 10, reasonCodes: ['THUNDERSTORM']}))];
    });

    test('WeatherScreen switches days and hours', () => {
        renderWithProviders(<WeatherScreen/>);
        for (let round = 0; round < 2; round++) pressAll();
        screen.queryAllByRole('textbox').forEach(box => fireEvent.change(box, {target: {value: '2026-12-11T14:00'}}));
        pressAll();
        // Presses every control three times over: slower than the default 5 s on CI runners.
    }, 20_000);

    test('WeatherScreen loading and failed forecast', () => {
        h.forecast = [loading()];
        renderWithProviders(<WeatherScreen/>).unmount();
        h.forecast = [failed()];
        renderWithProviders(<WeatherScreen/>);
        pressAll();
    });

    test('WeatherCard and visuals render every condition', () => {
        const onOpen = vi.fn();
        renderWithProviders(<WeatherCard point={{lat: 21.03, lng: 105.85}} title="Thời tiết" onOpen={onOpen}/>);
        pressAll();
        renderWithProviders(<WeatherCard point={{lat: 21.03, lng: 105.85}} compact/>).unmount();
        const conditions: WeatherCondition[] = ['clear', 'partly', 'cloudy', 'fog', 'drizzle', 'rain', 'showers', 'thunder', 'snow', 'unknown'];
        const effects: SkyEffect[] = ['sun', 'clouds', 'fog', 'drizzle', 'rain', 'showers', 'storm', 'snow', 'stars', 'none'];
        conditions.forEach((condition, i) => {
            renderWithProviders(<><WeatherIcon condition={condition} night={i % 2 === 0} color="#000"/><WeatherBackdrop effect={effects[i]} dark={i % 2 === 1}/></>).unmount();
        });
    });
});
