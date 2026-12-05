import {afterEach, describe, expect, it, vi} from 'vitest';
import {customerMissionService} from '@/api/customer-missions.api';

describe('api/customer-missions.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('covers mission CRUD, draft patch normalization, permits, reviews, and media upload type inference', async () => {
        const calls: Array<{url: string; method: string; headers: Headers; body?: BodyInit | null; credentials?: RequestCredentials}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    headers: new Headers(init.headers),
                    body: init.body,
                    credentials: init.credentials,
                });
                return Response.json({id: 1});
            }),
        );

        await customerMissionService.services();
        await customerMissionService.flightSites();
        await customerMissionService.createFlightSite({name: 'Site A', latitude: 21, longitude: 105} as never);
        await customerMissionService.deleteFlightSite(4);
        await customerMissionService.missions('hanoi', 1, 'DRAFT', 'AREA_INSPECTION');
        await customerMissionService.mission(10);
        await customerMissionService.validateMission({title: 'T'});
        await customerMissionService.availability('2026-12-05T08:00:00Z', '2026-12-05T10:00:00Z');
        await customerMissionService.create({title: 'New'} as never);
        await customerMissionService.clone(10);
        await customerMissionService.update(
            10,
            {
                title: '  Updated  ',
                missionType: 'AREA_INSPECTION',
                serviceId: 2,
                description: ' desc ',
                priority: 'HIGH',
                requestedDate: '2026-12-05',
                locationName: ' Ha Noi ',
                latitude: 21.02,
                longitude: 105.85,
                startTime: '2026-12-05T08:00:00Z',
                expectedEndTime: '2026-12-05T10:00:00Z',
            } as never,
            3,
        );
        await customerMissionService.submit(10);
        await customerMissionService.cancel(10);
        await customerMissionService.getReview(10);
        await customerMissionService.inspectionReport(10);
        await customerMissionService.upsertReview(10, {rating: 5, comment: 'Great'} as never);
        await customerMissionService.timeline(10);
        await customerMissionService.media(10);

        const videoFile = new File(['v'], 'flight.mp4', {type: 'video/mp4'});
        const imageFile = new File(['i'], 'photo.png', {type: 'image/png'});
        const docFile = new File(['d'], 'permit.bin', {type: ''});
        await customerMissionService.requestMediaUpload(10, videoFile);
        await customerMissionService.requestMediaUpload(10, imageFile);
        await customerMissionService.requestMediaUpload(10, docFile);
        await customerMissionService.uploadFile('https://r2.example.com/signed?k=1', docFile);
        await customerMissionService.confirmMedia(10, 99);
        await customerMissionService.attachMedia(10, 99, 'INPUT');
        await customerMissionService.upsertPermit(10, {permitNumber: 'GP-01'} as never);
        await customerMissionService.verifyPermit(10, {approved: true} as never);
        await customerMissionService.download(99);

        expect(calls[4].url).toContain('/api/v1/missions?size=20&page=1&search=hanoi&status=DRAFT&missionType=AREA_INSPECTION');
        expect(JSON.parse(calls[10].body as string)).toMatchObject({expectedVersion: 3, title: 'Updated'});

        // Video -> VIDEO, Image -> IMAGE, unknown/empty -> DOCUMENT + application/octet-stream
        expect(JSON.parse(calls[18].body as string)).toMatchObject({type: 'VIDEO', contentType: 'video/mp4'});
        expect(JSON.parse(calls[19].body as string)).toMatchObject({type: 'IMAGE', contentType: 'image/png'});
        expect(JSON.parse(calls[20].body as string)).toMatchObject({type: 'DOCUMENT', contentType: 'application/octet-stream'});

        // External presigned upload omits API credentials and sets If-None-Match: *
        expect(calls[21].method).toBe('PUT');
        expect(calls[21].credentials).toBe('omit');
        expect(calls[21].headers.get('if-none-match')).toBe('*');
        expect(calls[21].headers.get('content-type')).toBe('application/octet-stream');

        expect(new URL(calls[22].url).pathname).toBe('/api/v1/missions/10/media/99/confirm');
        expect(JSON.parse(calls[23].body as string)).toEqual({mediaId: 99, mediaRole: 'INPUT'});
        expect(calls[24].method).toBe('PUT');
        expect(calls[25].method).toBe('POST');
        expect(new URL(calls[26].url).pathname).toBe('/api/v1/media/99/download-url');
    });

    it('localizes permit error codes on verify/submit 400 responses', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'MISSION_PERMIT_REQUIRED'}, {status: 400})));
        await expect(customerMissionService.submit(10)).rejects.toMatchObject({
            status: 400,
            code: 'MISSION_PERMIT_REQUIRED',
        });
    });
});
