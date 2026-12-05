// @vitest-environment jsdom
import {beforeEach, describe, expect, it} from 'vitest';
import {
    OPERATIONS_RECENT_PAGES_KEY,
    parseRecentPages,
    readRecentPages,
    rememberRecentPage,
} from '@/lib/recent-pages';

describe('lib/recent-pages', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('parses valid string arrays up to 6 entries and rejects malformed or non-array payloads', () => {
        expect(parseRecentPages(null)).toEqual([]);
        expect(parseRecentPages('{bad')).toEqual([]);
        expect(parseRecentPages('{"a":1}')).toEqual([]);
        expect(parseRecentPages(JSON.stringify(['/a', 123, '/b', '/c', '/d', '/e', '/f', '/g']))).toEqual([
            '/a', '/b', '/c', '/d', '/e', '/f',
        ]);
    });

    it('deduplicates, moves revisited page to front, and caps history at 6', () => {
        for (const href of ['/1', '/2', '/3', '/4', '/5', '/6', '/7']) {
            rememberRecentPage(OPERATIONS_RECENT_PAGES_KEY, href);
        }
        expect(readRecentPages(OPERATIONS_RECENT_PAGES_KEY)).toEqual(['/7', '/6', '/5', '/4', '/3', '/2']);

        rememberRecentPage(OPERATIONS_RECENT_PAGES_KEY, '/4');
        expect(readRecentPages(OPERATIONS_RECENT_PAGES_KEY)).toEqual(['/4', '/7', '/6', '/5', '/3', '/2']);
    });
});
