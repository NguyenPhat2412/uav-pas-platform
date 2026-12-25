import {describe, expect, it} from 'vitest';
import {apiErrorText, clientText, isTechnicalText, readableText} from '@/lib/api/messages';
import {ApiError, isOutageError} from '@/lib/api';

const busy = clientText.vi.failed(500);

describe('error texts shown to users', () => {
    it('replaces server faults, but keeps a fault explained for people and refusals screens switch on', () => {
        expect(apiErrorText('vi', 500, 'An internal server error occurred. Please try again later')).toBe(busy);
        expect(apiErrorText('vi', 500, 'could not execute statement')).toBe(busy);
        expect(apiErrorText('vi', 503, 'STORAGE_POOL_DOWN')).toBe(busy);
        expect(apiErrorText('vi', 502, undefined)).toBe(busy);
        expect(apiErrorText('vi', 503, 'Kho lưu trữ tệp chưa sẵn sàng (Google Drive HTTP 403).')).toBe('Kho lưu trữ tệp chưa sẵn sàng.');
        expect(apiErrorText('vi', 409, 'MISSION_INVALID_STATUS')).toBe('MISSION_INVALID_STATUS');
        expect(apiErrorText('vi', 400, 'Invalid request')).toBe('Dữ liệu gửi lên không hợp lệ.');
        expect(apiErrorText('vi', 429, 'Too many')).toBe(clientText.vi.tooManyRequests);
    });

    it('recognises machine codes and exception texts, and leaves sentences alone', () => {
        for (const text of ['ORDER_NOT_FOUND', 'UAV_TIME_CONFLICT: 12', 'Failed to fetch', 'HTTP 500', "TypeError: Cannot read properties of undefined (reading 'x')"])
            expect(isTechnicalText(text), text).toBe(true);
        for (const text of ['Đơn này đã được xử lý.', 'UAV đang bay', 'Invoice is already paid']) expect(isTechnicalText(text), text).toBe(false);
        expect(readableText('vi', 'ORDER_NOT_FOUND')).toBe(clientText.vi.failed(400));
        expect(readableText('vi', 'INTERNAL_SERVER_ERROR')).toBe(busy);
        expect(readableText('en', 'Invoice is already paid')).toBe('Invoice is already paid');
    });

    it('tells a system outage from one feature being off', () => {
        const failed = (status: number, code?: string) => new ApiError(status, '', '', '/x', code);
        expect([failed(0, 'NETWORK_ERROR'), failed(502), failed(504), failed(503), failed(503, 'maintenance_mode')].every(isOutageError)).toBe(true);
        expect([failed(503, 'PAYMENT_UNAVAILABLE'), failed(500), failed(404), new Error('x')].some(isOutageError)).toBe(false);
    });
});
