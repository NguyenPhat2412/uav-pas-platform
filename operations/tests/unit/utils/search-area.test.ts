import {describe, expect, it} from 'vitest';
import {parseSearchArea} from '@/utils/search-area';

describe('parseSearchArea', () => {
    it('parses valid >=3 vertex polygons and filters out-of-range coordinates', () => {
        const valid = JSON.stringify([[21.0, 105.8], [21.1, 105.8], [21.1, 105.9]]);
        expect(parseSearchArea(valid)).toEqual([[21.0, 105.8], [21.1, 105.8], [21.1, 105.9]]);

        // Out-of-bounds lat (>90) drops vertex, leaving < 3 points -> returns []
        expect(parseSearchArea(JSON.stringify([[95, 105.8], [21.1, 105.8], [21.1, 105.9]]))).toEqual([]);
        expect(parseSearchArea(JSON.stringify([[21.0, 105.8], [21.1, 105.8]]))).toEqual([]);
        expect(parseSearchArea('{"not":"array"}')).toEqual([]);
        expect(parseSearchArea('{bad')).toEqual([]);
        expect(parseSearchArea(null)).toEqual([]);
    });
});
