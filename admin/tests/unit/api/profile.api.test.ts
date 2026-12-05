import {afterEach, describe, expect, it, vi} from 'vitest';
import {avatarService, profileService} from '@/api/profile.api';

describe('api/profile.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('avatarService performs 3-step presigned upload (omit credentials on storage PUT) and confirms mediaId', async () => {
        const calls: Array<{url: string; method: string; credentials?: RequestCredentials; headers: Headers; body?: BodyInit | null}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    credentials: init.credentials,
                    headers: new Headers(init.headers),
                    body: init.body,
                });
                if (url.endsWith('/avatar/upload-url')) {
                    return Response.json({mediaId: 77, url: 'https://r2.example.com/avatars/77?sig=abc'});
                }
                if (url.startsWith('https://r2.example.com/')) {
                    return new Response(null, {status: 204});
                }
                return Response.json({avatarUrl: 'https://cdn.example.com/77.png'});
            }),
        );

        const file = new File(['pngbytes'], 'avatar.png', {type: 'image/png'});
        const result = await avatarService.upload(file);
        await avatarService.remove();

        expect(result).toEqual({avatarUrl: 'https://cdn.example.com/77.png'});
        expect(calls.map(c => c.method)).toEqual(['POST', 'PUT', 'PUT', 'DELETE']);
        expect(JSON.parse(calls[0].body as string)).toEqual({
            originalName: 'avatar.png',
            contentType: 'image/png',
            size: file.size,
        });
        expect(calls[1].credentials).toBe('omit');
        expect(calls[1].headers.get('if-none-match')).toBe('*');
        expect(calls[1].headers.get('content-type')).toBe('image/png');
        expect(JSON.parse(calls[2].body as string)).toEqual({mediaId: 77});
        expect(new URL(calls[3].url).pathname).toBe('/api/v1/users/profile/avatar');
    });

    it('profileService handles profile patch normalization, password change, billing update, and deletion policy/action', async () => {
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

        const validRevision = 'a'.repeat(64);
        await profileService.get();
        await profileService.update({fullName: '  Nguyen An ', phoneNumber: ' 0901234567 '}, validRevision);
        await profileService.changePassword('Old#1', 'New#2', 'New#2');
        await profileService.getBilling();
        await profileService.updateBilling({companyName: 'UAV Co', taxId: '0101234567'} as never, 3);
        await profileService.getDeletionPolicy();
        await profileService.deleteOwnAccount({password: 'New#2', confirmation: 'DELETE'} as never);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
            'GET /api/v1/users/profile',
            'PATCH /api/v1/users/profile',
            'POST /api/v1/users/profile/password',
            'GET /api/v1/users/profile/billing',
            'PUT /api/v1/users/profile/billing',
            'GET /api/v1/users/profile/deletion-policy',
            'POST /api/v1/users/profile/delete',
        ]);
        expect(JSON.parse(calls[1].body!)).toEqual({
            fullName: 'Nguyen An',
            phoneNumber: '0901234567',
            expectedRevision: validRevision,
        });
        expect(JSON.parse(calls[4].body!)).toEqual({expectedVersion: 3, companyName: 'UAV Co', taxId: '0101234567'});
    });
});
