import {vi} from 'vitest';

/** Minimal TanStack Query result for a loaded query. */
export function q<T>(data: T, extra: Record<string, unknown> = {}) {
    return {
        data, isLoading: false, isPending: false, isError: false, isSuccess: true, error: null,
        isFetching: false, isRefetching: false, refetch: vi.fn(async () => ({data})), ...extra,
    };
}

export const loading = () => q(undefined, {isLoading: true, isPending: true, isSuccess: false});
export const failed = (message = 'Không tải được dữ liệu') =>
    q(undefined, {isError: true, isSuccess: false, error: new Error(message)});

/** Minimal TanStack mutation result; mutateAsync resolves to `result`. */
export function m(result: unknown = {}) {
    return {
        mutate: vi.fn((_vars?: unknown, opts?: {onSuccess?: (r: unknown) => void; onError?: (e: unknown) => void}) => {
            opts?.onSuccess?.(result);
        }) as ReturnType<typeof vi.fn>,
        mutateAsync: vi.fn(async () => result) as ReturnType<typeof vi.fn>,
        isPending: false, isError: false, isSuccess: false, error: null, reset: vi.fn(),
    };
}

/** An actions object (e.g. useXActions()) where every property is a mutation created on first access. */
export function mutations(result: unknown = {}) {
    const made: Record<string | symbol, ReturnType<typeof m>> = {};
    return new Proxy(made, {get: (target, key) => (target[key] ??= m(result))});
}
