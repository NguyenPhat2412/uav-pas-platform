// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {customerMissionService} from '@/api/customer-missions.api';
import type {MissionInput} from '@/types/customer';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const baseMission: MissionInput = {
    missionType: 'AREA_INSPECTION',
    title: '  Khảo sát điện mặt trời  ',
    description: 'Kiểm tra pin',
    requestedDate: '2026-07-01',
    startTime: '2026-07-01T08:00',
    expectedEndTime: '2026-07-01T10:00',
    locationName: ' Ninh Thuận ',
    serviceId: 5,
    priority: 'NORMAL',
    latitude: 11.56,
    longitude: 108.99,
};

describe('customerMissionService', () => {
    beforeEach(() => {
        localStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-cm';
    });

    it('builds mission list filters, availability params, flight sites, and review/report/timeline routes', async () => {
        const calls: Array<{method: string; path: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({
                method: init.method ?? 'GET',
                path: u.pathname + u.search,
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({});
        }));

        await customerMissionService.services();
        await customerMissionService.flightSites();
        await customerMissionService.createFlightSite({name: 'Site A', latitude: 21, longitude: 105});
        await customerMissionService.deleteFlightSite(9);
        await customerMissionService.missions('solar', 1, 'DRAFT', 'AREA_INSPECTION', undefined, {projectId: 3, statusGroup: 'PENDING'});
        await customerMissionService.missions();
        await customerMissionService.mission(12);
        await customerMissionService.validateMission(baseMission);
        await customerMissionService.availability('2026-07-01T08:00', '2026-07-01T10:00');
        await customerMissionService.create(baseMission);
        await customerMissionService.clone(12);
        await customerMissionService.submit(12);
        await customerMissionService.getReview(12);
        await customerMissionService.inspectionReport(12);
        await customerMissionService.upsertReview(12, {rating: 5, comment: 'Rất tốt'});
        await customerMissionService.timeline(12);
        await customerMissionService.media(12);
        await customerMissionService.confirmMedia(12, 77);
        await customerMissionService.attachMedia(12, 77, 'INPUT');
        await customerMissionService.upsertPermit(12, {
            permitNumber: 'GP-01', permitAuthority: 'CAAV', validFrom: '2026-07-01T00:00:00',
            validUntil: '2026-07-02T00:00:00', maxAltitudeMeters: 100, permitMediaId: null, note: null,
        });
        await customerMissionService.verifyPermit(12, {approved: true, note: 'OK'});
        await customerMissionService.download(77);

        expect(calls.map(c => `${c.method} ${c.path}`)).toEqual([
            'GET /api/v1/uav-services',
            'GET /api/v1/flight-sites',
            'POST /api/v1/flight-sites',
            'DELETE /api/v1/flight-sites/9',
            'GET /api/v1/missions?size=20&page=1&search=solar&status=DRAFT&missionType=AREA_INSPECTION&projectId=3&statusGroup=PENDING',
            'GET /api/v1/missions?size=20&page=0',
            'GET /api/v1/missions/12',
            'POST /api/v1/missions/validate',
            'GET /api/v1/missions/availability?startTime=2026-07-01T08%3A00&endTime=2026-07-01T10%3A00',
            'POST /api/v1/missions',
            'POST /api/v1/missions/12/clone',
            'POST /api/v1/missions/12/submit',
            'GET /api/v1/missions/12/review',
            'GET /api/v1/missions/12/inspection-report',
            'PUT /api/v1/missions/12/review',
            'GET /api/v1/missions/12/timeline',
            'GET /api/v1/missions/12/media',
            'POST /api/v1/missions/12/media/77/confirm',
            'POST /api/v1/missions/12/media',
            'PUT /api/v1/missions/12/permit',
            'POST /api/v1/missions/12/permit/verify',
            'GET /api/v1/media/77/download-url',
        ]);
    });

    it('update enforces expectedVersion via missionDraftUpdatePayload and cancel omits blank reason', async () => {
        const calls: Array<{method: string; path: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({
                method: init.method ?? 'GET',
                path: u.pathname,
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({});
        }));

        expect(() => customerMissionService.update(12, baseMission, -1)).toThrow(/phiên bản/);
        await customerMissionService.update(12, baseMission, 4);
        await customerMissionService.cancel(12, '   ');
        await customerMissionService.cancel(12, '  Đổi lịch bay  ');

        expect(calls[0]).toMatchObject({
            method: 'PATCH',
            path: '/api/v1/missions/12',
            body: expect.objectContaining({expectedVersion: 4, title: 'Khảo sát điện mặt trời'}),
        });
        expect(calls[1].body).toBeUndefined();
        expect(calls[2].body).toEqual({reason: 'Đổi lịch bay'});
    });

    it('classifies media MIME types on requestMediaUpload and omits cookies/CSRF on signed uploadFile PUT', async () => {
        const calls: Array<{url: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({url: String(input), init});
            return json({mediaId: 1, url: 'https://r2.test/put'});
        }));

        await customerMissionService.requestMediaUpload(12, new File(['v'], 'clip.mp4', {type: 'video/mp4'}));
        await customerMissionService.requestMediaUpload(12, new File(['i'], 'pic.png', {type: 'image/png'}));
        await customerMissionService.requestMediaUpload(12, new File(['d'], 'raw.bin', {type: ''}));
        await customerMissionService.uploadFile('https://r2.test/put', new File(['d'], 'raw.bin', {type: ''}));

        expect(JSON.parse(String(calls[0].init.body)).type).toBe('VIDEO');
        expect(JSON.parse(String(calls[1].init.body)).type).toBe('IMAGE');
        expect(JSON.parse(String(calls[2].init.body))).toMatchObject({type: 'DOCUMENT', contentType: 'application/octet-stream'});

        const putHeaders = new Headers(calls[3].init.headers);
        expect(calls[3].init.credentials).toBe('omit');
        expect(putHeaders.get('If-None-Match')).toBe('*');
        expect(putHeaders.get('Content-Type')).toBe('application/octet-stream');
        expect(putHeaders.get('x-xsrf-token')).toBeNull();
    });
});
