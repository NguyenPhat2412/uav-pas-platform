import {describe, expect, it, vi} from 'vitest';
import {missionService} from '@/api/missions.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/missions.api (real apiClient)', () => {
    it('routes list, dispatch, lifecycle, assignment, media, permit, preflight, logbook, and report endpoints', async () => {
        const calls: Array<{url: string; method: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({url: String(input), method: init.method ?? 'GET', init});
            return String(input).includes('storage.test') ? new Response(null, {status: 200}) : json({ok: true});
        }));

        await missionService.services();
        await missionService.list({status: 'READY', missionType: 'AREA_INSPECTION', search: 'solar'});
        await missionService.dispatchResources(10);
        await missionService.operatorAvailability('2026-06-01T08:00', '2026-06-01T10:00', 5);
        await missionService.get(10);
        await missionService.create({title: 'M1'} as never);
        await missionService.update(10, {title: 'M2'} as never);
        await missionService.submit(10);
        await missionService.cancel(10);
        await missionService.confirm(10);
        await missionService.ready(10);
        await missionService.start(10);
        await missionService.forceFail(10, '  Mất tín hiệu  ', '  Ghi chú  ');
        await missionService.assignStation(10, 2);
        await missionService.assignUav(10, 3);
        await missionService.assignOperator(10, 4);
        await missionService.media(10);
        await missionService.attachMedia(10, 88, 'OUTPUT');
        await missionService.uploadFile('https://storage.test/m10', new File(['x'], 'a.jpg', {type: 'image/jpeg'}));
        await missionService.confirmMedia(10, 88);
        await missionService.upsertPermit(10, {permitNumber: 'GP-9'} as never);
        await missionService.verifyPermit(10, {approved: true, note: 'OK'});
        await missionService.timeline(10);
        await missionService.dashboard();
        await missionService.availability('2026-06-01T08:00', '2026-06-01T10:00');
        await missionService.clone(10);
        await missionService.getReview(10);
        await missionService.getPreflight(10);
        await missionService.upsertPreflight(10, {batteryChecked: true} as never);
        await missionService.operatorLogbook();
        await missionService.operatorLogbook(4);
        await missionService.dispatchCandidates(10);
        await missionService.autoAssign(10);
        await missionService.inspectionReport(10);

        expect(calls[1].url).toBe('http://localhost:8080/api/v1/missions?size=50&status=READY&missionType=AREA_INSPECTION&search=solar');
        expect(calls[2].url).toBe('http://localhost:8080/api/v1/missions/10/dispatch-resources');
        expect(calls[3].url).toBe('http://localhost:8080/api/v1/missions/availability?startTime=2026-06-01T08%3A00&endTime=2026-06-01T10%3A00&operatorId=5');
        expect(JSON.parse(String(calls[12].init.body))).toEqual({reason: 'Mất tín hiệu', notes: 'Ghi chú'});
        expect(JSON.parse(String(calls[13].init.body))).toEqual({resourceId: 2, quantity: 1});
        expect(calls[18].init.credentials).toBe('omit');
        expect(new Headers(calls[18].init.headers).get('If-None-Match')).toBe('*');
        expect(calls[29].url).toBe('http://localhost:8080/api/v1/missions/operator-logbook');
        expect(calls[30].url).toBe('http://localhost:8080/api/v1/missions/operator-logbook?operatorId=4');
        expect(calls[32]).toMatchObject({url: 'http://localhost:8080/api/v1/missions/10/auto-assign', method: 'POST'});
        expect(calls[33].url).toBe('http://localhost:8080/api/v1/missions/10/inspection-report');
    });

    it('propagates 409 permit/airspace violations on start', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'MISSION_PERMIT_REQUIRED'}, 409)));
        await expect(missionService.start(10)).rejects.toMatchObject({status: 409, code: 'MISSION_PERMIT_REQUIRED'});
    });
});
