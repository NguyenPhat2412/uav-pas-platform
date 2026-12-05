import assert from 'node:assert/strict';
import {test} from 'vitest';
import {skyTheme} from '@/utils/sky-theme';

test('sky theme: each sky gets its effect, and night or storms switch to a dark card', () => {
    assert.deepEqual([skyTheme('clear', false).effect, skyTheme('clear', false).dark], ['sun', false]);
    assert.deepEqual([skyTheme('clear', true).effect, skyTheme('clear', true).dark], ['stars', true]);
    assert.equal(skyTheme('rain', false).effect, 'rain');
    assert.equal(skyTheme('showers', true).effect, 'showers');
    assert.equal(skyTheme('rain', true).dark, true);
    assert.deepEqual([skyTheme('thunder', false).effect, skyTheme('thunder', false).dark], ['storm', true]);
    assert.equal(skyTheme('fog', false).effect, 'fog');
    assert.equal(skyTheme('snow', false).effect, 'snow');
    assert.equal(skyTheme('unknown', false).effect, 'none');
    for (const condition of ['clear', 'partly', 'cloudy', 'fog', 'drizzle', 'rain', 'showers', 'thunder', 'snow', 'unknown'])
        for (const night of [false, true]) assert.match(skyTheme(condition, night).background, /^bg-gradient-to-br /);
});
