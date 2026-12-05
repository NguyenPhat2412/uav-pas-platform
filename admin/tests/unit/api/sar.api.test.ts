import {afterEach, describe, expect, it, vi} from 'vitest';
import {sarService} from '@/api/sar.api';

describe('api/sar.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('routes SAR cockpit missions, AI detections/tasks/verify, rescue dispatch, RTH, and default flight plan parameters', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                return Response.json({ok: true});
            }),
        );

        await sarService.missions();
        await sarService.missions(true);
        await sarService.detections(12);
        await sarService.tasks(12);
        await sarService.verify(99, true);
        await sarService.dispatchRescue(12, {uavId: 4, priority: 'URGENT'});
        await sarService.returnToHome(12);
        await sarService.flightPlan(12, 21.02, 105.85);
        await sarService.flightPlan(12, 21.02, 105.85, 80, 16);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/sar/missions?includeClosed=false',
            'GET /api/v1/sar/missions?includeClosed=true',
            'GET /api/v1/ai/missions/12/detections',
            'GET /api/v1/ai/missions/12/tasks',
            'PATCH /api/v1/ai/detections/99/verify',
            'POST /api/v1/sar/missions/12/dispatch-rescue',
            'POST /api/v1/sar/missions/12/return-to-home',
            'POST /api/v1/sar/flight-plan',
            'POST /api/v1/sar/flight-plan',
        ]);
        expect(JSON.parse(calls[4].body!)).toEqual({verified: true});
        expect(JSON.parse(calls[7].body!)).toEqual({
            missionId: 12,
            lkpLat: 21.02,
            lkpLng: 105.85,
            sweepWidthMeters: 60,
            maxLegs: 12,
        });
        expect(JSON.parse(calls[8].body!)).toEqual({
            missionId: 12,
            lkpLat: 21.02,
            lkpLng: 105.85,
            sweepWidthMeters: 80,
            maxLegs: 16,
        });
    });

    it('propagates 403/500 errors on SAR dispatch', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));
        await expect(sarService.dispatchRescue(12, {})).rejects.toMatchObject({status: 403});
    });
});
