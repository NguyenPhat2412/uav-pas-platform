import {afterEach, describe, expect, it, vi} from 'vitest';
import {claimWelcome, clearWelcomeFlags} from '@/lib/welcome-flag';

describe('lib/welcome-flag', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('claims welcome once per user per session and clears only welcome keys on sign-out', () => {
        const backing: Record<string, string> = {other_key: 'keep'};
        const fakeSessionStorage = new Proxy(backing, {
            get(target, prop: string) {
                if (prop === 'getItem') return (k: string) => target[k] ?? null;
                if (prop === 'setItem') return (k: string, v: string) => {
                    target[k] = v;
                };
                if (prop === 'removeItem') return (k: string) => {
                    delete target[k];
                };
                return target[prop];
            },
        });
        vi.stubGlobal('sessionStorage', fakeSessionStorage);

        expect(claimWelcome(7)).toBe(true);
        expect(claimWelcome(7)).toBe(false);
        expect(claimWelcome(8)).toBe(true);

        clearWelcomeFlags();
        expect(backing.other_key).toBe('keep');
        expect(claimWelcome(7)).toBe(true);
    });

    it('falls back to true and does not throw when sessionStorage is blocked', () => {
        vi.stubGlobal('sessionStorage', {
            getItem: () => {
                throw new Error('SecurityError');
            },
            setItem: () => {
                throw new Error('SecurityError');
            },
            removeItem: () => {
                throw new Error('SecurityError');
            },
        });

        expect(claimWelcome(1)).toBe(true);
        expect(() => clearWelcomeFlags()).not.toThrow();
    });
});
