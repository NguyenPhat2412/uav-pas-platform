import {describe, expect, test} from 'vitest';
import {mediaKeys} from '@/shared/hooks/media-query-keys';

describe('shared/hooks/media-query-keys', () => {
    test('builds scoped media downloadUrl and exif keys', () => {
        expect(mediaKeys.downloadUrl(4, 19)).toEqual(['session', 4, 'media', 'download-url', 19]);
        expect(mediaKeys.downloadUrl(undefined, null)).toEqual(['session', 'anonymous', 'media', 'download-url', null]);
        expect(mediaKeys.exif(4, 19)).toEqual(['session', 4, 'media', 'exif', 19]);
    });
});
