import {describe, expect, it} from 'vitest';
import {GROUP_WINDOW_MS, groupMessages} from '@/utils/chat-groups';

describe('groupMessages', () => {
    it('merges consecutive messages from same role within 15m and splits on role change or >15m gap', () => {
        const t0 = 1_700_000_000_000;
        const groups = groupMessages([
            {id: '1', role: 'user', text: 'hi', at: t0},
            {id: '2', role: 'user', text: 'help', at: t0 + 5 * 60_000},
            {id: '3', role: 'assistant', text: 'sure', at: t0 + 6 * 60_000},
            {id: '4', role: 'assistant', text: 'later', at: t0 + 6 * 60_000 + GROUP_WINDOW_MS + 1},
        ]);

        expect(groups).toHaveLength(3);
        expect(groups[0]).toMatchObject({role: 'user', divider: true});
        expect(groups[0].messages).toHaveLength(2);
        expect(groups[1]).toMatchObject({role: 'assistant', divider: false});
        expect(groups[1].messages).toHaveLength(1);
        expect(groups[2]).toMatchObject({role: 'assistant', divider: true});
        expect(groups[2].messages).toHaveLength(1);
    });

    it('returns empty array for empty conversation', () => {
        expect(groupMessages([])).toEqual([]);
    });
});
