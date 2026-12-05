import {describe, expect, it} from 'vitest';
import {AVATAR_MAX_BYTES, AVATAR_TYPES, avatarFileError} from '@/utils/avatar';

describe('utils/avatar', () => {
    it('accepts jpeg/png/webp within 1..5_000_000 bytes and rejects invalid type, empty, or oversized files', () => {
        expect(AVATAR_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp']);
        expect(avatarFileError(new File(['a'], 'a.png', {type: 'image/png'}))).toBeNull();
        expect(avatarFileError(new File(['a'], 'a.gif', {type: 'image/gif'}))).toBe('type');
        expect(avatarFileError(new File([], 'empty.png', {type: 'image/png'}))).toBe('size');

        const exactMax = {type: 'image/webp', size: AVATAR_MAX_BYTES} as File;
        const tooBig = {type: 'image/jpeg', size: AVATAR_MAX_BYTES + 1} as File;
        expect(avatarFileError(exactMax)).toBeNull();
        expect(avatarFileError(tooBig)).toBe('size');
    });
});
