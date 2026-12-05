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

    test('formats generic HTTP status failure messages in vi, en, and ja', () => {
        expect(clientText.vi.failed(502)).toContain('502');
        expect(clientText.en.failed(502)).toContain('502');
        expect(clientText.ja.failed(502)).toContain('502');
    });
});
