import {describe, expect, it} from 'vitest';
import {skyTheme} from '@/utils/sky-theme';

describe('skyTheme', () => {
    it('returns daytime light themes except storm, and switches to dark starry/cloudy/effect themes at night', () => {
        expect(skyTheme('clear', false)).toMatchObject({dark: false, effect: 'sun'});
        expect(skyTheme('thunder', false)).toMatchObject({dark: true, effect: 'storm'});
        expect(skyTheme('thunder', true)).toMatchObject({dark: true, effect: 'storm'});
        expect(skyTheme('clear', true)).toMatchObject({dark: true, effect: 'stars'});
        expect(skyTheme('partly', true)).toMatchObject({dark: true, effect: 'clouds'});
        expect(skyTheme('unknown', true)).toMatchObject({dark: true, effect: 'none'});
        expect(skyTheme('rain', true)).toMatchObject({dark: true, effect: 'rain'});
    });
});
