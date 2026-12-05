import {afterEach, describe, expect, test, vi} from 'vitest';
import {MOBILE_SIMULATION_POLL_MS, simulationService} from '@/api/simulation.api';
import {ApiError} from '@/lib/api/client';

vi.mock('react-native', () => ({Platform: {OS: 'ios'}}));
vi.mock('expo-secure-store', () => ({
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: vi.fn(async () => null),
    setItemAsync: vi.fn(async () => undefined),
    deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: vi.fn(async () => null),
        setItem: vi.fn(async () => undefined),
        removeItem: vi.fn(async () => undefined),
    },
}));


describe('simulationService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('lists sessions/runs, starts, rehearses mission with optional weather params, sends command, and stops', async () => {
        expect(MOBILE_SIMULATION_POLL_MS).toBe(2000);
        const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
            new Response(init?.method === 'DELETE' ? null : JSON.stringify({ok: true}), {
                status: init?.method === 'DELETE' ? 204 : 200,
                headers: {'content-type': 'application/json'},
            }),
        );
        vi.stubGlobal('fetch', fetchMock);

        await simulationService.list();
        await simulationService.runs();
        await simulationService.runs({uavId: 7, missionId: 44});
        await simulationService.start({uavId: 7, missionId: 44} as never);
        await simulationService.rehearseMission({missionId: 44, windSpeedMs: 8, windDirectionDeg: 180, timeScale: 4});
        await simulationService.rehearseMission({missionId: 45});
        await simulationService.command({uavId: 7, command: 'RTL' as never});
        await simulationService.stop(7);

        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/simulation\/sessions$/);
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/simulation\/runs$/);
        expect(fetchMock.mock.calls[2]?.[0]).toContain('/api/v1/simulation/runs?uavId=7&missionId=44');
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/simulation\/sessions$/);
        expect(fetchMock.mock.calls[4]?.[0]).toContain(
            '/api/v1/simulation/rehearse-mission/44?windSpeedMs=8&windDirectionDeg=180&timeScale=4',
        );
        expect(fetchMock.mock.calls[5]?.[0]).toMatch(/\/api\/v1\/simulation\/rehearse-mission\/45$/);
        expect(fetchMock.mock.calls[6]?.[0]).toMatch(/\/api\/v1\/simulation\/sessions\/7\/commands$/);
        expect(JSON.parse(String((fetchMock.mock.calls[6]?.[1] as RequestInit).body))).toEqual({command: 'RTL'});
        expect(fetchMock.mock.calls[7]?.[0]).toMatch(/\/api\/v1\/simulation\/sessions\/7$/);
        expect((fetchMock.mock.calls[7]?.[1] as RequestInit).method).toBe('DELETE');
    });

    test('propagates 409 ApiError when simulation session already running', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({message: 'Already active'}), {status: 409, headers: {'content-type': 'application/json'}})));
        await expect(simulationService.start({uavId: 7} as never)).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 409,
        );
    });
});
