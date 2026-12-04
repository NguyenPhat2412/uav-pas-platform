// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {mediaService} from '@/api/media.api';
import type {MediaAsset} from '@/types/resources';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('mediaService', () => {
    beforeEach(() => {
        localStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-media';
    });

    it('upload registers media, PUTs to signed storage without credentials/CSRF, confirms, and reports steps', async () => {
        const steps: string[] = [];
        const calls: Array<{url: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({url, init});
            if (url.endsWith('/api/v1/media')) return json({id: 33, status: 'PENDING'});
            if (url.endsWith('/api/v1/media/33/upload-url')) return json({url: 'https://r2.test/media/33'});
            if (url === 'https://r2.test/media/33') return new Response(null, {status: 200});
            if (url.endsWith('/api/v1/media/33/confirm')) return json({id: 33, status: 'READY'});
            return json({ok: true});
        }));

        const asset = await mediaService.upload(
            new File(['vid'], 'flight.mp4', {type: 'video/mp4'}),
            {link: {type: 'MISSION', id: 7}, visibility: 'PRIVATE', onStep: s => steps.push(s)},
        );

        expect(asset).toEqual({id: 33, status: 'PENDING'});
        expect(steps).toEqual(['registering', 'uploading', 'confirming']);
        expect(JSON.parse(String(calls[0].init.body))).toMatchObject({
            type: 'VIDEO',
            linkedEntityType: 'MISSION',
            linkedEntityId: 7,
            visibility: 'PRIVATE',
        });
        expect(calls[2].init.credentials).toBe('omit');
        expect(new Headers(calls[2].init.headers).get('If-None-Match')).toBe('*');
        expect(new Headers(calls[2].init.headers).get('x-xsrf-token')).toBeNull();
    });

    it('upload resumes existing asset without re-registering and aborts before confirm on PUT failure', async () => {
        const calls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            calls.push(url);
            if (url.endsWith('/upload-url')) return json({url: 'https://r2.test/media/88'});
            if (url === 'https://r2.test/media/88') return new Response('Denied', {status: 403});
            return json({});
        }));

        await expect(
            mediaService.upload(new File(['x'], 'a.pdf', {type: 'application/pdf'}), {existing: {id: 88} as MediaAsset}),
        ).rejects.toThrow();

        expect(calls.some(u => u.endsWith('/api/v1/media'))).toBe(false);
        expect(calls.some(u => u.endsWith('/confirm'))).toBe(false);
    });

    it('lists, gets downloadUrl, and deletes media assets', async () => {
        const calls: Array<{method: string; path: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({method: init.method ?? 'GET', path: u.pathname + u.search});
            return json({});
        }));

        await mediaService.listMedia(2);
        await mediaService.downloadUrl(19);
        await mediaService.deleteMedia(19);

        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/media?page=2&size=20'},
            {method: 'GET', path: '/api/v1/media/19/download-url'},
            {method: 'DELETE', path: '/api/v1/media/19'},
        ]);
    });
});
