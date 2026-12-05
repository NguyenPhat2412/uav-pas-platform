import {describe, expect, it, vi} from 'vitest';
import {mediaService} from '@/api/media.api';
import type {MediaAsset} from '@/types/resources';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/media.api', () => {
    it('executes 3-step upload (register -> presigned PUT without API credentials -> confirm) and reports progress steps', async () => {
        const calls: Array<{url: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({url, init});
            if (url.endsWith('/api/v1/media') && init.method === 'POST') return json({id: 33, originalName: 'clip.mp4'});
            if (url.endsWith('/api/v1/media/33/upload-url')) return json({url: 'https://storage.test/obj/33?sig=ok'});
            if (url === 'https://storage.test/obj/33?sig=ok') return new Response(null, {status: 200});
            if (url.endsWith('/api/v1/media/33/confirm')) return json({id: 33, confirmed: true});
            return new Response('unexpected', {status: 500});
        }));

        const steps: string[] = [];
        const file = new File([new Uint8Array(64)], 'clip.mp4', {type: 'video/mp4'});
        const asset = await mediaService.upload(file, {
            link: {type: 'MISSION', id: 7},
            visibility: 'PRIVATE',
            onStep: step => steps.push(step),
        });

        expect(asset).toEqual({id: 33, originalName: 'clip.mp4'});
        expect(steps).toEqual(['registering', 'uploading', 'confirming']);
        expect(JSON.parse(String(calls[0].init.body))).toMatchObject({
            originalName: 'clip.mp4',
            contentType: 'video/mp4',
            size: 64,
            type: 'VIDEO',
            linkedEntityType: 'MISSION',
            linkedEntityId: 7,
            visibility: 'PRIVATE',
        });
        expect(calls[2].init.method).toBe('PUT');
        expect(calls[2].init.credentials).toBe('omit');
        expect(new Headers(calls[2].init.headers).get('If-None-Match')).toBe('*');
    });

    it('resumes upload using existing asset without re-registering, and routes list/downloadUrl/deleteMedia', async () => {
        const calls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push(`${init.method ?? 'GET'} ${url}`);
            if (url.endsWith('/upload-url')) return json({url: 'https://storage.test/resume'});
            if (url === 'https://storage.test/resume') return new Response(null, {status: 200});
            if (init.method === 'DELETE') return new Response(null, {status: 204});
            return json({ok: true});
        }));

        const existing = {id: 77} as MediaAsset;
        const img = new File(['x'], 'a.png', {type: 'image/png'});
        await mediaService.upload(img, {existing});
        await mediaService.listMedia(2);
        await mediaService.downloadUrl(77);
        await mediaService.deleteMedia(77);

        expect(calls).toEqual([
            'GET http://localhost:8080/api/v1/media/77/upload-url',
            'PUT https://storage.test/resume',
            'POST http://localhost:8080/api/v1/media/77/confirm',
            'GET http://localhost:8080/api/v1/media?page=2&size=20',
            'GET http://localhost:8080/api/v1/media/77/download-url',
            'DELETE http://localhost:8080/api/v1/media/77',
        ]);
    });

    it('aborts before confirm when storage PUT returns 403', async () => {
        const calls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            calls.push(url);
            if (url.endsWith('/api/v1/media')) return json({id: 1});
            if (url.endsWith('/upload-url')) return json({url: 'https://storage.test/fail'});
            if (url === 'https://storage.test/fail') return new Response('denied', {status: 403});
            return json({});
        }));

        await expect(mediaService.upload(new File(['a'], 'doc.pdf', {type: 'application/pdf'}))).rejects.toMatchObject({status: 403});
        expect(calls.some(u => u.includes('/confirm'))).toBe(false);
    });
});
