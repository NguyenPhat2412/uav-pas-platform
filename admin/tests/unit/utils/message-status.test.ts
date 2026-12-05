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
    it('computes viewer initials and HH:mm receipt clocks', () => {
        expect(computeViewerInitials('')).toBe('UV');
        expect(computeViewerInitials('Admin')).toBe('AD');
        expect(computeViewerInitials('Nguyễn Văn An')).toBe('NA');

        expect(formatReceiptClock(null)).toBeNull();
        expect(formatReceiptClock('bad-date')).toBeNull();
        expect(formatReceiptClock('2026-12-05T08:05:00Z')).toMatch(/^\d{2}:\d{2}$/);
    });

    it('merges FIFO outbox with persisted messages while deduplicating recently confirmed sending entries', () => {
        const persisted: ReceiptBearingMessage[] = [
            {
                id: 10,
                senderRole: 'ADMIN',
                senderName: 'Admin',
                content: 'Already arrived via WS',
                createdAt: '2026-12-05T08:00:02Z',
            },
        ];
        const outbox: OutboxQueueEntry[] = [
            {
                clientKey: 'k1',
                scopeKey: 'thread-1',
                senderRole: 'ADMIN',
                senderName: 'Admin',
                content: 'Already arrived via WS',
                createdAt: '2026-12-05T08:00:00Z',
                status: 'sending',
            },
            {
                clientKey: 'k2',
                scopeKey: 'thread-1',
                senderRole: 'ADMIN',
                senderName: 'Admin',
                content: 'Still sending',
                createdAt: '2026-12-05T08:01:00Z',
                status: 'sending',
            },
            {
                clientKey: 'k3',
                scopeKey: 'thread-1',
                senderRole: 'ADMIN',
                senderName: 'Admin',
                content: 'Failed msg',
                createdAt: '2026-12-05T08:02:00Z',
                status: 'failed',
            },
            {
                clientKey: 'k4',
                scopeKey: 'other-thread',
                senderRole: 'ADMIN',
                senderName: 'Admin',
                content: 'Ignored',
                createdAt: '2026-12-05T08:02:00Z',
                status: 'sending',
            },
        ];

        const merged = mergeMessagesWithOutbox(persisted, outbox, 'thread-1');
        expect(merged.map(m => m.content)).toEqual(['Already arrived via WS', 'Still sending', 'Failed msg']);
        expect(merged[1].id).toBeLessThan(0);
        expect(merged[2].deliveryStatus).toBe('failed');
        expect(mergeMessagesWithOutbox(persisted, outbox, null)).toEqual(persisted);
    });

    it('resolves sending/failed on every message and sent/delivered/seen only on the sender latest persisted message', () => {
        const msgs: ReceiptBearingMessage[] = [
            {id: 1, senderRole: 'ADMIN', senderName: 'A', content: 'Old', createdAt: '2026-12-05T08:00:00Z', deliveredAt: '2026-12-05T08:00:05Z'},
            {id: 2, senderRole: 'VISITOR', senderName: 'V', content: 'Reply', createdAt: '2026-12-05T08:01:00Z'},
            {id: 3, senderRole: 'ADMIN', senderName: 'A', content: 'Latest', createdAt: '2026-12-05T08:02:00Z', readAt: '2026-12-05T08:02:10Z', seenByName: 'Tran Minh'},
            {id: -1, senderRole: 'ADMIN', senderName: 'A', content: 'Queued', createdAt: '2026-12-05T08:03:00Z', deliveryStatus: 'sending'},
            {id: -2, senderRole: 'ADMIN', senderName: 'A', content: 'Retry', createdAt: '2026-12-05T08:04:00Z', deliveryStatus: 'failed'},
        ];

        expect(resolveSupportMessageReceipt(msgs, 0, 'ADMIN')).toBeNull(); // not latest persisted
        expect(resolveSupportMessageReceipt(msgs, 1, 'ADMIN')).toBeNull(); // other role
        expect(resolveSupportMessageReceipt(msgs, 2, 'ADMIN', 'en')).toMatchObject({
            status: 'seen',
            label: 'Seen',
            viewerName: 'Tran Minh',
            viewerInitials: 'TM',
        });
        expect(resolveSupportMessageReceipt(msgs, 3, 'ADMIN', 'vi')).toMatchObject({status: 'sending', label: 'Đang gửi'});
        expect(resolveSupportMessageReceipt(msgs, 4, 'ADMIN', 'ja')).toMatchObject({status: 'failed', label: '送信失敗・再試行'});

        // Delivered & Sent states on latest persisted
        expect(
            resolveSupportMessageReceipt(
                [{id: 10, senderRole: 'ADMIN', senderName: 'A', content: 'Hi', createdAt: '2026-12-05T08:00:00Z', deliveredAt: '2026-12-05T08:00:01Z'}],
                0,
                'ADMIN',
                'vi',
            ),
        ).toMatchObject({status: 'delivered', label: 'Đã nhận'});

        expect(
            resolveSupportMessageReceipt(
                [{id: 11, senderRole: 'VISITOR', senderName: 'V', content: 'Hi', createdAt: '2026-12-05T08:00:00Z'}],
                0,
                'VISITOR',
                'en',
            ),
        ).toMatchObject({status: 'sent', label: 'Sent'});
    });
});
