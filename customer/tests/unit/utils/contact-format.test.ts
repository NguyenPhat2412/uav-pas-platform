import {describe, expect, it} from 'vitest';
import {AVATAR_MAX_BYTES, avatarFileError} from '@/utils/avatar';
import {GROUP_WINDOW_MS, groupMessages} from '@/utils/chat-groups';
import {CLEARANCE_TONE, compassPoint} from '@/utils/clearance';
import {formatPhoneDisplay, sanitizePhoneDigits, toTelHref, toZaloChatUrl} from '@/utils/contact-format';

describe('avatar, chat-groups, clearance, and contact-format utils', () => {
    it('validates avatar MIME type and byte size limits', () => {
        expect(avatarFileError(new File(['a'], 'a.gif', {type: 'image/gif'}))).toBe('type');
        expect(avatarFileError(new File([], 'empty.png', {type: 'image/png'}))).toBe('size');
        const huge = new File([new Uint8Array(AVATAR_MAX_BYTES + 1)], 'huge.webp', {type: 'image/webp'});
        expect(avatarFileError(huge)).toBe('size');
        expect(avatarFileError(new File(['ok'], 'ok.jpg', {type: 'image/jpeg'}))).toBeNull();
    });

    it('groups consecutive same-sender messages within GROUP_WINDOW_MS and splits on role or gap', () => {
        const t0 = 1_700_000_000_000;
        const groups = groupMessages([
            {role: 'user', content: 'hi', at: t0},
            {role: 'user', content: 'detail', at: t0 + 60_000},
            {role: 'assistant', content: 'reply', at: t0 + 70_000},
            {role: 'assistant', content: 'later', at: t0 + 70_000 + GROUP_WINDOW_MS + 1},
        ]);
        expect(groups).toHaveLength(3);
        expect(groups[0]).toMatchObject({role: 'user', divider: true});
        expect(groups[0].messages).toHaveLength(2);
        expect(groups[1].divider).toBe(false);
        expect(groups[2].divider).toBe(true);
    });

    it('maps wind bearings (including negative and >=360) to 8 compass points and clearance tones', () => {
        expect(CLEARANCE_TONE.GO).not.toContain('emerald');
        expect(compassPoint(0)).toBe('N');
        expect(compassPoint(45)).toBe('NE');
        expect(compassPoint(180)).toBe('S');
        expect(compassPoint(359)).toBe('N');
        expect(compassPoint(-90)).toBe('W');
    });

    it('sanitizes phone numbers, formats 10/11-digit VN numbers, and builds tel/Zalo links', () => {
        expect(sanitizePhoneDigits('+84 901-234-567')).toBe('84901234567');
        expect(sanitizePhoneDigits(null)).toBe('');
        expect(formatPhoneDisplay('')).toBe('');
        expect(formatPhoneDisplay('0901 234 567')).toBe('0901 234 567');
        expect(formatPhoneDisplay('0901234567')).toBe('0901 234 567');
        expect(formatPhoneDisplay('02412345678')).toBe('024 1234 5678');
        expect(formatPhoneDisplay('19001008')).toBe('19001008');
        expect(toTelHref('(+84) 901 234 567')).toBe('tel:+84901234567');
        expect(toTelHref('12')).toBeNull();
        expect(toZaloChatUrl('+84 901 234 567')).toBe('https://zalo.me/0901234567');
        expect(toZaloChatUrl('0901234567')).toBe('https://zalo.me/0901234567');
        expect(toZaloChatUrl('12345')).toBeNull();
    });
});
