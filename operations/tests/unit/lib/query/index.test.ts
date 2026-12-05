import {describe, expect, it, vi} from 'vitest';
import {QUIET, afterSuccess, createQueryClient, queryKeys} from '@/lib/query';

describe('lib/query', () => {
    it('creates a QueryClient with staleTime 30s, retry 1, and refetchOnWindowFocus disabled', () => {
        const client = createQueryClient();
        const defaults = client.getDefaultOptions().queries;
        expect(defaults?.staleTime).toBe(30_000);
        expect(defaults?.retry).toBe(1);
        expect(defaults?.refetchOnWindowFocus).toBe(false);
    });

    it('namespaces query keys by session userId and falls back to anonymous when nullish', () => {
        expect(queryKeys.of(42, 'missions', 'active')).toEqual(['session', 42, 'missions', 'active']);
        expect(queryKeys.of(null, 'missions')).toEqual(['session', 'anonymous', 'missions']);
        expect(queryKeys.of(undefined, 'missions')).toEqual(['session', 'anonymous', 'missions']);
        expect(queryKeys.feature(7, 'uavs')).toEqual(['session', 7, 'uavs']);
        expect(queryKeys.list(7, 'uavs')).toEqual(['session', 7, 'uavs', 'list', 0]);
        expect(queryKeys.list(7, 'uavs', 3)).toEqual(['session', 7, 'uavs', 'list', 3]);
        expect(queryKeys.detail(7, 'uavs', 99)).toEqual(['session', 7, 'uavs', 'detail', 99]);
        expect(queryKeys.history(7, 'uavs', 99)).toEqual(['session', 7, 'uavs', 'history', 99]);
        expect(QUIET).toEqual({suppressToast: true});
    });

    it('runs cache effect before awaiting caller onSuccess in afterSuccess', async () => {
        const order: string[] = [];
        const callerOnSuccess = vi.fn(async (data: string, vars: number) => {
            order.push(`caller:${data}:${vars}`);
        });
        const effect = vi.fn(async (data: string, vars: number) => {
            await Promise.resolve();
            order.push(`effect:${data}:${vars}`);
        });

        const handler = afterSuccess<string, number>({onSuccess: callerOnSuccess}, effect);
        await handler('ok', 5, undefined, {} as never);

        expect(order).toEqual(['effect:ok:5', 'caller:ok:5']);
        expect(callerOnSuccess).toHaveBeenCalledTimes(1);

        // Also works cleanly when options is undefined
        const noCallerHandler = afterSuccess<string, number>(undefined, effect);
        await expect(noCallerHandler('ok', 6, undefined, {} as never)).resolves.toBeUndefined();
    });
});
