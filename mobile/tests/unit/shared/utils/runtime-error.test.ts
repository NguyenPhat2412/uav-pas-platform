import {describe, expect, test} from 'vitest';
import {
    CHUNK_RELOAD_WINDOW_MS,
    classifyRuntimeException,
    errorReference,
    isChunkLoadError,
    shouldAutoReload,
} from '@/shared/utils/runtime-error';

describe('shared/utils/runtime-error', () => {
    test('detects chunk load errors and classifies all runtime exception categories', () => {
        expect(isChunkLoadError(null)).toBe(false);
        expect(isChunkLoadError({name: 'ChunkLoadError'})).toBe(true);
        expect(isChunkLoadError({message: 'Loading chunk 42 failed'})).toBe(true);
        expect(isChunkLoadError({message: 'Failed to fetch dynamically imported module'})).toBe(true);
        expect(isChunkLoadError({message: 'TypeError: undefined'})).toBe(false);

        expect(classifyRuntimeException({message: 'any'}, false)).toBe('offline');
        expect(classifyRuntimeException(null, true)).toBe('runtime');
        expect(classifyRuntimeException({name: 'ChunkLoadError'}, true)).toBe('stale_build');
        expect(classifyRuntimeException({status: 0}, true)).toBe('server_unreachable');
        expect(classifyRuntimeException({code: 'NETWORK_ERROR'}, true)).toBe('server_unreachable');
        expect(classifyRuntimeException({message: 'Network request failed'}, true)).toBe('server_unreachable');
        expect(classifyRuntimeException({status: 503}, true)).toBe('maintenance');
        expect(classifyRuntimeException({code: 'MAINTENANCE_MODE'}, true)).toBe('maintenance');
        expect(classifyRuntimeException({status: 429}, true)).toBe('rate_limited');
        expect(classifyRuntimeException({status: 403}, true)).toBe('forbidden');
        expect(classifyRuntimeException({status: 404}, true)).toBe('not_found');
        expect(classifyRuntimeException({status: 401}, true)).toBe('unauthorized');
        expect(classifyRuntimeException({code: 'SESSION_EXPIRED'}, true)).toBe('unauthorized');
        expect(classifyRuntimeException({message: 'Unexpected bug'}, true)).toBe('runtime');
    });

    test('generates stable reference codes and enforces reload cooldown window', () => {
        expect(errorReference({digest: 'abc123def456789'})).toBe('ABC123DEF4');
        const ref1 = errorReference({name: 'TypeError', message: 'boom', stack: 'TypeError: boom\n  at render (app.tsx:10)'});
        const ref2 = errorReference({name: 'TypeError', message: 'boom', stack: 'TypeError: boom\n  at render (app.tsx:10)'});
        expect(ref1).toHaveLength(6);
        expect(ref1).toBe(ref2);
        expect(errorReference(null)).toHaveLength(6);

        expect(CHUNK_RELOAD_WINDOW_MS).toBe(30_000);
        expect(shouldAutoReload(null, 5000)).toBe(true);
        expect(shouldAutoReload(1000, 1000 + CHUNK_RELOAD_WINDOW_MS)).toBe(false);
        expect(shouldAutoReload(1000, 1000 + CHUNK_RELOAD_WINDOW_MS + 1)).toBe(true);
    });
});
