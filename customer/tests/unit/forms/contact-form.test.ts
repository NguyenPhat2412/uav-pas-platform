import {describe, expect, it} from 'vitest';
import {
    canSubmitContactInquiry,
    CONTACT_TOPICS,
    contactFieldErrors,
    emptyContactInquiryDraft,
    toContactInquiryPayload,
} from '@/forms/contact-form';

describe('contact-form', () => {
    it('validates required name + contactInfo and composes scope tag and fallback message', () => {
        const draft = emptyContactInquiryDraft();
        expect(CONTACT_TOPICS).toContain(draft.topic);
        expect(canSubmitContactInquiry(draft)).toBe(false);
        expect(canSubmitContactInquiry({...draft, fullName: 'An', contactInfo: '  '})).toBe(false);
        expect(canSubmitContactInquiry({...draft, fullName: 'An', contactInfo: '0909'})).toBe(true);

        expect(toContactInquiryPayload({
            fullName: '  Nguyễn An ',
            organization: '   ',
            contactInfo: ' 0909123456 ',
            topic: 'PRICING_PLAN',
            scopeTag: ' 50 ha / tháng 6 ',
            message: '',
        })).toEqual({
            fullName: 'Nguyễn An',
            organization: undefined,
            contactInfo: '0909123456',
            topic: 'PRICING_PLAN',
            message: '[Quy mô / Tiến độ: 50 ha / tháng 6] Yêu cầu tư vấn dịch vụ và hỗ trợ điều phối nhiệm vụ UAV.',
        });

        expect(toContactInquiryPayload({
            fullName: 'Bình',
            organization: ' Sky Co ',
            contactInfo: 'b@sky.vn',
            topic: 'SURVEY_SERVICE',
            scopeTag: '',
            message: ' Cần báo giá ',
        })).toEqual({
            fullName: 'Bình',
            organization: 'Sky Co',
            contactInfo: 'b@sky.vn',
            topic: 'SURVEY_SERVICE',
            message: 'Cần báo giá',
        });

        expect(contactFieldErrors({fields: {contactInfo: 'Required'}})).toEqual({contactInfo: 'Required'});
        expect(contactFieldErrors({fields: {}})).toBeNull();
    });
});
