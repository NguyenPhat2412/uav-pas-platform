import {describe, expect, it} from 'vitest';
import {AVATAR_MAX_BYTES, avatarFileError} from '@/utils/avatar';

describe('avatarFileError', () => {
    it('accepts jpeg, png, webp within 1..5MB and rejects unsupported MIME or invalid size', () => {
        expect(avatarFileError(new File([new Uint8Array(1024)], 'a.jpg', {type: 'image/jpeg'}))).toBeNull();
        expect(avatarFileError(new File([new Uint8Array(1024)], 'a.png', {type: 'image/png'}))).toBeNull();
        expect(avatarFileError(new File([new Uint8Array(1024)], 'a.webp', {type: 'image/webp'}))).toBeNull();
        expect(avatarFileError(new File([new Uint8Array(10)], 'a.gif', {type: 'image/gif'}))).toBe('type');
        expect(avatarFileError(new File([], 'empty.png', {type: 'image/png'}))).toBe('size');

        const oversized = {type: 'image/png', size: AVATAR_MAX_BYTES + 1} as File;
        expect(avatarFileError(oversized)).toBe('size');
    });
});
