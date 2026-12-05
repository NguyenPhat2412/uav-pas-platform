import {describe, expect, it} from 'vitest';
import {
    computeViewerInitials,
    formatReceiptClock,
    mergeMessagesWithOutbox,
    resolveSupportMessageReceipt,
    type OutboxQueueEntry,
    type ReceiptBearingMessage,
} from '@/utils/message-status';

describe('utils/message-status', () => {
    it('computes viewer initials and HH:mm clock strings with safe fallbacks', () => {
        expect(computeViewerInitials('')).toBe('UV');
        expect(computeViewerInitials('Admin')).toBe('AD');
        expect(computeViewerInitials('Nguyễn Văn An')).toBe('NA');
        expect(formatReceiptClock(null)).toBeNull();
        expect(formatReceiptClock('bad')).toBeNull();
        expect(formatReceiptClock('2026-05-01T08:05:00Z')).toMatch(/^\d{2}:\d{2}$/);
    });

    it('merges scoped outbox messages and deduplicates sending rows that already arrived over WebSocket', () => {
        const persisted: ReceiptBearingMessage[] = [
            {id: 10, senderRole: 'ADMIN', senderName: 'Ops', content: 'Đã tiếp nhận', createdAt: '2026-05-01T08:00:02Z'},
        ];
        const outbox: OutboxQueueEntry[] = [
            {
                clientKey: 'ck-1',
                scopeKey: 'thread:5',
                senderRole: 'ADMIN',
                senderName: 'Ops',
                content: 'Đã tiếp nhận',
                createdAt: '2026-05-01T08:00:00Z',
                status: 'sending',
            },
            {
                clientKey: 'ck-2',
                scopeKey: 'thread:5',
                senderRole: 'ADMIN',
                senderName: 'Ops',
                content: 'Đang kiểm tra UAV',
                createdAt: '2026-05-01T08:01:00Z',
                status: 'failed',
            },
            {
                clientKey: 'ck-other',
                scopeKey: 'thread:99',
                senderRole: 'ADMIN',
                senderName: 'Ops',
                content: 'Other thread',
                createdAt: '2026-05-01T08:01:00Z',
                status: 'sending',
            },
        ];

        const merged = mergeMessagesWithOutbox(persisted, outbox, 'thread:5');
        expect(merged).toHaveLength(2);
        expect(merged[0].id).toBe(10);
        expect(merged[1]).toMatchObject({content: 'Đang kiểm tra UAV', deliveryStatus: 'failed', clientKey: 'ck-2'});
        expect(merged[1].id).toBeLessThan(0);

        // No scopeKey returns shallow copy of persisted
        expect(mergeMessagesWithOutbox(persisted, outbox, null)).toEqual(persisted);
    });

    it('resolves sending/failed on any own message and sent/delivered/seen only on the latest persisted own message', () => {
        const messages: ReceiptBearingMessage[] = [
            {id: 1, senderRole: 'ADMIN', senderName: 'Ops', content: 'old', createdAt: '2026-05-01T08:00:00Z', readAt: '2026-05-01T08:01:00Z'},
            {id: 2, senderRole: 'VISITOR', senderName: 'Khách', content: 'ok', createdAt: '2026-05-01T08:02:00Z'},
            {id: 3, senderRole: 'ADMIN', senderName: 'Ops', content: 'latest', createdAt: '2026-05-01T08:03:00Z', readAt: '2026-05-01T08:04:00Z', seenByName: 'Trần Minh'},
            {id: -1, senderRole: 'ADMIN', senderName: 'Ops', content: 'sending', createdAt: '2026-05-01T08:05:00Z', deliveryStatus: 'sending'},
            {id: -2, senderRole: 'ADMIN', senderName: 'Ops', content: 'failed', createdAt: '2026-05-01T08:06:00Z', deliveryStatus: 'failed'},
        ];

        // Older persisted own message does not show receipt
        expect(resolveSupportMessageReceipt(messages, 0, 'ADMIN', 'vi')).toBeNull();
        // Other party's message never shows receipt
        expect(resolveSupportMessageReceipt(messages, 1, 'ADMIN', 'vi')).toBeNull();
        // Latest persisted own message shows seen with viewer initials
        expect(resolveSupportMessageReceipt(messages, 2, 'ADMIN', 'en')).toMatchObject({
            status: 'seen',
            label: 'Seen',
            viewerName: 'Trần Minh',
            viewerInitials: 'TM',
        });
        expect(resolveSupportMessageReceipt(messages, 3, 'ADMIN', 'ja')).toMatchObject({status: 'sending', label: '送信中'});
        expect(resolveSupportMessageReceipt(messages, 4, 'ADMIN', 'vi')).toMatchObject({status: 'failed'});

        // Delivered and sent states
        const delivered = [{id: 1, senderRole: 'VISITOR' as const, senderName: 'V', content: 'hi', createdAt: '2026-05-01T08:00:00Z', deliveredAt: '2026-05-01T08:00:10Z'}];
        expect(resolveSupportMessageReceipt(delivered, 0, 'VISITOR', 'en')).toMatchObject({status: 'delivered', label: 'Delivered'});

        const sent = [{id: 1, senderRole: 'VISITOR' as const, senderName: 'V', content: 'hi', createdAt: '2026-05-01T08:00:00Z'}];
        expect(resolveSupportMessageReceipt(sent, 0, 'VISITOR', 'vi')).toMatchObject({status: 'sent', label: 'Đã gửi'});
    });
});
