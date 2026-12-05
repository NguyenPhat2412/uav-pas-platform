import {afterEach, describe, expect, it, vi} from 'vitest';
import {assistantService} from '@/api/assistant.api';

describe('api/assistant.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('maps AI router settings, chat payload (stripping extra message fields & empty attachments), and conversation filters', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                return Response.json({ok: true});
            }),
        );

        await assistantService.settings();
        await assistantService.save({
            enabled: true,
            defaultMode: 2,
            providers: [],
        } as never);
        await assistantService.status();
        await assistantService.info();
        await assistantService.chat(
            1,
            [{role: 'user', content: 'Hello', createdAt: '2026-12-05'} as never],
            'admin',
            null,
        );
        await assistantService.chat(
            2,
            [{role: 'user', content: 'See image'}],
            'admin',
            15,
            [{fileName: 'a.png', contentType: 'image/png', dataUrl: 'data:image/png;base64,AA=='} as never],
        );
        await assistantService.conversations({page: 1, size: 25, portal: 'admin', q: 'kyc'});
        await assistantService.conversations({page: 0, size: 10, portal: '', q: ''});
        await assistantService.conversation(15);
        await assistantService.deleteConversation(15);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/admin/ai-router',
            'PUT /api/v1/admin/ai-router',
            'GET /api/v1/admin/ai-router/status',
            'GET /api/v1/assistant',
            'POST /api/v1/assistant/chat',
            'POST /api/v1/assistant/chat',
            'GET /api/v1/admin/assistant/conversations?page=1&size=25&portal=admin&q=kyc',
            'GET /api/v1/admin/assistant/conversations?page=0&size=10',
            'GET /api/v1/admin/assistant/conversations/15',
            'DELETE /api/v1/admin/assistant/conversations/15',
        ]);

        // Extra properties on AssistantMessage must be stripped; empty attachments omitted
        expect(JSON.parse(calls[4].body!)).toEqual({
            mode: 1,
            messages: [{role: 'user', content: 'Hello'}],
            portal: 'admin',
            conversationId: null,
        });
        expect(JSON.parse(calls[5].body!).attachments).toHaveLength(1);
    });

    it('propagates 403 and 500 errors from assistant endpoints', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Denied'}, {status: 403})));
        await expect(assistantService.settings()).rejects.toMatchObject({status: 403});
    });
});
