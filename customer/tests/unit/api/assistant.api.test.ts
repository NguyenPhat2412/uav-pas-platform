// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {assistantService} from '@/api/assistant.api';

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('assistantService', () => {
    it('strips extra fields from chat messages, omits empty attachments, and builds conversation filters', async () => {
        const calls: Array<{method: string; path: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({
                method: init.method ?? 'GET',
                path: u.pathname + u.search,
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({});
        }));

        await assistantService.settings();
        await assistantService.save({enabled: true} as never);
        await assistantService.status();
        await assistantService.info();
        await assistantService.chat(1, [{role: 'user', content: 'Hi', id: 'x'} as never], 'CUSTOMER', null);
        await assistantService.chat(2, [{role: 'user', content: 'Doc'}], 'CUSTOMER', 12, [{name: 'a.pdf', contentType: 'application/pdf', dataBase64: 'AA=='} as never]);
        await assistantService.conversations({page: 0, size: 20, portal: 'CUSTOMER', q: 'weather'});
        await assistantService.conversation(12);
        await assistantService.deleteConversation(12);

        expect(calls[4].body).toEqual({mode: 1, messages: [{role: 'user', content: 'Hi'}], portal: 'CUSTOMER', conversationId: null});
        expect((calls[5].body as {attachments: unknown[]}).attachments).toHaveLength(1);
        expect(calls[6].path).toBe('/api/v1/admin/assistant/conversations?page=0&size=20&portal=CUSTOMER&q=weather');
        expect(calls[8]).toEqual({method: 'DELETE', path: '/api/v1/admin/assistant/conversations/12', body: undefined});
    });
});
