import {describe, expect, it, vi} from 'vitest';
import {avatarService, profileService} from '@/api/profile.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

const VALID_REV = 'b'.repeat(64);

describe('api/profile.api', () => {
    it('executes 3-step avatar upload without leaking API credentials to storage and supports avatar removal', async () => {
        const calls: Array<{url: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({url, init});
            if (url.endsWith('/avatar/upload-url')) return json({mediaId: 12, url: 'https://r2.test/avatar/12'});
            if (url === 'https://r2.test/avatar/12') return new Response(null, {status: 200});
            if (url.endsWith('/avatar') && init.method === 'PUT') return json({avatarUrl: 'https://cdn.test/12.webp'});
            if (init.method === 'DELETE') return new Response(null, {status: 204});
            return new Response('err', {status: 500});
        }));

        const file = new File([new Uint8Array(128)], 'me.webp', {type: 'image/webp'});
        await expect(avatarService.upload(file)).resolves.toEqual({avatarUrl: 'https://cdn.test/12.webp'});
        await avatarService.remove();

        expect(calls[0].url).toBe('http://localhost:8080/api/v1/users/profile/avatar/upload-url');
        expect(JSON.parse(String(calls[0].init.body))).toEqual({originalName: 'me.webp', contentType: 'image/webp', size: 128});
        expect(calls[1].init.method).toBe('PUT');
        expect(calls[1].init.credentials).toBe('omit');
        expect(new Headers(calls[1].init.headers).get('If-None-Match')).toBe('*');
        expect(JSON.parse(String(calls[2].init.body))).toEqual({mediaId: 12});
        expect(calls[3].init.method).toBe('DELETE');
    });

    it('routes profile get, revision-checked patch, password change, billing, and account deletion', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({ok: true});
        }));

        await profileService.get();
        await profileService.update({fullName: '  An  ', phoneNumber: ' 0901234567 '}, VALID_REV);
        await profileService.changePassword('old', 'new', 'new');
        await profileService.getBilling();
        await profileService.updateBilling({
            organizationName: 'Corp',
            taxCode: '0123',
            billingEmail: 'b@c.vn',
            billingAddress: 'HN',
            emergencyContactName: 'B',
            emergencyContactPhone: '0909',
        }, 4);
        await profileService.getDeletionPolicy();
        await profileService.deleteOwnAccount({confirmationPhrase: 'DELETE'});

        expect(calls[1]).toEqual({
            url: 'http://localhost:8080/api/v1/users/profile',
            method: 'PATCH',
            body: {fullName: 'An', phoneNumber: '0901234567', expectedRevision: VALID_REV},
        });
        expect(calls[2]).toEqual({
            url: 'http://localhost:8080/api/v1/users/profile/password',
            method: 'POST',
            body: {currentPassword: 'old', newPassword: 'new', confirmPassword: 'new'},
        });
        expect(calls[4]).toEqual({
            url: 'http://localhost:8080/api/v1/users/profile/billing',
            method: 'PUT',
            body: {
                expectedVersion: 4,
                organizationName: 'Corp',
                taxCode: '0123',
                billingEmail: 'b@c.vn',
                billingAddress: 'HN',
                emergencyContactName: 'B',
                emergencyContactPhone: '0909',
            },
        });
        expect(calls[5].url).toBe('http://localhost:8080/api/v1/users/profile/deletion-policy');
        expect(calls[6]).toEqual({
            url: 'http://localhost:8080/api/v1/users/profile/delete',
            method: 'POST',
            body: {confirmationPhrase: 'DELETE'},
        });
    });

    it('rejects profile update before fetch when revision hash is invalid', () => {
        expect(() => profileService.update({fullName: 'An', phoneNumber: '0901'}, 'bad-rev')).toThrow();
    });
});
