import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {avatarService, profileService} from '@/api/profile.api';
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
    new Response(body === undefined ? null : JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('avatarService & profileService', () => {
    beforeEach(async () => {
        await sessionStore.save({accessToken: 'jwt-prof', refreshToken: 'ref-prof'});
    });

    afterEach(() => vi.unstubAllGlobals());

    test('avatarService uploads via presigned PUT without Bearer token and removes avatar', async () => {
        const blob = new Blob([new Uint8Array(512)], {type: 'image/png'});
        const signedUrl = 'https://storage.test/avatars/u1.png?sig=xyz';
        const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
            if (url.startsWith('file://')) return {blob: async () => blob} as unknown as Response;
            if (url === signedUrl) return new Response(null, {status: 200});
            if (url.endsWith('/avatar/upload-url')) return json({mediaId: 33, url: signedUrl});
            if (init?.method === 'DELETE') return new Response(null, {status: 204});
            return json({avatarUrl: '/api/v1/users/1/avatar?v=2'});
        });
        vi.stubGlobal('fetch', fetchMock);

        const uploaded = await avatarService.upload({
            uri: 'file:///tmp/face.png',
            name: 'face.png',
            contentType: 'image/png',
            size: 512,
        });
        expect(uploaded).toEqual({avatarUrl: '/api/v1/users/1/avatar?v=2'});

        const putCall = fetchMock.mock.calls.find(c => c[0] === signedUrl);
        expect((putCall?.[1] as RequestInit).headers).toEqual({'If-None-Match': '*', 'Content-Type': 'image/png'});
        const confirmCall = fetchMock.mock.calls.find(c => String(c[0]).endsWith('/api/v1/users/profile/avatar'));
        expect(JSON.parse(String((confirmCall?.[1] as RequestInit).body))).toEqual({mediaId: 33});

        await avatarService.remove();
        expect((fetchMock.mock.calls.at(-1)?.[1] as RequestInit).method).toBe('DELETE');
    });

    test('profileService gets/updates profile, changes password, manages billing profile, and deletes own account', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json({ok: true}));
        vi.stubGlobal('fetch', fetchMock);

        const rev = 'a'.repeat(64);
        await profileService.get();
        await profileService.update({fullName: '  Le Minh  ', phoneNumber: ' 0901234567 '} as never, rev);
        await profileService.changePassword('old123', 'new12345', 'new12345');
        await profileService.getBilling();
        await profileService.updateBilling({companyName: 'UAV Co', taxCode: '0101234567'} as never, 2);
        await profileService.getDeletionPolicy();
        await profileService.deleteOwnAccount({confirmationPhrase: '  DELETE  ', currentPassword: 'pw', reason: '  Moving  '});
        await profileService.deleteOwnAccount({confirmationPhrase: '  DELETE  ', reason: '   '});

        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/users\/profile$/);
        expect((fetchMock.mock.calls[1]?.[1] as RequestInit).method).toBe('PATCH');
        expect(JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body))).toMatchObject({
            expectedRevision: rev,
            fullName: 'Le Minh',
        });
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/users\/profile\/password$/);
        expect(JSON.parse(String((fetchMock.mock.calls[4]?.[1] as RequestInit).body))).toMatchObject({expectedVersion: 2, companyName: 'UAV Co'});
        expect(fetchMock.mock.calls[5]?.[0]).toMatch(/\/api\/v1\/users\/profile\/deletion-policy$/);
        expect(JSON.parse(String((fetchMock.mock.calls[6]?.[1] as RequestInit).body))).toEqual({
            confirmationPhrase: 'DELETE',
            currentPassword: 'pw',
            reason: 'Moving',
        });
        expect(JSON.parse(String((fetchMock.mock.calls[7]?.[1] as RequestInit).body))).toEqual({
            confirmationPhrase: 'DELETE',
        });
    });

    test('surfaces 400 ApiError on invalid password change', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Current password is incorrect'}, 400)));
        await expect(profileService.changePassword('bad', 'new12345', 'new12345')).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 400,
        );
    });
});
