import {describe, expect, it} from 'vitest';
import {
    canSubmitStation,
    emptyStationDraft,
    stationFieldErrors,
    toStationDraft,
    toStationPayload,
} from '@/forms/station-form';

describe('forms/station-form', () => {
    it('hydrates station drafts, enforces required code/name, parses numeric coords, and extracts field errors', () => {
        const empty = emptyStationDraft();
        expect(canSubmitStation(empty)).toBe(false);
        expect(canSubmitStation({...empty, code: ' ST-01 ', name: ' Trạm HN '})).toBe(true);

        expect(toStationDraft({
            code: 'ST-01',
            name: 'Trạm HN',
            address: null,
            latitude: 21.0285,
            longitude: 105.8542,
            description: undefined,
        })).toEqual({
            code: 'ST-01',
            name: 'Trạm HN',
            address: '',
            latitude: '21.0285',
            longitude: '105.8542',
            description: '',
        });

        expect(toStationPayload({
            code: ' ST-01 ',
            name: ' Trạm HN ',
            address: '   ',
            latitude: '21.0285',
            longitude: '',
            description: ' Ghi chú ',
        })).toEqual({
            code: 'ST-01',
            name: 'Trạm HN',
            address: undefined,
            latitude: 21.0285,
            longitude: undefined,
            description: 'Ghi chú',
        });

        expect(stationFieldErrors(null)).toBeNull();
        expect(stationFieldErrors({fields: {code: 'Trùng mã trạm'}})).toEqual({code: 'Trùng mã trạm'});
    });
});
