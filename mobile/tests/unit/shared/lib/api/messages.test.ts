import {describe, expect, test} from 'vitest';
import {apiMessageCodes, apiMessages, clientText} from '@/shared/lib/api/messages';

describe('shared/lib/api/messages', () => {
    test('provides symmetric translations across vi, en, ja and stable codes for auth/airspace/permit messages', () => {
        const viKeys = Object.keys(apiMessages.vi).sort();
        expect(Object.keys(apiMessages.en).sort()).toEqual(viKeys);
        expect(Object.keys(apiMessages.ja).sort()).toEqual(viKeys);

        for (const msg of Object.keys(apiMessageCodes)) {
            expect(apiMessages.vi[msg]).toBeTruthy();
            expect(apiMessages.en[msg]).toBeTruthy();
            expect(apiMessages.ja[msg]).toBeTruthy();
        }
    });

    test('never shows a status code when the server gives no usable text', () => {
        for (const locale of ['vi', 'en', 'ja'] as const) {
            for (const status of [0, 400, 404, 500, 502, 503]) expect(clientText[locale].failed(status)).not.toMatch(/\d{3}/);
            expect(clientText[locale].failed(0)).not.toBe(clientText[locale].failed(500));
            expect(clientText[locale].failed(409)).not.toBe(clientText[locale].failed(500));
        }
        expect(clientText.vi.failed(500)).toBe('Hệ thống đang bận một chút. Bạn thử lại sau 30 giây nha.');
    });
});
