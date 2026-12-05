import {describe, expect, test} from 'vitest';
import {skyTheme} from '@/shared/utils/sky-theme';

describe('shared/utils/sky-theme', () => {
    test('returns light/dark gradients and effects across day and night sky conditions', () => {
        expect(skyTheme('clear', false)).toMatchObject({dark: false, effect: 'sun'});
        expect(skyTheme('thunder', false)).toMatchObject({dark: true, effect: 'storm'});
        expect(skyTheme('thunder', true)).toMatchObject({dark: true, effect: 'storm'});

        expect(skyTheme('clear', true)).toMatchObject({dark: true, effect: 'stars'});
        expect(skyTheme('partly', true)).toMatchObject({dark: true, effect: 'clouds'});
        expect(skyTheme('unknown', true)).toMatchObject({dark: true, effect: 'none'});
        expect(skyTheme('rain', true)).toMatchObject({dark: true, effect: 'rain'});
        expect(skyTheme('snow', true)).toMatchObject({dark: true, effect: 'snow'});
    });
});
