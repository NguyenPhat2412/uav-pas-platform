import {describe, expect, it, vi} from 'vitest';
import {customerMissionService} from '@/api/customer-missions.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/customer-missions.api', () => {
    it('routes mission CRUD, flight sites, availability, reviews, permits, and media upload safely', async () => {
        const calls: Array<{url: string; method: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({url: String(input), method: init.method ?? 'GET', init});
            return init.method === 'DELETE' || init.method === 'PUT' && String(input).includes('r2.test')
                ? new Response(null, {status: 204})
                : json({ok: true});
        }));

        await customerMissionService.services();
        await customerMissionService.flightSites();
        await customerMissionService.createFlightSite({name: 'Site A'} as never);
        await customerMissionService.deleteFlightSite(5);
        await customerMissionService.missions('solar', 2, 'READY', 'AREA_INSPECTION');
        await customerMissionService.mission(10);
        await customerMissionService.validateMission({title: 'Test'});
        await customerMissionService.availability('2026-06-01T08:00', '2026-06-01T10:00');
        await customerMissionService.create({title: 'New'} as never);
        await customerMissionService.clone(10);
        await customerMissionService.update(10, {
            title: '  Updated  ',
            missionType: 'AREA_INSPECTION',
            requestedDate: '2026-06-01',
            startTime: '2026-06-01T08:00',
            expectedEndTime: '2026-06-01T10:00',
            locationName: '  HN  ',
            latitude: 21,
            longitude: 105,
        }, 3);
        await customerMissionService.submit(10);
        await customerMissionService.cancel(10);
        await customerMissionService.getReview(10);
        await customerMissionService.inspectionReport(10);
        await customerMissionService.upsertReview(10, {rating: 5, comment: 'Good'} as never);
        await customerMissionService.timeline(10);
        await customerMissionService.media(10);

        const video = new File([new Uint8Array(10)], 'clip.mp4', {type: 'video/mp4'});
        const image = new File([new Uint8Array(10)], 'photo.png', {type: 'image/png'});
        const raw = new File([new Uint8Array(10)], 'notes.bin', {type: ''});
        await customerMissionService.requestMediaUpload(10, video);
        await customerMissionService.requestMediaUpload(10, image);
        await customerMissionService.requestMediaUpload(10, raw);
        await customerMissionService.uploadFile('https://r2.test/put?sig=1', raw);
        await customerMissionService.confirmMedia(10, 99);
        await customerMissionService.attachMedia(10, 99, 'OUTPUT');
        await customerMissionService.upsertPermit(10, {permitNumber: 'GP-1'} as never);
        await customerMissionService.verifyPermit(10, {approved: true, note: null});
        await customerMissionService.download(99);

        expect(calls[4].url).toBe('http://localhost:8080/api/v1/missions?size=20&page=2&search=solar&status=READY&missionType=AREA_INSPECTION');
        expect(JSON.parse(String(calls[10].init.body))).toMatchObject({title: 'Updated', locationName: 'HN', expectedVersion: 3});
        expect(JSON.parse(String(calls[18].init.body))).toMatchObject({type: 'VIDEO', contentType: 'video/mp4'});
        expect(JSON.parse(String(calls[19].init.body))).toMatchObject({type: 'IMAGE', contentType: 'image/png'});
        expect(JSON.parse(String(calls[20].init.body))).toMatchObject({type: 'DOCUMENT', contentType: 'application/octet-stream'});
        // Presigned PUT to external storage omits credentials and sets If-None-Match: *
        expect(calls[21].init.credentials).toBe('omit');
        expect(new Headers(calls[21].init.headers).get('If-None-Match')).toBe('*');
        expect(new Headers(calls[21].init.headers).get('Content-Type')).toBe('application/octet-stream');
        expect(calls[26].url).toBe('http://localhost:8080/api/v1/media/99/download-url');
    });

    it('rejects draft update before network when expectedVersion is invalid', () => {
        expect(() => customerMissionService.update(10, {title: 'x', locationName: 'y'} as never, -1)).toThrow();
    });
});
