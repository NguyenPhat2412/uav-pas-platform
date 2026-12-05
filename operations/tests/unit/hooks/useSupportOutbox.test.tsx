// @vitest-environment jsdom
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {useSupportOutbox} from '@/hooks/useSupportOutbox';
import type {OutboxQueueEntry} from '@/utils/message-status';

describe('hooks/useSupportOutbox', () => {
    afterEach(cleanup);

    it('ignores blank content or empty scopeKey and delivers queued messages sequentially', async () => {
        const order: string[] = [];
        let releaseFirst!: () => void;
        const firstGate = new Promise<void>(resolve => {
            releaseFirst = resolve;
        });
        const dispatch = vi.fn(async (entry: OutboxQueueEntry) => {
            if (entry.content === 'First') {
                await firstGate;
            }
            order.push(entry.content);
        });

        const {result} = renderHook(() => useSupportOutbox(dispatch));

        let ignored: OutboxQueueEntry | null = null;
        act(() => {
            ignored = result.current.enqueue({scopeKey: 't1', senderRole: 'ADMIN', senderName: 'Ops', content: '   '});
        });
        expect(ignored).toBeNull();
        expect(result.current.outbox).toHaveLength(0);

        act(() => {
            result.current.enqueue({scopeKey: 't1', senderRole: 'ADMIN', senderName: 'Ops', content: '  First  '});
            result.current.enqueue({scopeKey: 't1', senderRole: 'ADMIN', senderName: 'Ops', content: 'Second'});
        });
        expect(result.current.outbox).toHaveLength(2);
        expect(result.current.outbox[0].status).toBe('sending');

        await act(async () => {
            releaseFirst?.();
        });

        await waitFor(() => expect(result.current.outbox).toHaveLength(0));
        expect(order).toEqual(['First', 'Second']);
    });

    it('marks failed messages, invokes onSendError, retries them, and supports clearScope', async () => {
        let shouldFail = true;
        const dispatch = vi.fn(async () => {
            if (shouldFail) throw new Error('offline');
        });
        const onError = vi.fn();

        const {result} = renderHook(() => useSupportOutbox(dispatch, onError));

        let entryA: OutboxQueueEntry | null = null;
        act(() => {
            entryA = result.current.enqueue({scopeKey: 'thread-1', senderRole: 'ADMIN', senderName: 'Ops', content: 'Hello'});
            result.current.enqueue({scopeKey: 'thread-2', senderRole: 'ADMIN', senderName: 'Ops', content: 'Other'});
        });

        await waitFor(() => {
            expect(result.current.outbox).toHaveLength(2);
            expect(result.current.outbox.every(i => i.status === 'failed')).toBe(true);
        });
        expect(onError).toHaveBeenCalledTimes(2);

        // Retry entryA after network recovers
        shouldFail = false;
        act(() => {
            result.current.retry(entryA!.clientKey);
        });
        await waitFor(() => expect(result.current.outbox).toHaveLength(1));
        expect(result.current.outbox[0].scopeKey).toBe('thread-2');

        // Clear specific scope vs all
        act(() => {
            result.current.clearScope('thread-2');
        });
        expect(result.current.outbox).toHaveLength(0);

        shouldFail = true;
        act(() => {
            result.current.enqueue({scopeKey: 'thread-3', senderRole: 'ADMIN', senderName: 'Ops', content: 'Temp'});
        });
        await waitFor(() => expect(result.current.outbox[0]?.status).toBe('failed'));
        act(() => {
            result.current.clearScope();
        });
        expect(result.current.outbox).toHaveLength(0);
    });
});
