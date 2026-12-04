import {describe, expect, it} from 'vitest';
import {apiMessageCodes, apiMessages, clientText} from '@/lib/api/messages';

describe('lib/api/messages', () => {
    it('keeps identical message keys across vi, en, and ja locales', () => {
        const viKeys = Object.keys(apiMessages.vi).sort();
        expect(Object.keys(apiMessages.en).sort()).toEqual(viKeys);
        expect(Object.keys(apiMessages.ja).sort()).toEqual(viKeys);
    });

    it('formats HTTP failure fallback text with the exact status code in every locale', () => {
        expect(clientText.vi.failed(500)).toContain('500');
        expect(clientText.en.failed(409)).toContain('409');
        expect(clientText.ja.failed(404)).toContain('404');
    });

    it('maps every stable message code back to a localized backend error key', () => {
        for (const message of Object.keys(apiMessageCodes)) {
            expect(apiMessages.vi[message]).toBeTruthy();
            expect(apiMessages.en[message]).toBeTruthy();
            expect(apiMessages.ja[message]).toBeTruthy();
        }
    });
});
