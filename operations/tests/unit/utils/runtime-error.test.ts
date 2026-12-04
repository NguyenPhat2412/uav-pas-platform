import {describe, expect, it} from 'vitest';
import {
    CHUNK_RELOAD_WINDOW_MS,
    classifyRuntimeException,
    errorReference,
    isChunkLoadError,
    shouldAutoReload,
} from '@/utils/runtime-error';

describe('utils/runtime-error', () => {
    it('detects stale webpack/Next chunk load errors by name or message pattern', () => {
        expect(isChunkLoadError(null)).toBe(false);
        expect(isChunkLoadError({name: 'ChunkLoadError'})).toBe(true);
        expect(isChunkLoadError({message: 'Loading chunk 42 failed'})).toBe(true);
        expect(isChunkLoadError({message: 'Failed to fetch dynamically imported module'})).toBe(true);
        expect(isChunkLoadError({message: 'TypeError: x is undefined'})).toBe(false);
    });

    it('classifies offline, stale build, network, maintenance, rate limit, 403, 404, 401, and generic runtime errors', () => {
        expect(classifyRuntimeException({status: 500}, false)).toBe('offline');
        expect(classifyRuntimeException(null, true)).toBe('runtime');
        expect(classifyRuntimeException({name: 'ChunkLoadError'})).toBe('stale_build');
        expect(classifyRuntimeException({status: 0})).toBe('server_unreachable');
        expect(classifyRuntimeException({message: 'Failed to fetch'})).toBe('server_unreachable');
        expect(classifyRuntimeException({status: 503})).toBe('maintenance');
        expect(classifyRuntimeException({code: 'MAINTENANCE_MODE'})).toBe('maintenance');
        expect(classifyRuntimeException({status: 429})).toBe('rate_limited');
        expect(classifyRuntimeException({status: 403})).toBe('forbidden');
        expect(classifyRuntimeException({status: 404})).toBe('not_found');
        expect(classifyRuntimeException({status: 401})).toBe('unauthorized');
        expect(classifyRuntimeException({code: 'SESSION_EXPIRED'})).toBe('unauthorized');
        expect(classifyRuntimeException({message: 'Unexpected bug'})).toBe('runtime');
    });

    it('generates stable 6-char errorReference or uppercased Next.js digest, and enforces reload cooldown', () => {
        expect(errorReference({digest: 'abc123def456789'})).toBe('ABC123DEF4');
        const ref1 = errorReference({name: 'TypeError', message: 'boom', stack: 'TypeError\n  at render (app.tsx:10:5)'});
        const ref2 = errorReference({name: 'TypeError', message: 'boom', stack: 'TypeError\n  at render (app.tsx:10:5)'});
        expect(ref1).toBe(ref2);
        expect(ref1).toMatch(/^[A-Z0-9]{6}$/);

        expect(shouldAutoReload(null, 10_000)).toBe(true);
        expect(shouldAutoReload(10_000, 10_000 + CHUNK_RELOAD_WINDOW_MS)).toBe(false);
        expect(shouldAutoReload(10_000, 10_000 + CHUNK_RELOAD_WINDOW_MS + 1)).toBe(true);
    });
});
