// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {avatarService, profileService} from '@/api/profile.api';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('avatarService and profileService', () => {
    beforeEach(() => {
        localStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-prof';
    });

    it('avatarService.upload requests signed URL, PUTs without cookies/CSRF, then confirms avatar', async () => {
        const calls: Array<{url: string; init: RequestInit}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({url, init});
            if (url.endsWith('/avatar/upload-url')) return json({mediaId: 61, url: 'https://r2.test/avatar/61'});
            if (url === 'https://r2.test/avatar/61') return new Response(null, {status: 200});
            return json({avatarUrl: 'https://cdn.test/61.jpg'});
        }));

        const res = await avatarService.upload(new File(['img'], 'me.png', {type: 'image/png'}));
        await avatarService.remove();

        expect(res).toEqual({avatarUrl: 'https://cdn.test/61.jpg'});
        expect(calls[1].init.credentials).toBe('omit');
        expect(new Headers(calls[1].init.headers).get('If-None-Match')).toBe('*');
        expect(new Headers(calls[1].init.headers).get('x-xsrf-token')).toBeNull();
        expect(JSON.parse(String(calls[2].init.body))).toEqual({mediaId: 61});
        expect(calls[3].init.method).toBe('DELETE');
    });

    it('profileService wires profile update (with revision), password, billing, and account deletion', async () => {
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

        const revision = 'a'.repeat(64);
        await profileService.get();
        await profileService.update({fullName: '  An  ', phoneNumber: ' 0901234567 '}, revision);
        await profileService.changePassword('old', 'new', 'new');
        await profileService.getBilling();
        await profileService.updateBilling({
            organizationName: 'UAV Co', taxCode: '0101', billingEmail: 'a@b.vn',
            billingAddress: 'HN', emergencyContactName: null, emergencyContactPhone: null,
        }, 3);
        await profileService.getDeletionPolicy();
        await profileService.deleteOwnAccount({confirmationPhrase: 'DELETE', currentPassword: 'old', reason: 'done'});

        expect(calls).toEqual([
            {method: 'GET', path: '/api/v1/users/profile', body: undefined},
            {method: 'PATCH', path: '/api/v1/users/profile', body: {fullName: 'An', phoneNumber: '0901234567', expectedRevision: revision}},
            {method: 'POST', path: '/api/v1/users/profile/password', body: {currentPassword: 'old', newPassword: 'new', confirmPassword: 'new'}},
            {method: 'GET', path: '/api/v1/users/profile/billing', body: undefined},
            {
                method: 'PUT',
                path: '/api/v1/users/profile/billing',
                body: {
                    expectedVersion: 3, organizationName: 'UAV Co', taxCode: '0101',
                    billingEmail: 'a@b.vn', billingAddress: 'HN', emergencyContactName: null, emergencyContactPhone: null,
                },
            },
            {method: 'GET', path: '/api/v1/users/profile/deletion-policy', body: undefined},
            {method: 'POST', path: '/api/v1/users/profile/delete', body: {confirmationPhrase: 'DELETE', currentPassword: 'old', reason: 'done'}},
        ]);
    });
});
