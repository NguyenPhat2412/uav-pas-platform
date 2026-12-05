import {afterEach, describe, expect, test, vi} from 'vitest';
import {useSupportOutboxMobile} from '@/hooks/useSupportOutboxMobile';
import type {OutboxQueueEntry} from '@/shared/utils/message-status';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

describe('useSupportOutboxMobile', () => {
    afterEach(async () => {
        await cleanupHooks();
    });

    test('rejects blank content or empty scopeKey, enqueues trimmed entries sequentially, and clears on success', async () => {
        const dispatched: string[] = [];
        const dispatch = vi.fn(async (entry: OutboxQueueEntry) => {
            dispatched.push(entry.content);
        });

        const {result} = await renderHook(() => useSupportOutboxMobile(dispatch));

        let ignoredBlank: OutboxQueueEntry | null = null;
        let ignoredScope: OutboxQueueEntry | null = null;
        let first: OutboxQueueEntry | null = null;
        let second: OutboxQueueEntry | null = null;

        await act(async () => {
            ignoredBlank = result.current.enqueue({
                scopeKey: 'thread-1',
                senderRole: 'VISITOR',
                senderName: 'Guest',
                content: '   ',
            });
            ignoredScope = result.current.enqueue({
                scopeKey: '',
                senderRole: 'VISITOR',
                senderName: 'Guest',
                content: 'Hello',
            });
            first = result.current.enqueue({
                scopeKey: 'thread-1',
                senderRole: 'VISITOR',
                senderName: 'Guest',
                content: '  First message ',
            });
            second = result.current.enqueue({
                scopeKey: 'thread-1',
                senderRole: 'ADMIN',
                senderName: 'Ops',
                content: 'Second message',
                requestedThreadStatus: 'IN_PROGRESS',
            });
        });

        expect(ignoredBlank).toBeNull();
        expect(ignoredScope).toBeNull();
        expect(first).toMatchObject({content: 'First message', status: 'sending'});
        expect(second).toMatchObject({content: 'Second message', requestedThreadStatus: 'IN_PROGRESS'});

        await waitFor(() => {
            expect(result.current.outbox).toEqual([]);
        });
        expect(dispatched).toEqual(['First message', 'Second message']);
    });

    test('marks failed entries, calls onSendError, retries failed entry, and clears by scope or globally', async () => {
        const onSendError = vi.fn();
        const dispatch = vi
            .fn<(entry: OutboxQueueEntry) => Promise<unknown>>()
            .mockRejectedValueOnce(new Error('network down'))
            .mockRejectedValueOnce(new Error('still down'))
            .mockResolvedValueOnce({ok: true});

        const {result} = await renderHook(() => useSupportOutboxMobile(dispatch, onSendError));

        let entryA: OutboxQueueEntry | null = null;
        let entryB: OutboxQueueEntry | null = null;
        await act(async () => {
            entryA = result.current.enqueue({
                scopeKey: 'scope-a',
                senderRole: 'VISITOR',
                senderName: 'Guest',
                content: 'Message A',
            });
            entryB = result.current.enqueue({
                scopeKey: 'scope-b',
                senderRole: 'VISITOR',
                senderName: 'Guest',
                content: 'Message B',
            });
        });

        await waitFor(() => {
            expect(result.current.outbox).toHaveLength(2);
            expect(result.current.outbox.every(item => item.status === 'failed')).toBe(true);
        });
        expect(onSendError).toHaveBeenCalledTimes(2);

        // Retry entryA -> succeeds and is removed from outbox
        await act(async () => {
            result.current.retry(entryA!.clientKey);
        });
        await waitFor(() => {
            expect(result.current.outbox).toHaveLength(1);
            expect(result.current.outbox[0]?.clientKey).toBe(entryB!.clientKey);
        });

        // Clear specific scope then clear all
        await act(async () => {
            result.current.clearScope('scope-other');
        });
        expect(result.current.outbox).toHaveLength(1);

        await act(async () => {
            result.current.clearScope('scope-b');
        });
        expect(result.current.outbox).toEqual([]);

        // Global clear
        dispatch.mockRejectedValueOnce(new Error('fail again'));
        await act(async () => {
            result.current.enqueue({
                scopeKey: 'scope-c',
                senderRole: 'ADMIN',
                senderName: 'Admin',
                content: 'Message C',
            });
        });
        await waitFor(() => expect(result.current.outbox).toHaveLength(1));
        await act(async () => {
            result.current.clearScope();
        });
        expect(result.current.outbox).toEqual([]);
    });
});
