import {describe, expect, it} from 'vitest';
import {calculateCrc16Ccitt, generateVietQrPayload} from '@/utils/vietqr';
import {estimateBookingSubtotal, formatVndCompact} from '@/forms/marketplace-forms';

/** Splits an EMVCo payload into {tag: value}; throws if a length field lies. */
function parseTlv(payload: string): Record<string, string> {
    const out: Record<string, string> = {};
    let i = 0;
    while (i < payload.length) {
        const tag = payload.slice(i, i + 2);
        const len = Number(payload.slice(i + 2, i + 4));
        const value = payload.slice(i + 4, i + 4 + len);
        if (!/^\d{2}$/.test(tag) || value.length !== len) throw new Error(`bad TLV at ${i}`);
        out[tag] = value;
        i += 4 + len;
    }
    return out;
}

const QR = {bankBin: '970436', accountNumber: '0071000123456', amount: 1_250_000, memo: 'INV2026 0042'};

describe('VietQR payload (money goes to this account, this amount)', () => {
    it('uses CRC-16/CCITT-FALSE (standard check value for "123456789" is 29B1)', () => {
        expect(calculateCrc16Ccitt('123456789')).toBe('29B1');
    });

    it('encodes bank BIN, account, VND currency and the exact amount as valid TLV', () => {
        const tlv = parseTlv(generateVietQrPayload(QR));

        expect(tlv['00']).toBe('01');
        expect(tlv['01']).toBe('12'); // dynamic QR: amount is fixed, payer cannot edit it
        expect(tlv['53']).toBe('704');
        expect(tlv['54']).toBe('1250000');
        expect(tlv['58']).toBe('VN');

        const merchant = parseTlv(tlv['38']);
        expect(merchant['00']).toBe('A000000727');
        expect(merchant['02']).toBe('QRIBFTTA');
        expect(parseTlv(merchant['01'])).toEqual({'00': '970436', '01': '0071000123456'});
        expect(parseTlv(tlv['62'])['08']).toBe('INV2026 0042');
    });

    it('ends with a CRC that matches everything before it', () => {
        const payload = generateVietQrPayload(QR);
        expect(payload.slice(-8, -4)).toBe('6304');
        expect(payload.slice(-4)).toBe(calculateCrc16Ccitt(payload.slice(0, -4)));
    });

    it('rounds fractional amounts to whole dong', () => {
        expect(parseTlv(generateVietQrPayload({...QR, amount: 99_999.6}))['54']).toBe('100000');
    });

    it('keeps the memo bank-safe: max 25 chars, no punctuation that banks reject', () => {
        const memo = parseTlv(parseTlv(generateVietQrPayload({...QR, memo: 'HD#2026/0042; thanh-toan-dich-vu-bay'}))['62'])['08'];
        expect(memo).toMatch(/^[a-zA-Z0-9 ]*$/);
        expect(memo.length).toBeLessThanOrEqual(25);
        expect(memo.startsWith('HD20260042')).toBe(true);
    });
});

describe('booking price estimate', () => {
    it('multiplies price by units and rounds to whole dong', () => {
        expect(estimateBookingSubtotal(1_500_000, 3)).toBe(4_500_000);
        expect(estimateBookingSubtotal(333_333, 1.5)).toBe(500_000);
    });

    it('never charges below the minimum units, and never below half a unit', () => {
        expect(estimateBookingSubtotal(1_000_000, 1, 2)).toBe(2_000_000);
        expect(estimateBookingSubtotal(1_000_000, 0)).toBe(1_000_000);
        expect(estimateBookingSubtotal(1_000_000, 0.2, 0)).toBe(500_000);
        expect(estimateBookingSubtotal(1_000_000, -5, 0)).toBe(500_000);
    });

    it('falls back to the minimum when units is not a number', () => {
        expect(estimateBookingSubtotal(1_000_000, Number.NaN, 3)).toBe(3_000_000);
    });

    it('shows "Liên hệ" instead of a fake price when the price is unknown', () => {
        expect(formatVndCompact(null)).toBe('Liên hệ');
        expect(formatVndCompact(Number.NaN)).toBe('Liên hệ');
        expect(formatVndCompact(1234567.4).replace(/\s/g, ' ')).toBe('1.234.567 ₫');
    });
});
