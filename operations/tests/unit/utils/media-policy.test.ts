import {describe, expect, it} from 'vitest';
import {
    MEDIA_UPLOAD_POLICY,
    MEDIA_UPLOAD_RETENTION,
    mediaUploadPolicy,
    mediaUploadRetention,
} from '@/utils/media-policy';

describe('utils/media-policy', () => {
    it('returns Vietnamese policy defaults when translator is omitted and delegates when provided', () => {
        expect(mediaUploadPolicy()).toBe(MEDIA_UPLOAD_POLICY);
        expect(mediaUploadRetention()).toBe(MEDIA_UPLOAD_RETENTION);

        const t = (key: string) => `translated:${key}`;
        expect(mediaUploadPolicy(t)).toBe('translated:opsAssets.mediaPolicy.policy');
        expect(mediaUploadRetention(t)).toBe('translated:opsAssets.mediaPolicy.retention');
    });
});
