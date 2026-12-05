import {describe, expect, test} from 'vitest';
import {profileKeys} from '@/shared/hooks/profile-query-keys';

describe('shared/hooks/profile-query-keys', () => {
    test('builds profile, billing, 2FA, and deletion policy keys under user scope', () => {
        expect(profileKeys.own(8)).toEqual(['session', 8, 'profile']);
        expect(profileKeys.billing(8)).toEqual(['session', 8, 'profile', 'billing']);
        expect(profileKeys.twoFactor(8)).toEqual(['session', 8, 'profile', '2fa-status']);
        expect(profileKeys.deletionPolicy(8)).toEqual(['session', 8, 'profile', 'deletion-policy']);
    });
});
