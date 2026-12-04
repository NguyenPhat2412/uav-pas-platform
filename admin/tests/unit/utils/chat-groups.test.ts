import {describe, expect, it} from 'vitest';
import {GROUP_WINDOW_MS, groupMessages} from '@/utils/chat-groups';

describe('utils/chat-groups', () => {
    it('merges consecutive messages from same sender within 15 minutes and breaks on sender switch or time gap', () => {
        const t0 = 1_700_000_000_000;
        const groups = groupMessages([
            {role: 'user', content: 'Hi', at: t0},
            {role: 'user', content: 'Anyone there?', at: t0 + GROUP_WINDOW_MS},
            {role: 'assistant', content: 'Hello!', at: t0 + GROUP_WINDOW_MS + 1000},
            {role: 'assistant', content: 'Following up', at: t0 + GROUP_WINDOW_MS * 3},
        ]);

        expect(groups).toHaveLength(3);
        expect(groups[0]).toMatchObject({role: 'user', divider: true});
        expect(groups[0].messages).toHaveLength(2);
        expect(groups[1]).toMatchObject({role: 'assistant', divider: false});
        expect(groups[2]).toMatchObject({role: 'assistant', divider: true});
        expect(groupMessages([])).toEqual([]);
    });
});
