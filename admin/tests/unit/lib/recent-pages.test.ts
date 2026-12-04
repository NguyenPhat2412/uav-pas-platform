import {afterEach, describe, expect, it, vi} from 'vitest';
import {
    ADMIN_RECENT_PAGES_KEY,
    parseRecentPages,
    readRecentPages,
    rememberRecentPage,
} from '@/lib/recent-pages';

describe('lib/recent-pages', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('parseRecentPages filters non-strings, caps at 6, and handles malformed JSON', () => {
        expect(parseRecentPages(null)).toEqual([]);
        expect(parseRecentPages('{broken')).toEqual([]);
        expect(parseRecentPages('{"a":1}')).toEqual([]);
        expect(
            parseRecentPages(JSON.stringify(['/a', 123, '/b', null, '/c', '/d', '/e', '/f', '/g'])),
        ).toEqual(['/a', '/b', '/c', '/d', '/e', '/f']);
    });

    it('rememberRecentPage moves revisited href to front, enforces cap of 6, and tolerates storage errors', () => {
        const store = new Map<string, string>();
        vi.stubGlobal('localStorage', {
            getItem: (k: string) => store.get(k) ?? null,
            setItem: (k: string, v: string) => {
                store.set(k, v);
            },
        });

        for (const href of ['/1', '/2', '/3', '/4', '/5', '/6', '/7']) {
            rememberRecentPage(ADMIN_RECENT_PAGES_KEY, href);
        }
        expect(readRecentPages(ADMIN_RECENT_PAGES_KEY)).toEqual(['/7', '/6', '/5', '/4', '/3', '/2']);

        // Revisiting /4 moves it to front without duplicating
        rememberRecentPage(ADMIN_RECENT_PAGES_KEY, '/4');
        expect(readRecentPages(ADMIN_RECENT_PAGES_KEY)).toEqual(['/4', '/7', '/6', '/5', '/3', '/2']);

        // Storage throwing does not crash
        vi.stubGlobal('localStorage', {
            getItem: () => {
                throw new Error('QuotaExceeded');
            },
            setItem: () => {
                throw new Error('QuotaExceeded');
            },
        });
        expect(readRecentPages(ADMIN_RECENT_PAGES_KEY)).toEqual([]);
        expect(() => rememberRecentPage(ADMIN_RECENT_PAGES_KEY, '/x')).not.toThrow();
    });
});
