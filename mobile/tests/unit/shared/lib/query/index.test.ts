import {describe, expect, test, vi} from 'vitest';
import {QUIET, afterSuccess, createQueryClient, queryKeys} from '@/shared/lib/query';

describe('shared/lib/query', () => {
    test('createQueryClient sets expected default query options and QUIET suppresses global toast', () => {
        const client = createQueryClient();
        expect(client.getDefaultOptions().queries).toMatchObject({
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
        });
        expect(QUIET).toEqual({suppressToast: true});
    });

    test('queryKeys scopes every key by userId (defaulting null/undefined to anonymous)', () => {
        expect(queryKeys.of(7, 'missions', 'a', 1)).toEqual(['session', 7, 'missions', 'a', 1]);
        expect(queryKeys.of(null, 'missions')).toEqual(['session', 'anonymous', 'missions']);
        expect(queryKeys.feature(7, 'billing')).toEqual(['session', 7, 'billing']);
        expect(queryKeys.list(7, 'missions')).toEqual(['session', 7, 'missions', 'list', 0]);
        expect(queryKeys.list(7, 'missions', 2)).toEqual(['session', 7, 'missions', 'list', 2]);
        expect(queryKeys.detail(7, 'missions', 42)).toEqual(['session', 7, 'missions', 'detail', 42]);
        expect(queryKeys.history(7, 'settings', 9)).toEqual(['session', 7, 'settings', 'history', 9]);
    });

    test('afterSuccess awaits internal cache effect before invoking caller onSuccess', async () => {
        const order: string[] = [];
        const callerOnSuccess = vi.fn(async () => {
            order.push('caller');
            return 'done';
        });
        const wrapped = afterSuccess({onSuccess: callerOnSuccess}, async (data, vars) => {
            await Promise.resolve();
            order.push(`effect:${data}:${vars}`);
        });

        await wrapped('ok', 12, undefined, {} as never);
        expect(order).toEqual(['effect:ok:12', 'caller']);
        expect(callerOnSuccess).toHaveBeenCalledTimes(1);
    });
});
