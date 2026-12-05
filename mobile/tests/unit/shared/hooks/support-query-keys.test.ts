import {describe, expect, test} from 'vitest';
import {supportKeys} from '@/shared/hooks/support-query-keys';

describe('shared/hooks/support-query-keys', () => {
    test('builds public and admin support keys with normalized filter defaults', () => {
        expect(supportKeys.siteInfo()).toEqual(['public-site-info']);
        expect(supportKeys.publicSession(null)).toEqual(['public-support-session', 'none']);
        expect(supportKeys.publicSession('vis-1')).toEqual(['public-support-session', 'vis-1']);
        expect(supportKeys.all(9)).toEqual(['session', 9, 'admin-support']);
        expect(supportKeys.summary(9)).toEqual(['session', 9, 'admin-support', 'summary']);
        expect(supportKeys.threadsAll(9)).toEqual(['session', 9, 'admin-support', 'threads']);
        expect(supportKeys.threads(9, {q: '  help  ', unreadOnly: true})).toEqual([
            'session', 9, 'admin-support', 'threads', '', '', true, 'help', 0, 20,
        ]);
        expect(supportKeys.thread(9, 12)).toEqual(['session', 9, 'admin-support', 'thread', 12]);
        expect(supportKeys.quickReplies(9)).toEqual(['session', 9, 'admin-support', 'quick-replies']);
    });
});
