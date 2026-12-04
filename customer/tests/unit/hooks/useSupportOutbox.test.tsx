// @vitest-environment jsdom
import {act, renderHook, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {useSupportOutbox} from '@/hooks/useSupportOutbox';

describe('useSupportOutbox', () => {
    it('queues messages sequentially, removes succeeded items, marks failures, retries, and clears scopes', async () => {
        const order: string[] = [];
        let shouldFail = true;
        const onSendError = vi.fn();

        const {result} = renderHook(() =>
            useSupportOutbox(async (entry) => {
                order.push(entry.content);
                if (entry.content === 'fail-once' && shouldFail) {
                    shouldFail = false;
                    throw new Error('network down');
                }
            }, onSendError),
        );

        let failedKey = '';
        act(() => {
            expect(result.current.enqueue({scopeKey: 's1', senderRole: 'VISITOR', senderName: 'An', content: '   '})).toBeNull();
            const first = result.current.enqueue({scopeKey: 's1', senderRole: 'VISITOR', senderName: 'An', content: 'fail-once'});
            failedKey = first!.clientKey;
            result.current.enqueue({scopeKey: 's1', senderRole: 'VISITOR', senderName: 'An', content: 'second-ok'});
        });

        await waitFor(() => expect(result.current.outbox).toHaveLength(1));
        expect(result.current.outbox[0]).toMatchObject({clientKey: failedKey, status: 'failed'});
        expect(onSendError).toHaveBeenCalledTimes(1);
        expect(order).toEqual(['fail-once', 'second-ok']);

        act(() => {
            result.current.retry(failedKey);
        });
        await waitFor(() => expect(result.current.outbox).toHaveLength(0));
        expect(order).toEqual(['fail-once', 'second-ok', 'fail-once']);

        shouldFail = true;
        act(() => {
            result.current.enqueue({scopeKey: 's1', senderRole: 'VISITOR', senderName: 'An', content: 'fail-once'});
        });
        await waitFor(() => expect(result.current.outbox).toHaveLength(1));
        act(() => result.current.clearScope('other'));
        expect(result.current.outbox).toHaveLength(1);
        act(() => result.current.clearScope('s1'));
        expect(result.current.outbox).toHaveLength(0);
    });
});
