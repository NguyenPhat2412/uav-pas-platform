import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {mediaService} from '@/api/media.api';
import {ApiError} from '@/lib/api/client';
import {sessionStore} from '@/lib/api/session';

vi.mock('react-native', () => ({Platform: {OS: 'ios'}}));
vi.mock('expo-secure-store', () => ({
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: vi.fn(async () => null),
    setItemAsync: vi.fn(async () => undefined),
    deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: vi.fn(async () => null),
        setItem: vi.fn(async () => undefined),
        removeItem: vi.fn(async () => undefined),
    },
}));


const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('mediaService', () => {
    beforeEach(async () => {
        await sessionStore.save({accessToken: 'jwt-media', refreshToken: 'ref-media'});
    });

    afterEach(() => vi.unstubAllGlobals());

    test('requests fresh download URL for media ID', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json({url: 'https://cdn.test/signed', expiresInSeconds: 300}));
        vi.stubGlobal('fetch', fetchMock);

        await expect(mediaService.downloadUrl(44)).resolves.toEqual({url: 'https://cdn.test/signed', expiresInSeconds: 300});
        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/media\/44\/download-url$/);
    });

    test('uploadToMission infers IMAGE/VIDEO/DOCUMENT type, PUTs without Bearer, confirms, and attaches role', async () => {
        const blob = new Blob([new Uint8Array([1, 2, 3])]);
        const signedUrl = 'https://storage.test/mission-upload?sig=abc';

        for (const [contentType, expectedType, role] of [
            ['image/jpeg', 'IMAGE', 'INPUT'],
            ['video/mp4', 'VIDEO', 'OUTPUT'],
            ['application/pdf', 'DOCUMENT', 'DOCUMENT'],
        ] as const) {
            const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
                if (url.startsWith('file://')) return {blob: async () => blob} as unknown as Response;
                if (url === signedUrl) return new Response(null, {status: 200});
                if (url.endsWith('/media/upload-url')) return json({mediaId: 91, url: signedUrl});
                return json({id: 91, mediaRole: role});
            });
            vi.stubGlobal('fetch', fetchMock);

            await mediaService.uploadToMission(
                15,
                {uri: 'file:///tmp/asset', name: 'asset.bin', contentType, size: 1234},
                role,
            );

            const reqCall = fetchMock.mock.calls.find(c => String(c[0]).endsWith('/missions/15/media/upload-url'));
            expect(JSON.parse(String((reqCall?.[1] as RequestInit).body))).toEqual({
                originalName: 'asset.bin',
                contentType,
                size: blob.size,
                type: expectedType,
            });

            const putCall = fetchMock.mock.calls.find(c => c[0] === signedUrl);
            expect((putCall?.[1] as RequestInit).headers).toEqual({'If-None-Match': '*', 'Content-Type': contentType});

            const confirmCall = fetchMock.mock.calls.find(c => String(c[0]).endsWith('/missions/15/media/91/confirm'));
            expect(confirmCall).toBeDefined();

            const attachCall = fetchMock.mock.calls.find(c => String(c[0]).endsWith('/missions/15/media'));
            expect(JSON.parse(String((attachCall?.[1] as RequestInit).body))).toEqual({mediaId: 91, mediaRole: role});
        }
    });

    test('aborts upload chain when presign fails with 403', async () => {
        const blob = new Blob(['abc'], {type: 'image/jpeg'});
        const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
            if (url.startsWith('file://')) return {blob: async () => blob} as unknown as Response;
            return json({message: 'Forbidden'}, 403);
        });
        vi.stubGlobal('fetch', fetchMock);

        await expect(
            mediaService.uploadToMission(15, {uri: 'file:///a.jpg', name: 'a.jpg', contentType: 'image/jpeg', size: 100}),
        ).rejects.toSatisfy((err: unknown) => err instanceof ApiError && err.status === 403);
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(fetchMock.mock.calls.some(c => String(c[0]).includes('/confirm'))).toBe(false);
    });
});
