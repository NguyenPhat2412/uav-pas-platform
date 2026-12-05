import {describe, expect, it, vi} from 'vitest';
import {assistantService} from '@/api/assistant.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/assistant.api', () => {
    it('calls settings, save, status, info, chat (stripping extra message fields), conversations, conversation, and delete', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return init.method === 'DELETE' ? new Response(null, {status: 204}) : json({ok: true});
        }));

        await assistantService.settings();
        await assistantService.save({defaultModel: 'gemini-2.5-flash'} as never);
        await assistantService.status();
        await assistantService.info();
        await assistantService.chat(
            1,
            [{role: 'user', content: 'Hi', extra: 'strip-me'} as never],
            'OPERATIONS',
            null,
        );
        await assistantService.chat(
            2,
            [{role: 'user', content: 'Inspect'}],
            'OPERATIONS',
            9,
            [{kind: 'IMAGE', data: 'abc'} as never],
        );
        await assistantService.conversations({page: 1, size: 20, portal: 'OPERATIONS', q: 'pin'});
        await assistantService.conversation(9);
        await assistantService.deleteConversation(9);

        expect(calls[0]).toEqual({url: 'http://localhost:8080/api/v1/admin/ai-router', method: 'GET', body: undefined});
        expect(calls[1]).toEqual({url: 'http://localhost:8080/api/v1/admin/ai-router', method: 'PUT', body: {defaultModel: 'gemini-2.5-flash'}});
        expect(calls[2]).toEqual({url: 'http://localhost:8080/api/v1/admin/ai-router/status', method: 'GET', body: undefined});
        expect(calls[3]).toEqual({url: 'http://localhost:8080/api/v1/assistant', method: 'GET', body: undefined});
        // Empty attachments omitted; extra message fields stripped
        expect(calls[4]).toEqual({
            url: 'http://localhost:8080/api/v1/assistant/chat',
            method: 'POST',
            body: {mode: 1, messages: [{role: 'user', content: 'Hi'}], portal: 'OPERATIONS', conversationId: null},
        });
        expect(calls[5].body).toMatchObject({conversationId: 9, attachments: [{kind: 'IMAGE', data: 'abc'}]});
        expect(calls[6].url).toBe('http://localhost:8080/api/v1/admin/assistant/conversations?page=1&size=20&portal=OPERATIONS&q=pin');
        expect(calls[7].url).toBe('http://localhost:8080/api/v1/admin/assistant/conversations/9');
        expect(calls[8]).toEqual({url: 'http://localhost:8080/api/v1/admin/assistant/conversations/9', method: 'DELETE', body: undefined});
    });

    it('propagates 500 chat failures as ApiError', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Router down'}, 500)));
        await expect(assistantService.chat(1, [], 'OPERATIONS', null)).rejects.toMatchObject({status: 500});
    });
});
