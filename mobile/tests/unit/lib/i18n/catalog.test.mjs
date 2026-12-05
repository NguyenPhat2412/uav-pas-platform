import assert from 'node:assert/strict';
import {test} from 'vitest';
import {deepMerge, setRemoteCatalog, translate} from '@/lib/i18n/catalog';

test('mobile catalog resolves trilingual capabilities strings across vi, en, and ja', () => {
    for (const locale of ['vi', 'en', 'ja']) {
        for (const key of [
            'capabilities.flightSites.title',
            'capabilities.clone.action',
            'capabilities.review.title',
            'capabilities.smartDispatch.autoAssign',
            'capabilities.preflight.signButton',
            'capabilities.logbook.title',
            'capabilities.notam.scheduledBadge',
            'capabilities.sla.title',
        ]) {
            const val = translate(locale, key);
            assert.notEqual(val, key, `${key} should resolve in ${locale}`);
            assert.ok(val.length > 2);
        }
        assert.notEqual(translate(locale, 'simulation.rehearseAction'), 'simulation.rehearseAction');
        assert.notEqual(translate(locale, 'simulation.history.title'), 'simulation.history.title');
    }

    assert.equal(translate('vi', 'mobile.support.liveRealtime'), 'Trực tuyến · Thời gian thực');
    assert.equal(translate('vi', 'mobile.support.adminTyping'), 'Admin đang nhập phản hồi...');
    assert.equal(translate('vi', 'mobile.support.visitorTyping'), 'Khách đang nhập...');
});

test('catalog supports remote overrides, interpolation, RTK->GNSS normalization, vi fallback, and deepMerge', () => {
    const merged = deepMerge(
        {nested: {a: '1', b: '2'}, list: ['old']},
        {nested: {b: '2b', c: '3'}, list: ['new']},
    );
    assert.deepEqual(merged, {nested: {a: '1', b: '2b', c: '3'}, list: ['new']});

    setRemoteCatalog('en', {
        cms: {greeting: 'Hello {{name}} with {count} rtk units'},
        mobile: {support: {liveRealtime: 'Should not override bundled mobile key'}},
    });
    setRemoteCatalog('vi', {
        cms: {viOnly: 'Chỉ có ở tiếng Việt: {item}'},
    });

    assert.equal(translate('en', 'cms.greeting', {name: 'An', count: 3}), 'Hello An with 3 GNSS units');
    assert.equal(translate('en', 'cms.viOnly', {item: 'UAV'}), 'Chỉ có ở tiếng Việt: UAV');
    assert.notEqual(translate('vi', 'mobile.support.liveRealtime'), 'Should not override bundled mobile key');
    assert.equal(translate('en', 'nonexistent.missing.key'), 'nonexistent.missing.key');

    setRemoteCatalog('en', {});
    setRemoteCatalog('vi', {});
});
