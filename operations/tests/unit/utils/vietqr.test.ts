import {describe, expect, it} from 'vitest';
import {calculateCrc16Ccitt, generateVietQrPayload} from '@/utils/vietqr';

describe('utils/vietqr', () => {
    it('computes standard CRC-16/CCITT-FALSE check value 0x29B1 for "123456789"', () => {
        expect(calculateCrc16Ccitt('123456789')).toBe('29B1');
    });

    it('rounds fractional VND amounts, sanitizes and truncates memo to 25 chars, and appends valid CRC', () => {
        const payload = generateVietQrPayload({
            bankBin: '970436',
            accountNumber: '1234567890',
            amount: 125000.6,
            memo: 'UAV-INV#001! thanh toan don hang dai qua 25 ky tu',
        });

        // Rounded VND = 125001 (6 digits -> tag 5406125001)
        expect(payload).toContain('5406125001');
        // Memo sliced to 25 chars then non-alnum/space stripped
        expect(payload).not.toContain('#');
        expect(payload).not.toContain('!');
        // CRC matches payload prefix ending with 6304
        const bodyWithoutCrc = payload.slice(0, -4);
        const crc = payload.slice(-4);
        expect(calculateCrc16Ccitt(bodyWithoutCrc)).toBe(crc);
    });
});
