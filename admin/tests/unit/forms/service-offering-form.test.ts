import {describe, expect, it} from 'vitest';
import {
    canSubmitServiceOffering,
    createServiceOfferingDraft,
    serviceOfferingFieldErrors,
    toServiceOfferingPayload,
} from '@/forms/service-offering-form';

describe('forms/service-offering-form', () => {
    it('hydrates service offering draft, validates required fields, and parses optional numeric specs', () => {
        const empty = createServiceOfferingDraft(null);
        expect(empty.defaultDurationMinutes).toBe('60');
        expect(canSubmitServiceOffering(empty, false)).toBe(false);

        const draft = createServiceOfferingDraft({
            id: 4,
            code: 'solar_therm',
            name: 'Kiểm tra nhiệt điện mặt trời',
            description: 'Thermal',
            defaultDurationMinutes: 90,
            sensors: ['THERMAL', 'RGB'],
            bestGsdCm: 1.5,
            maxAreaHectares: 50,
            maxWindMs: 12,
            onSiteHours: null,
            deliveryHours: 24,
        } as never);

        expect(canSubmitServiceOffering(draft, false)).toBe(true);
        expect(canSubmitServiceOffering({...draft, code: ''}, true)).toBe(true);

        const payload = toServiceOfferingPayload(
            {
                ...draft,
                code: ' solar_therm ',
                name: '  Thermal  ',
                description: '  ',
            },
            4,
        );
        expect(payload).toEqual({
            id: 4,
            code: 'SOLAR_THERM',
            details: {
                name: 'Thermal',
                description: undefined,
                defaultDurationMinutes: 90,
                sensors: ['THERMAL', 'RGB'],
                bestGsdCm: 1.5,
                maxAreaHectares: 50,
                maxWindMs: 12,
                onSiteHours: null,
                deliveryHours: 24,
            },
        });
        expect(serviceOfferingFieldErrors({fields: {code: 'Trùng mã'}})).toEqual({code: 'Trùng mã'});
        expect(serviceOfferingFieldErrors(null)).toBeNull();
    });
});
