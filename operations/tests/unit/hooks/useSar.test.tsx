// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {sarKeys} from '@/hooks/sar-query-keys';
import {
    useSarDetections,
    useSarDispatchRescue,
    useSarFlightPlan,
    useSarMissions,
    useSarReturnToHome,
    useSarTasks,
    useSarVerifyDetection,
} from '@/hooks/useSar';
import type {AiDetection} from '@/types/sar.types';

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 12}}),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function createWrapper(client?: QueryClient) {
    const qc = client ?? new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    function Wrapper({children}: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }
    return {qc, Wrapper};
}

const sampleDetection: AiDetection = {
    id: 501,
    missionId: 42,
    uavId: 8,
    label: 'PERSON',
    confidence: 0.94,
    latitude: 16.0544,
    longitude: 108.2022,
    verified: false,
    detectedAt: '2026-06-01T08:00:00Z',
};

describe('hooks/useSar', () => {
    afterEach(cleanup);

    it('loads SAR missions, detections, and AI tasks', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/detections')) return json([sampleDetection]);
            if (url.includes('/tasks')) return json([{id: 1, taskType: 'SCAN'}]);
            return json([{missionId: 42, title: 'SAR Sơn Trà'}]);
        }));

        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            missions: useSarMissions({enabled: true}),
            detections: useSarDetections(42),
            tasks: useSarTasks(42),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.missions.data).toHaveLength(1);
            expect(result.current.detections.data).toEqual([sampleDetection]);
            expect(result.current.tasks.data).toHaveLength(1);
        });
    });

    it('verifies a detection by toggling verified and patching the detection cache in place', async () => {
        const calls: Array<{url: string; body: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({url: String(input), body: init.body ? JSON.parse(String(init.body)) : undefined});
            return json({...sampleDetection, verified: true});
        }));

        const {qc, Wrapper} = createWrapper();
        const other: AiDetection = {...sampleDetection, id: 502, label: 'BOAT'};
        qc.setQueryData(sarKeys.detections(12, 42), [sampleDetection, other]);

        const onSuccess = vi.fn();
        const {result} = renderHook(() => useSarVerifyDetection(42, {onSuccess}), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync(sampleDetection);
        });

        expect(calls[0].url).toContain('/detections/501/verify');
        expect(calls[0].body).toEqual({verified: true});
        expect(onSuccess).toHaveBeenCalledTimes(1);

        const cached = qc.getQueryData<AiDetection[]>(sarKeys.detections(12, 42));
        expect(cached).toEqual([{...sampleDetection, verified: true}, other]);
    });

    it('dispatches rescue with formatted coordinates, returns to home, and requests flight plan', async () => {
        const calls: Array<{url: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({url: String(input), body: init.body ? JSON.parse(String(init.body)) : undefined});
            return json({status: 'OK', waypoints: []});
        }));

        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

        const {result} = renderHook(() => ({
            rescue: useSarDispatchRescue(42),
            rth: useSarReturnToHome(42),
            plan: useSarFlightPlan({missionId: 42, lkpLatitude: 16.05, lkpLongitude: 108.2}),
        }), {wrapper: Wrapper});

        await act(async () => {
            await result.current.rescue.mutateAsync(sampleDetection);
            await result.current.rth.mutateAsync();
            await result.current.plan.mutateAsync();
        });

        expect(calls[0].body).toMatchObject({
            detectionId: 501,
            label: 'PERSON',
            coordinates: '16.0544, 108.2022',
            verified: false,
        });
        expect(calls[1].url).toContain('/42/return-to-home');
        expect(calls[2].url).toContain('/flight-plan');
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: sarKeys.missions(12)});
    });
});
