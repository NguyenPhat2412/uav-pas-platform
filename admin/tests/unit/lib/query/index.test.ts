import {describe, expect, it, vi} from 'vitest';
import {QUIET, afterSuccess, createQueryClient, queryKeys} from '@/lib/query';

describe('lib/query', () => {
    it('createQueryClient configures staleTime=30s, retry=1, refetchOnWindowFocus=false', () => {
        const client = createQueryClient();
        const defaults = client.getDefaultOptions().queries;
        expect(defaults?.staleTime).toBe(30_000);
        expect(defaults?.retry).toBe(1);
        expect(defaults?.refetchOnWindowFocus).toBe(false);
    });

    it('queryKeys namespaces keys by userId and falls back to anonymous when null/undefined', () => {
        expect(queryKeys.of(7, 'users', 'active')).toEqual(['session', 7, 'users', 'active']);
        expect(queryKeys.of(null, 'users')).toEqual(['session', 'anonymous', 'users']);
        expect(queryKeys.feature(undefined, 'billing')).toEqual(['session', 'anonymous', 'billing']);
        expect(queryKeys.list(5, 'missions')).toEqual(['session', 5, 'missions', 'list', 0]);
        expect(queryKeys.list(5, 'missions', 3)).toEqual(['session', 5, 'missions', 'list', 3]);
        expect(queryKeys.detail(5, 'missions', 42)).toEqual(['session', 5, 'missions', 'detail', 42]);
        expect(queryKeys.history(5, 'settings', 9)).toEqual(['session', 5, 'settings', 'history', 9]);
    });

    it('afterSuccess awaits hook side-effect before invoking caller onSuccess', async () => {
        const order: string[] = [];
        const callerOnSuccess = vi.fn(async (data: string) => {
            order.push(`caller:${data}`);
        });

        const handler = afterSuccess<string, number>({onSuccess: callerOnSuccess}, async (data, vars) => {
            await Promise.resolve();
            order.push(`effect:${data}:${vars}`);
        });

        await handler('ok', 10, undefined, {} as never);
        expect(order).toEqual(['effect:ok:10', 'caller:ok']);
        expect(callerOnSuccess).toHaveBeenCalledTimes(1);

        // Also works cleanly when options are omitted
        const quietHandler = afterSuccess<string, number>(undefined, (data, vars) => {
            order.push(`only:${data}:${vars}`);
        });
        await quietHandler('done', 2, undefined, {} as never);
        expect(order).toContain('only:done:2');
        expect(QUIET).toEqual({suppressToast: true});
    });
});
