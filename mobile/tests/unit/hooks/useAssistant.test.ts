import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {assistantService} from '@/api/assistant.api';
import {useAssistantChat, useAssistantInfo} from '@/hooks/useAssistant';
import {useAuth} from '@/providers/AuthContext';
import type {AssistantInfo, AssistantReply} from '@/shared/types/assistant.types';
import {cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/assistant.api', () => ({
    assistantService: {
        info: vi.fn(),
        chat: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useAssistant hooks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({user: {id: 5}} as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useAssistantInfo loads info when signed in and stays idle when signed out', async () => {
        const info = {enabled: true, modes: []} as unknown as AssistantInfo;
        vi.mocked(assistantService.info).mockResolvedValue(info);

        const signedIn = await renderHook(() => useAssistantInfo());
        await waitFor(() => {
            expect(signedIn.result.current.data).toEqual(info);
        });

        vi.mocked(useAuth).mockReturnValue({user: null} as unknown as ReturnType<typeof useAuth>);
        const signedOut = await renderHook(() => useAssistantInfo());
        expect(signedOut.result.current.fetchStatus).toBe('idle');
    });

    test('useAssistantChat sends mode, messages, conversationId, and portal', async () => {
        const reply = {reply: 'All systems nominal', conversationId: 99} as unknown as AssistantReply;
        vi.mocked(assistantService.chat).mockResolvedValue(reply);

        const {result} = await renderHook(() => useAssistantChat());
        const response = await result.current.mutateAsync({
            mode: 1,
            messages: [{role: 'user', content: 'Check weather'}],
            conversationId: null,
        });

        expect(response).toEqual(reply);
        expect(assistantService.chat).toHaveBeenCalledWith(1, [{role: 'user', content: 'Check weather'}], null, 'CUSTOMER');

        await result.current.mutateAsync({
            mode: 2,
            messages: [{role: 'user', content: 'Check fleet'}],
            conversationId: 99,
            portal: 'OPERATIONS',
        });
        expect(assistantService.chat).toHaveBeenLastCalledWith(2, [{role: 'user', content: 'Check fleet'}], 99, 'OPERATIONS');
    });
});
