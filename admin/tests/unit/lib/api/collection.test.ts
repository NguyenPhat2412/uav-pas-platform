import {afterEach, describe, expect, it, vi} from 'vitest';
import {collectPages, fetchCollection} from '@/lib/api/collection';

describe('lib/api/collection', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('collectPages returns immediately on single-page response without extra reads', async () => {
        const read = vi.fn(async () => ({
            content: [{id: 1, name: 'a'}, {id: 2, name: 'b'}],
            totalPages: 1,
            totalElements: 2,
            size: 100,
            number: 0,
        }));

        const rows = await collectPages(read);
        expect(rows).toEqual([{id: 1, name: 'a'}, {id: 2, name: 'b'}]);
        expect(read).toHaveBeenCalledTimes(1);
    });

    it('collectPages fetches up to 8 pages in parallel chunks and deduplicates rows by id', async () => {
        const pagesSeen: number[] = [];
        const read = vi.fn(async (page: number) => {
            pagesSeen.push(page);
            return {
                content: [
                    {id: page + 1, label: `p${page}`},
                    {id: 1, label: `dup-from-${page}`}, // latest duplicate overwrites in Map
                ],
                totalPages: 12, // should cap at MAX_PAGES_TO_COLLECT = 8 (pages 0..7)
                totalElements: 24,
                size: 2,
                number: page,
            };
        });

        const rows = await collectPages(read);
        expect(pagesSeen.sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
        expect(rows).toHaveLength(8);
        expect(rows.map(r => r.id).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    });

    it('collectPages aborts before fetching subsequent chunks when AbortSignal is aborted', async () => {
        const controller = new AbortController();
        const read = vi.fn(async (page: number) => {
            if (page === 0) controller.abort(new DOMException('Cancelled', 'AbortError'));
            return {
                content: [{id: page + 1}],
                totalPages: 3,
                totalElements: 3,
                size: 1,
                number: page,
            };
        });

        await expect(collectPages(read, controller.signal)).rejects.toThrow();
        expect(read).toHaveBeenCalledTimes(1);
    });

    it('fetchCollection appends page/size with ? or & depending on existing query string', async () => {
        const urls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            urls.push(url);
            return Response.json({content: [{id: 5}], totalPages: 1, totalElements: 1, size: 100, number: 0});
        }));

        await fetchCollection('/api/v1/users');
        await fetchCollection('/api/v1/users?status=ACTIVE');

        expect(urls[0]).toMatch(/\/api\/v1\/users\?page=0&size=100$/);
        expect(urls[1]).toMatch(/\/api\/v1\/users\?status=ACTIVE&page=0&size=100$/);
    });
});
