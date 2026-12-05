import assert from 'node:assert/strict';
import {test, vi} from 'vitest';
import {QueryClient} from '@tanstack/react-query';
import * as cache from '@/lib/storage/query-cache';

vi.mock('@react-native-async-storage/async-storage', () => {
    const mem = globalThis.__asyncMem = new Map();
    return {
        default: {
            getItem: async k => mem.get(k) ?? null,
            setItem: async (k, v) => {
                mem.set(k, v);
            },
            removeItem: async k => {
                mem.delete(k);
            },
        },
    };
});

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

test('query cache: only this user\'s non-sensitive session queries are persisted', () => {
    const ok = {status: 'success'};
    assert.equal(cache.shouldPersistQuery({queryKey: ['session', 7, 'missions', 'list', 0], state: ok}, 7), true);
    assert.equal(cache.shouldPersistQuery({queryKey: ['session', 8, 'missions'], state: ok}, 7), false);
    assert.equal(cache.shouldPersistQuery({queryKey: ['session', 7, 'support'], state: ok}, 7), false);
    assert.equal(cache.shouldPersistQuery({queryKey: ['session', 7, 'billing'], state: ok}, 7), false);
    assert.equal(cache.shouldPersistQuery({queryKey: ['session', 7, 'missions'], state: {status: 'error'}}, 7), false);
    assert.equal(cache.shouldPersistQuery({queryKey: ['profile', 7], state: ok}, 7), false);
});

test('query cache: saved per user, restored on launch, removed on sign-out', async () => {
    const first = new QueryClient();
    const stop = cache.persistQueryCache(first, 7);
    first.setQueryData(['session', 7, 'missions', 'list', 0], {items: [1, 2]});
    first.setQueryData(['session', 7, 'support'], {secret: true});
    await wait(2100);
    stop();
    assert.ok(globalThis.__asyncMem.has('uav-pas:query-cache:7'));

    const next = new QueryClient();
    await cache.restoreQueryCache(next, 7);
    assert.deepEqual(next.getQueryData(['session', 7, 'missions', 'list', 0]), {items: [1, 2]});
    assert.equal(next.getQueryData(['session', 7, 'support']), undefined);

    const other = new QueryClient();
    await cache.restoreQueryCache(other, 8);
    assert.equal(other.getQueryData(['session', 7, 'missions', 'list', 0]), undefined);

    await cache.clearQueryCache(7);
    assert.equal(globalThis.__asyncMem.has('uav-pas:query-cache:7'), false);
});

test('query cache: persists public marketplace listings, discards stale or corrupted snapshots, and ignores null userId', async () => {
    assert.equal(
        cache.shouldPersistQuery({queryKey: ['marketplace', 'public-listings', {page: 0}], state: {status: 'success'}}, 7),
        true,
    );
    assert.equal(
        cache.shouldPersistQuery({queryKey: ['marketplace', 'public-listing', 'slug-a'], state: {status: 'success'}}, 7),
        true,
    );

    // Snapshot older than 24h must be evicted and not hydrated
    const staleAt = Date.now() - 25 * 60 * 60 * 1000;
    globalThis.__asyncMem.set('uav-pas:query-cache:99', JSON.stringify({savedAt: staleAt, state: {queries: [], mutations: []}}));
    const client = new QueryClient();
    await cache.restoreQueryCache(client, 99);
    assert.equal(globalThis.__asyncMem.has('uav-pas:query-cache:99'), false);

    // Corrupted JSON does not throw
    globalThis.__asyncMem.set('uav-pas:query-cache:100', '{invalid json');
    await cache.restoreQueryCache(client, 100);

    // clearQueryCache(null) is a safe no-op
    await cache.clearQueryCache(null);
});
