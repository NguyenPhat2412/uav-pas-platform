import {afterEach, describe, expect, test, vi} from 'vitest';
import {assistantService} from '@/api/assistant.api';
import {ApiError} from '@/lib/api/client';

vi.mock('react-native', () => ({Platform: {OS: 'ios'}}));
vi.mock('expo-secure-store', () => ({
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: vi.fn(async () => null),
    setItemAsync: vi.fn(async () => undefined),
    deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: vi.fn(async () => null),
        setItem: vi.fn(async () => undefined),
        removeItem: vi.fn(async () => undefined),
    },
}));


describe('assistantService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('reads AI router settings/status/info and strips extra message fields on chat', async () => {
        const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
            new Response(init?.method === 'DELETE' ? null : JSON.stringify({ok: true}), {
                status: init?.method === 'DELETE' ? 204 : 200,
                headers: {'content-type': 'application/json'},
            }),
        );
        vi.stubGlobal('fetch', fetchMock);

        await assistantService.settings();
        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/admin\/ai-router$/);

        await assistantService.status();
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/admin\/ai-router\/status$/);

        await assistantService.info();
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/assistant$/);

        await assistantService.chat(
            2,
            [{role: 'user', content: 'Check weather', id: 'local-1'} as never],
            null,
        );
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/assistant\/chat$/);
        const body1 = JSON.parse(String((fetchMock.mock.calls[3]?.[1] as RequestInit).body));
        expect(body1).toEqual({
            mode: 2,
            messages: [{role: 'user', content: 'Check weather'}],
            portal: 'CUSTOMER',
            conversationId: null,
        });
        expect('attachments' in body1).toBe(false);

        const attachment = {name: 'plan.pdf', mimeType: 'application/pdf', base64: 'AA=='} as never;
        await assistantService.chat(1, [{role: 'user', content: 'Inspect'} as never], 55, 'OPERATIONS', [attachment]);
        const body2 = JSON.parse(String((fetchMock.mock.calls[4]?.[1] as RequestInit).body));
        expect(body2.portal).toBe('OPERATIONS');
        expect(body2.conversationId).toBe(55);
        expect(body2.attachments).toEqual([attachment]);
    });

    test('lists, loads, and deletes conversations with optional filter parameters', async () => {
        const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
            new Response(init?.method === 'DELETE' ? null : JSON.stringify({content: []}), {
                status: init?.method === 'DELETE' ? 204 : 200,
                headers: {'content-type': 'application/json'},
            }),
        );
        vi.stubGlobal('fetch', fetchMock);

        await assistantService.conversations({page: 1, size: 10, portal: 'ADMIN', q: 'billing'});
        expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/v1/admin/assistant/conversations?page=1&size=10&portal=ADMIN&q=billing');

        await assistantService.conversations({page: 0, size: 20, portal: '', q: ''});
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/admin\/assistant\/conversations\?page=0&size=20$/);

        await assistantService.conversation(88);
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/admin\/assistant\/conversations\/88$/);

        await assistantService.deleteConversation(88);
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/admin\/assistant\/conversations\/88$/);
        expect((fetchMock.mock.calls[3]?.[1] as RequestInit).method).toBe('DELETE');
    });

    test('propagates 500 ApiError when assistant backend fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({message: 'LLM unavailable'}), {status: 500, headers: {'content-type': 'application/json'}})));
        await expect(assistantService.info()).rejects.toSatisfy((err: unknown) => err instanceof ApiError && err.status === 500);
    });
});
