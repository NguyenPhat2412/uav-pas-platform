import {describe, expect, it} from 'vitest';
import {
    CHUNK_RELOAD_WINDOW_MS,
    classifyRuntimeException,
    errorReference,
    isChunkLoadError,
    shouldAutoReload,
} from '@/utils/runtime-error';

describe('utils/runtime-error', () => {
    it('detects stale deployment chunk load errors across browsers', () => {
        expect(isChunkLoadError(null)).toBe(false);
        expect(isChunkLoadError({name: 'ChunkLoadError'})).toBe(true);
        expect(isChunkLoadError({message: 'Loading chunk app-123 failed'})).toBe(true);
        expect(isChunkLoadError({message: 'Failed to fetch dynamically imported module'})).toBe(true);
        expect(isChunkLoadError({message: 'TypeError: x is undefined'})).toBe(false);
    });

    it('classifies runtime exceptions across offline, stale_build, network, maintenance, rate_limited, 403/404/401, and runtime', () => {
        expect(classifyRuntimeException({message: 'any'}, false)).toBe('offline');
        expect(classifyRuntimeException(null, true)).toBe('runtime');
        expect(classifyRuntimeException({name: 'ChunkLoadError'}, true)).toBe('stale_build');
        expect(classifyRuntimeException({status: 0}, true)).toBe('server_unreachable');
        expect(classifyRuntimeException({code: 'NETWORK_ERROR'}, true)).toBe('server_unreachable');
        expect(classifyRuntimeException({message: 'Failed to fetch'}, true)).toBe('server_unreachable');
        expect(classifyRuntimeException({status: 503}, true)).toBe('maintenance');
        expect(classifyRuntimeException({code: 'MAINTENANCE_MODE'}, true)).toBe('maintenance');
        expect(classifyRuntimeException({status: 429}, true)).toBe('rate_limited');
        expect(classifyRuntimeException({status: 403}, true)).toBe('forbidden');
        expect(classifyRuntimeException({status: 404}, true)).toBe('not_found');
        expect(classifyRuntimeException({status: 401}, true)).toBe('unauthorized');
        expect(classifyRuntimeException({code: 'SESSION_EXPIRED'}, true)).toBe('unauthorized');
        expect(classifyRuntimeException({message: 'Cannot read x'}, true)).toBe('runtime');
    });

    it('generates deterministic FNV-1a error reference codes (or uppercase digest) and enforces auto-reload cooldown', () => {
        expect(errorReference({digest: 'abc123456789'})).toBe('ABC1234567');
        const ref1 = errorReference({name: 'TypeError', message: 'Boom', stack: 'TypeError: Boom\n    at fn (a.ts:1)'});
        const ref2 = errorReference({name: 'TypeError', message: 'Boom', stack: 'TypeError: Boom\n    at fn (a.ts:1)'});
        const ref3 = errorReference({name: 'TypeError', message: 'Other', stack: 'TypeError: Other\n    at fn (a.ts:2)'});
        expect(ref1).toMatch(/^[0-9A-Z]{6}$/);
        expect(ref1).toBe(ref2);
        expect(ref1).not.toBe(ref3);

        expect(shouldAutoReload(null, 1000)).toBe(true);
        expect(shouldAutoReload(1000, 1000 + CHUNK_RELOAD_WINDOW_MS)).toBe(false);
        expect(shouldAutoReload(1000, 1000 + CHUNK_RELOAD_WINDOW_MS + 1)).toBe(true);
    });
});
