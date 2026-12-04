// @vitest-environment jsdom
import {beforeEach, describe, expect, it} from 'vitest';
import {claimWelcome, clearWelcomeFlags} from '@/lib/welcome-flag';

describe('lib/welcome-flag', () => {
    beforeEach(() => {
        sessionStorage.clear();
    });

    it('greets a user once per session, isolates different users, and resets on clearWelcomeFlags', () => {
        expect(claimWelcome(42)).toBe(true);
        expect(claimWelcome(42)).toBe(false);
        expect(claimWelcome(99)).toBe(true);

        sessionStorage.setItem('unrelated_key', 'keep');
        clearWelcomeFlags();

        expect(claimWelcome(42)).toBe(true);
        expect(sessionStorage.getItem('unrelated_key')).toBe('keep');
    });
});
