import {describe, expect, it} from 'vitest';
import {
    canDeleteFile,
    cleanupCandidates,
    fileListSearch,
    formatFileSize,
    linkHref,
    nextSort,
    sharePercent,
    totalBytes,
} from '@/utils/files';
import type {StoredFile} from '@/types/files.types';

describe('utils/files', () => {
    it('builds search query omitting blank filters, clamps negative page to 0, and toggles sort direction', () => {
        expect(
            fileListSearch({
                page: -2,
                size: 20,
                q: '  ',
                sort: 'sizeBytes',
                direction: 'desc',
            }),
        ).toBe('page=0&size=20&sort=sizeBytes%2Cdesc');

        expect(nextSort({sort: 'sizeBytes', direction: 'desc'}, 'sizeBytes')).toEqual({
            sort: 'sizeBytes',
            direction: 'asc',
        });
        expect(nextSort({sort: 'sizeBytes', direction: 'asc'}, 'createdAt')).toEqual({
            sort: 'createdAt',
            direction: 'desc',
        });
    });

    it('enforces delete rules (never IN_USE or MISSION_MEDIA), sorts cleanup candidates largest-first, and sums finite bytes', () => {
        const files = [
            {id: 'a', deletable: true, status: 'UNUSED', module: 'TRAINING', sizeBytes: 500},
            {id: 'b', deletable: true, status: 'IN_USE', module: 'TRAINING', sizeBytes: 9000},
            {id: 'c', deletable: true, status: 'UNUSED', module: 'MISSION_MEDIA', sizeBytes: 8000},
            {id: 'd', deletable: true, status: 'UNUSED', module: 'UNLINKED', sizeBytes: 2000},
            {id: 'e', deletable: false, status: 'UNUSED', module: 'UNLINKED', sizeBytes: 3000},
        ] as unknown as StoredFile[];

        expect(canDeleteFile(files[0])).toBe(true);
        expect(canDeleteFile(files[1])).toBe(false);
        expect(canDeleteFile(files[2])).toBe(false);
        expect(cleanupCandidates(files).map(f => f.id)).toEqual(['d', 'a']);
        expect(totalBytes([{sizeBytes: 100}, {sizeBytes: Number.NaN}, {sizeBytes: 250}])).toBe(350);
    });

    it('maps entity links, binary file sizes (KiB/MiB), and share percentages', () => {
        expect(linkHref(null)).toBeNull();
        expect(linkHref({type: 'MISSION', id: 4} as never)).toBe('/operations/missions/4');
        expect(linkHref({type: 'COURSE', id: 2, slug: 'uav 101'} as never)).toBe('/admin/training/learn/uav%20101');
        expect(linkHref({type: 'COURSE', id: 2, slug: null} as never)).toBeNull();
        expect(linkHref({type: 'USER', id: 9} as never)).toBe('/admin/users/9');
        expect(linkHref({type: 'UAV', id: 1} as never)).toBe('/admin/uavs');
        expect(linkHref({type: 'STATION', id: 1} as never)).toBe('/operations/stations');
        expect(linkHref({type: 'EQUIPMENT', id: 1} as never)).toBe('/operations/inventory');
        expect(linkHref({type: 'OTHER' as never, id: 1} as never)).toBeNull();

        expect(formatFileSize(null)).toBe('—');
        expect(formatFileSize(-5)).toBe('—');
        expect(formatFileSize(512)).toBe('512 B');
        expect(formatFileSize(1536)).toBe('1.5 KB');
        expect(formatFileSize(1024 * 1024 * 2)).toBe('2 MB');

        expect(sharePercent(0, 100)).toBe(0);
        expect(sharePercent(25, 100)).toBe(25);
        expect(sharePercent(150, 100)).toBe(100);
        expect(sharePercent(10, 0)).toBe(0);
    });
});
