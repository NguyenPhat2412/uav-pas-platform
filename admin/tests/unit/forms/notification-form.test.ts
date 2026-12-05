import {describe, expect, it} from 'vitest';
import {
    canSubmitSendNotification,
    emptySendNotificationDraft,
    notificationFieldErrors,
    toSendNotificationPayload,
} from '@/forms/notification-form';

describe('forms/notification-form', () => {
    it('validates recipient/title/content, trims payload, and extracts field errors', () => {
        const empty = emptySendNotificationDraft();
        expect(empty.type).toBe('SYSTEM');
        expect(canSubmitSendNotification(empty)).toBe(false);

        const filled = {
            recipient: {id: 19, name: 'Operator A'},
            title: '  Bảo trì hệ thống  ',
            content: '  Dự kiến 22:00  ',
            type: 'ALERT' as const,
        };
        expect(canSubmitSendNotification(filled)).toBe(true);
        expect(canSubmitSendNotification({...filled, title: '  '})).toBe(false);
        expect(toSendNotificationPayload(filled)).toEqual({
            userId: 19,
            title: 'Bảo trì hệ thống',
            content: 'Dự kiến 22:00',
            type: 'ALERT',
        });
        expect(toSendNotificationPayload(empty).userId).toBe(0);
        expect(notificationFieldErrors({fields: {title: 'Bắt buộc'}})).toEqual({title: 'Bắt buộc'});
        expect(notificationFieldErrors(null)).toBeNull();
    });
});
