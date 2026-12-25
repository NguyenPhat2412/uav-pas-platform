import {describe, expect, it} from 'vitest';
import {apiMessageCodes, apiMessages, clientText} from '@/lib/api/messages';

describe('lib/api/messages', () => {
    it('keeps identical message keys across vi, en, and ja locales', () => {
        const viKeys = Object.keys(apiMessages.vi).sort();
        expect(Object.keys(apiMessages.en).sort()).toEqual(viKeys);
        expect(Object.keys(apiMessages.ja).sort()).toEqual(viKeys);
    });

    it('never shows a status code when the server gives no usable text', () => {
        for (const locale of ['vi', 'en', 'ja'] as const) {
            for (const status of [0, 400, 404, 500, 502, 503]) expect(clientText[locale].failed(status)).not.toMatch(/\d{3}/);
            expect(clientText[locale].failed(0)).not.toBe(clientText[locale].failed(500));
            expect(clientText[locale].failed(409)).not.toBe(clientText[locale].failed(500));
        }
        expect(clientText.vi.failed(500)).toBe('Hệ thống đang bận một chút. Bạn thử lại sau 30 giây nha.');
    });

    it('maps every stable message code back to a localized backend error key', () => {
        for (const message of Object.keys(apiMessageCodes)) {
            expect(apiMessages.vi[message]).toBeTruthy();
            expect(apiMessages.en[message]).toBeTruthy();
            expect(apiMessages.ja[message]).toBeTruthy();
        }
    });
});
