import {beforeEach, describe, expect, it, vi} from 'vitest';
import type {MissionInput} from '@/types/mission.types';

const calls = vi.hoisted(() => [] as Array<{method: string; path: string; body?: unknown; headers?: Record<string, string>}>);

vi.mock('@/lib/api', async () => {
    const {API_ROUTES} = await import('@/lib/api/routes');
    return {
        API_ROUTES,
        apiClient: Object.fromEntries(
            ['get', 'post', 'put', 'patch', 'delete'].map(method => [
                method,
                async (path: string, body?: unknown) => {
                    calls.push({method, path, body});
                    return {};
                },
            ]),
        ),
        apiRequest: async (path: string, opts?: RequestInit) => {
            calls.push({method: opts?.method ?? 'GET', path, body: opts?.body, headers: opts?.headers as Record<string, string>});
            return undefined;
        },
    };
});

import {missionService} from '@/api/missions.api';

describe('missionService', () => {
    beforeEach(() => {
        calls.length = 0;
    });

    it('builds list queries, lifecycle transitions, resource assignment, and redispatch payloads', async () => {
        await missionService.services();
        await missionService.list({status: 'READY', missionType: 'AREA_INSPECTION', search: 'hanoi'});
        await missionService.dispatchResources(5);
        await missionService.redispatchResource(5, 'operator', 2, 9, ' Đổi ca ');
        await missionService.redispatchEquipment(5, 3, 11, null, null, ' Hoàn trả ');
        await missionService.operatorAvailability('2026-07-01T08:00', '2026-07-01T10:00', 7);
        await missionService.get(5);
        await missionService.create({title: 'T'} as MissionInput);
        await missionService.update(5, {title: 'T2'} as Omit<MissionInput, 'missionType'>);
        await missionService.submit(5);
        await missionService.cancel(5);
        await missionService.confirm(5);
        await missionService.reject(5, '  Sai tọa độ  ');
        await missionService.ready(5);
        await missionService.start(5);
        await missionService.accept(5, 4);
        await missionService.reportConflict(5, '  Trùng lịch  ');
        await missionService.complete(5, '  Hoàn tất  ', '  Pin 80%  ');
        await missionService.fail(5, '  Gió lớn  ', '  Hạ cánh an toàn  ');
        await missionService.forceFail(5, '  Mất liên lạc  ', '   ');
        await missionService.assignStation(5, 1);
        await missionService.assignUav(5, 2);
        await missionService.replaceUav(5, 2, 3, '  Đổi pin  ');
        await missionService.unassignUav(5, 3, '  Bảo trì  ');
        await missionService.assignOperator(5, 4);
        await missionService.reserveEquipment(5, 8, 2);

        expect(calls[1].path).toBe('/api/v1/missions?size=50&status=READY&missionType=AREA_INSPECTION&search=hanoi');
        expect(calls[3]).toEqual({
            method: 'post',
            path: '/api/v1/missions/5/redispatch-operator',
            body: {expectedVersion: 2, replacementId: 9, reason: 'Đổi ca'},
        });
        expect(calls[12].path).toBe('/api/v1/missions/5/reject?reason=Sai%20t%E1%BB%8Da%20%C4%91%E1%BB%99');
        expect(calls[19]).toEqual({
            method: 'post',
            path: '/api/v1/missions/5/force-fail',
            body: {reason: 'Mất liên lạc', notes: undefined},
        });
    });

    it('wires media upload classification, permits, preflight, logbook, dispatch candidates, and reports', async () => {
        await missionService.media(5);
        await missionService.attachMedia(5, 10, 'OUTPUT');
        await missionService.requestMediaUpload(5, new File(['a'], 'v.mp4', {type: 'video/mp4'}));
        await missionService.requestMediaUpload(5, new File(['a'], 'p.jpg', {type: 'image/jpeg'}));
        await missionService.requestMediaUpload(5, new File(['a'], 'r.pdf', {type: 'application/pdf'}));
        await missionService.uploadFile('https://r2.test/m5', new File(['a'], 'r.pdf', {type: 'application/pdf'}));
        await missionService.confirmMedia(5, 10);
        await missionService.upsertPermit(5, {
            permitNumber: 'P1', permitAuthority: 'CAAV', validFrom: '2026-07-01T00:00:00',
            validUntil: '2026-07-02T00:00:00', maxAltitudeMeters: 100, permitMediaId: null, note: null,
        });
        await missionService.verifyPermit(5, {approved: true, note: 'OK'});
        await missionService.timeline(5);
        await missionService.dashboard();
        await missionService.availability('2026-07-01T08:00', '2026-07-01T10:00');
        await missionService.clone(5);
        await missionService.getReview(5);
        await missionService.getPreflight(5);
        await missionService.upsertPreflight(5, {checklist: {}} as never);
        await missionService.operatorLogbook();
        await missionService.operatorLogbook(7);
        await missionService.dispatchCandidates(5);
        await missionService.autoAssign(5);
        await missionService.inspectionReport(5);

        expect((calls[2].body as {type: string}).type).toBe('VIDEO');
        expect((calls[3].body as {type: string}).type).toBe('IMAGE');
        expect((calls[4].body as {type: string}).type).toBe('DOCUMENT');
        expect(calls[5].headers).toEqual({'If-None-Match': '*', 'Content-Type': 'application/pdf'});
        expect(calls[16].path).toBe('/api/v1/missions/operator-logbook');
        expect(calls[17].path).toBe('/api/v1/missions/operator-logbook?operatorId=7');
        expect(calls[19].path).toBe('/api/v1/missions/5/auto-assign');
    });
});
