import {describe, expect, test} from 'vitest';
import {assistantKeys} from '@/shared/hooks/assistant-query-keys';

describe('shared/hooks/assistant-query-keys', () => {
    test('builds user-scoped AI router and assistant conversation keys', () => {
        expect(assistantKeys.settings(2)).toEqual(['session', 2, 'ai-router', 'settings']);
        expect(assistantKeys.status(2)).toEqual(['session', 2, 'ai-router', 'status']);
        expect(assistantKeys.info(2)).toEqual(['session', 2, 'assistant', 'info']);
        expect(assistantKeys.conversations(2)).toEqual(['session', 2, 'assistant', 'conversations']);
        const filter = {page: 0, size: 20, portal: 'CUSTOMER' as const, q: 'plan'};
        expect(assistantKeys.conversationList(2, filter)).toEqual(['session', 2, 'assistant', 'conversations', filter]);
        expect(assistantKeys.conversation(2, 99)).toEqual(['session', 2, 'assistant', 'conversations', 'detail', 99]);
    });
});
