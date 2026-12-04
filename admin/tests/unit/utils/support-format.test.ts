import {afterEach, describe, expect, it, vi} from 'vitest';
import {
    formatSupportSource,
    formatSupportTime,
    formatSupportTopic,
    personalizeQuickReply,
    prioritizeQuickReplies,
    resolveContactHref,
} from '@/utils/support-format';
import type {SupportQuickReply} from '@/types/support.types';

describe('utils/support-format', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('personalizes quick reply templates, formats topics & sources, and resolves email/phone links', () => {
        expect(personalizeQuickReply('Xin chào {name}, cảm ơn {name}!', '  Minh  ')).toBe(
            'Xin chào Minh, cảm ơn Minh!',
        );
        expect(personalizeQuickReply('Xin chào {name}!', '   ')).toBe('Xin chào Anh/Chị!');

        expect(formatSupportTopic('PRICING_PLAN')).toBe('Gói cước & Phí đối soát');
        expect(formatSupportTopic('CUSTOM')).toBe('CUSTOM');
        expect(formatSupportTopic(null)).toBe('Tư vấn chung');

        expect(formatSupportSource('CUSTOMER_PORTAL')).toBe('Cổng khách hàng');
        expect(formatSupportSource('LIVE_WIDGET')).toBe('Chat trực tuyến');
        expect(formatSupportSource('CONTACT_FORM')).toBe('Biểu mẫu liên hệ');

        expect(resolveContactHref('  pilot@uav.vn  ')).toEqual({href: 'mailto:pilot@uav.vn', isEmail: true});
        expect(resolveContactHref(' (+84) 901-234-567 ')).toEqual({href: 'tel:+84901234567', isEmail: false});
        expect(resolveContactHref('12345')).toBeNull();
        expect(resolveContactHref('   ')).toBeNull();
    });

    it('prioritizes matching-topic replies first, then general replies, then other topics by sortOrder/id', () => {
        const items = [
            {id: 1, topic: 'SAR_AI_RND', sortOrder: 1},
            {id: 2, topic: 'GENERAL_SUPPORT', sortOrder: 2},
            {id: 3, topic: 'PRICING_PLAN', sortOrder: 5},
            {id: 4, topic: null, sortOrder: 1},
            {id: 5, topic: 'PRICING_PLAN', sortOrder: 1},
        ] as unknown as SupportQuickReply[];

        expect(prioritizeQuickReplies(items, 'PRICING_PLAN').map(i => i.id)).toEqual([5, 3, 4, 2, 1]);
    });

    it('formats relative support timestamps across seconds, minutes, hours, and older dates', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-05T10:00:00Z'));

        expect(formatSupportTime(null)).toBe('—');
        expect(formatSupportTime('invalid')).toBe('—');
        expect(formatSupportTime('2026-12-05T09:59:30Z')).toBe('Vừa xong');
        expect(formatSupportTime('2026-12-05T09:45:00Z')).toBe('15 phút trước');
        expect(formatSupportTime('2026-12-05T07:00:00Z')).toBe('3 giờ trước');
        expect(formatSupportTime('2026-12-01T07:00:00Z')).toMatch(/\d{2}:\d{2}.*\d{2}[-/]\d{2}/);
    });
});
