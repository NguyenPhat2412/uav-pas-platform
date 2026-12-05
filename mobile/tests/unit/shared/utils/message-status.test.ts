import {describe, expect, test} from 'vitest';
import {
    computeViewerInitials,
    formatReceiptClock,
    mergeMessagesWithOutbox,
    resolveSupportMessageReceipt,
    type OutboxQueueEntry,
    type ReceiptBearingMessage,
} from '@/shared/utils/message-status';

describe('shared/utils/message-status', () => {
    test('computes viewer initials and HH:mm receipt clocks safely', () => {
        expect(computeViewerInitials(null)).toBe('UV');
        expect(computeViewerInitials('   ')).toBe('UV');
        expect(computeViewerInitials('Admin')).toBe('AD');
        expect(computeViewerInitials('Nguyen Van An')).toBe('NA');

        expect(formatReceiptClock(null)).toBeNull();
        expect(formatReceiptClock('bad-date')).toBeNull();
        expect(formatReceiptClock('2026-12-05T08:05:00Z')).toMatch(/^\d{2}:\d{2}$/);
    });

    test('mergeMessagesWithOutbox suppresses transient WS duplicates and keeps failed/unmatched optimistic rows', () => {
        const persisted: ReceiptBearingMessage[] = [
            {id: 1, senderRole: 'VISITOR', senderName: 'An', content: 'Hello', createdAt: '2026-12-05T10:00:02Z'},
        ];
        const outbox: OutboxQueueEntry[] = [
            {
                clientKey: 'k-dup',
                scopeKey: 'thread-1',
                senderRole: 'VISITOR',
                senderName: 'An',
                content: 'Hello',
                createdAt: '2026-12-05T10:00:00Z',
                status: 'sending',
            },
            {
                clientKey: 'k-fail',
                scopeKey: 'thread-1',
                senderRole: 'VISITOR',
                senderName: 'An',
                content: 'Retry me',
                createdAt: '2026-12-05T10:01:00Z',
                status: 'failed',
            },
            {
                clientKey: 'k-other',
                scopeKey: 'thread-2',
                senderRole: 'VISITOR',
                senderName: 'Other',
                content: 'Wrong scope',
                createdAt: '2026-12-05T10:01:00Z',
                status: 'sending',
            },
        ];

        expect(mergeMessagesWithOutbox(persisted, outbox, null)).toEqual(persisted);
        expect(mergeMessagesWithOutbox(persisted, outbox, 'thread-none')).toEqual(persisted);

        const merged = mergeMessagesWithOutbox(persisted, outbox, 'thread-1');
        expect(merged).toHaveLength(2);
        expect(merged[0]?.id).toBe(1);
        expect(merged[1]).toMatchObject({content: 'Retry me', deliveryStatus: 'failed', clientKey: 'k-fail'});
        expect(merged[1]!.id).toBeLessThan(0);

        // When all outbox entries deduplicate, returns persisted cleanly
        expect(mergeMessagesWithOutbox(persisted, [outbox[0]!], 'thread-1')).toEqual(persisted);
    });

    test('resolveSupportMessageReceipt renders sending/failed on every message and sent/delivered/seen only on latest persisted own message', () => {
        const msgs: ReceiptBearingMessage[] = [
            {id: 1, senderRole: 'VISITOR', senderName: 'An', content: 'm1', createdAt: '2026-12-05T10:00:00Z', readAt: '2026-12-05T10:00:10Z'},
            {id: 2, senderRole: 'ADMIN', senderName: 'Mod', content: 'm2', createdAt: '2026-12-05T10:01:00Z'},
            {id: 3, senderRole: 'VISITOR', senderName: 'An', content: 'm3', createdAt: '2026-12-05T10:02:00Z', readAt: '2026-12-05T10:03:00Z', seenByName: 'Tran Binh'},
            {id: -1, senderRole: 'VISITOR', senderName: 'An', content: 'm4', createdAt: '2026-12-05T10:04:00Z', deliveryStatus: 'sending'},
            {id: -2, senderRole: 'VISITOR', senderName: 'An', content: 'm5', createdAt: '2026-12-05T10:05:00Z', deliveryStatus: 'failed'},
        ];

        // Earlier persisted message gets null; other sender's message gets null
        expect(resolveSupportMessageReceipt(msgs, 0, 'VISITOR')).toBeNull();
        expect(resolveSupportMessageReceipt(msgs, 1, 'VISITOR')).toBeNull();

        // Latest persisted message shows seen with initials
        const seen = resolveSupportMessageReceipt(msgs, 2, 'VISITOR', 'en');
        expect(seen).toMatchObject({status: 'seen', label: 'Seen', viewerName: 'Tran Binh', viewerInitials: 'TB'});
        expect(seen?.detail).toContain('Seen by Tran Binh');

        // Optimistic sending & failed always render
        expect(resolveSupportMessageReceipt(msgs, 3, 'VISITOR', 'ja')).toMatchObject({status: 'sending', label: '送信中'});
        expect(resolveSupportMessageReceipt(msgs, 4, 'VISITOR', 'vi')).toMatchObject({status: 'failed', label: 'Không gửi được · Thử lại'});

        // Delivered and sent states + default viewer name when seenByName is absent
        const delivered = resolveSupportMessageReceipt(
            [{id: 10, senderRole: 'ADMIN', senderName: 'Mod', content: 'Hi', createdAt: '2026-12-05T10:00:00Z', deliveredAt: '2026-12-05T10:00:05Z'}],
            0,
            'ADMIN',
            'vi',
        );
        expect(delivered?.status).toBe('delivered');
        expect(delivered?.detail).toContain('Đã nhận');

        const sent = resolveSupportMessageReceipt(
            [{id: 11, senderRole: 'ADMIN', senderName: 'Mod', content: 'Hi', createdAt: '2026-12-05T10:00:00Z'}],
            0,
            'ADMIN',
            'en',
        );
        expect(sent).toMatchObject({status: 'sent', label: 'Sent', detail: null});

        const defaultViewer = resolveSupportMessageReceipt(
            [{id: 12, senderRole: 'ADMIN', senderName: 'Mod', content: 'Hi', createdAt: '2026-12-05T10:00:00Z', readAt: 'invalid-time'}],
            0,
            'ADMIN',
            'ja',
        );
        expect(defaultViewer?.viewerName).toBe('お客様');
        expect(defaultViewer?.detail).toBe('お客様が既読');
    });
});
