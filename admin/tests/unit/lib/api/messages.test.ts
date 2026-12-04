import {describe, expect, it} from 'vitest';
import {apiMessageCodes, apiMessages, clientText} from '@/lib/api/messages';

describe('lib/api/messages', () => {
    it('formats HTTP status fallback messages in vi, en, and ja', () => {
        expect(clientText.vi.failed(500)).toBe('Yêu cầu thất bại (mã 500).');
        expect(clientText.en.failed(404)).toBe('Request failed (code 404).');
        expect(clientText.ja.failed(503)).toBe('リクエストに失敗しました（コード 503）。');
    });

    it('keeps vi, en, and ja translation tables aligned for all known backend messages and codes', () => {
        const viKeys = Object.keys(apiMessages.vi).sort();
        expect(Object.keys(apiMessages.en).sort()).toEqual(viKeys);
        expect(Object.keys(apiMessages.ja).sort()).toEqual(viKeys);

        for (const msg of Object.keys(apiMessageCodes)) {
            expect(apiMessages.vi[msg]).toBeTruthy();
            expect(apiMessages.en[msg]).toBeTruthy();
            expect(apiMessages.ja[msg]).toBeTruthy();
        }
    });
});
