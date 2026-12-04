import assert from 'node:assert/strict';
import {test} from 'vitest';
import {translate} from '@/lib/i18n/catalog';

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
