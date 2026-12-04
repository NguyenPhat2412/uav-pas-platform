import assert from 'node:assert/strict';
import {test} from 'vitest';
import {API_ROUTES} from '@/shared/lib/api/routes';
import {
    personalizeQuickReply,
    prioritizeQuickReplies,
    resolveContactHref,
} from '@/shared/utils/support-format';

test('mobile live support & admin quick-replies: routes, personalization, topic sorting and contact hrefs', () => {
    assert.equal(API_ROUTES.public.supportThreads, '/api/v1/public/support/threads');
    assert.equal(API_ROUTES.public.supportThread('tok-123', true), '/api/v1/public/support/threads/tok-123?markRead=true');
    assert.equal(API_ROUTES.adminSupport.summary, '/api/v1/admin/support/summary');
    assert.equal(API_ROUTES.adminSupport.reply(9), '/api/v1/admin/support/threads/9/reply');

    assert.equal(
        personalizeQuickReply('Xin chào {name}, cảm ơn {name}!', 'Nguyễn Minh Quân'),
        'Xin chào Nguyễn Minh Quân, cảm ơn Nguyễn Minh Quân!',
    );
    assert.equal(personalizeQuickReply('Xin chào {name}!', ''), 'Xin chào Anh/Chị!');

    assert.deepEqual(resolveContactHref('support@uavpas.vn'), {href: 'mailto:support@uavpas.vn', isEmail: true});
    assert.deepEqual(resolveContactHref('024 7300 8899'), {href: 'tel:02473008899', isEmail: false});

    const ranked = prioritizeQuickReplies(
        [
            {id: 1, title: 'Other', topic: 'PRICING_PLAN', content: 'A', sortOrder: 1, createdAt: ''},
            {id: 2, title: 'General', topic: 'GENERAL_SUPPORT', content: 'B', sortOrder: 2, createdAt: ''},
            {id: 3, title: 'Exact', topic: 'SURVEY_SERVICE', content: 'C', sortOrder: 3, createdAt: ''},
        ],
        'SURVEY_SERVICE',
    );
    assert.deepEqual(ranked.map(x => x.id), [3, 2, 1]);
});
