import {describe, expect, it, vi} from 'vitest';
import {collectPages, fetchCollection, type CollectionPage} from '@/lib/api/collection';

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('collectPages', () => {
    it('returns first page directly when totalPages <= 1 without extra reads', async () => {
        const read = vi.fn(async (page: number): Promise<CollectionPage<{id: number; name: string}>> => ({
            content: [{id: 1, name: `p${page}`}],
            totalPages: 1,
            totalElements: 1,
            number: page,
            size: 100,
        }));

        const result = await collectPages(read);
        expect(result).toEqual([{id: 1, name: 'p0'}]);
        expect(read).toHaveBeenCalledTimes(1);
    });

    it('fetches remaining pages up to cap of 8 and deduplicates rows by id keeping latest', async () => {
        const requestedPages: number[] = [];
        const read = vi.fn(async (page: number): Promise<CollectionPage<{id: number; label: string}>> => {
            requestedPages.push(page);
            return {
                content: [
                    {id: page + 1, label: `item-${page}`},
                    {id: 1, label: `override-${page}`},
                ],
                totalPages: 12,
                totalElements: 1200,
                number: page,
                size: 100,
            };
        });

        const result = await collectPages(read);
        expect(requestedPages).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
        expect(result).toHaveLength(8);
        // Latest page's row with id=1 wins in Map insertion/overwrite
        expect(result.find(r => r.id === 1)?.label).toBe('override-7');
    });

    it('aborts before starting next chunk when AbortSignal is aborted', async () => {
        const controller = new AbortController();
        const read = vi.fn(async (page: number): Promise<CollectionPage<{id: number}>> => {
            if (page === 1) controller.abort(new DOMException('Cancelled', 'AbortError'));
            return {content: [{id: page + 1}], totalPages: 7, totalElements: 7, number: page, size: 100};
        });

        await expect(collectPages(read, controller.signal)).rejects.toThrow();
        // Chunk 1 had pages 1..4; chunk 2 (pages 5..6) must never run
        expect(read.mock.calls.map(c => c[0])).not.toContain(5);
    });
});

describe('fetchCollection', () => {
    it('appends ?page=&size=100 or &page=&size=100 depending on existing query string', async () => {
        const urls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            urls.push(String(input));
            return jsonResponse({content: [{id: 10}], totalPages: 1, totalElements: 1, number: 0, size: 100});
        }));

        const first = await fetchCollection<{id: number}>('/api/v1/uavs');
        const second = await fetchCollection<{id: number}>('/api/v1/uavs?status=AVAILABLE');

        expect(first).toEqual([{id: 10}]);
        expect(second).toEqual([{id: 10}]);
        expect(urls[0]).toMatch(/\/api\/v1\/uavs\?page=0&size=100$/);
        expect(urls[1]).toMatch(/\/api\/v1\/uavs\?status=AVAILABLE&page=0&size=100$/);
    });
});
