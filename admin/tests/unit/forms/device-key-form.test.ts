import {describe, expect, it} from 'vitest';
import {
    canSubmitDeviceKeyCreate,
    deviceKeyFieldErrors,
    emptyDeviceKeyCreateDraft,
    toDeviceKeyCreatePayload,
} from '@/forms/device-key-form';

describe('forms/device-key-form', () => {
    it('validates non-empty name and normalizes optional uavId and 16-char datetime-local expiresAt', () => {
        const empty = emptyDeviceKeyCreateDraft();
        expect(canSubmitDeviceKeyCreate(empty)).toBe(false);
        expect(canSubmitDeviceKeyCreate({...empty, name: '  Gateway-01  '})).toBe(true);

        expect(
            toDeviceKeyCreatePayload({
                name: '  Gateway-01  ',
                uavId: ' 12 ',
                expiresAt: '2026-12-31T23:59',
            }),
        ).toEqual({
            name: 'Gateway-01',
            uavId: 12,
            expiresAt: '2026-12-31T23:59:00',
        });

        expect(
            toDeviceKeyCreatePayload({
                name: 'Gateway-02',
                uavId: '  ',
                expiresAt: '2026-12-31T23:59:30',
            }),
        ).toEqual({
            name: 'Gateway-02',
            uavId: null,
            expiresAt: '2026-12-31T23:59:30',
        });

        expect(toDeviceKeyCreatePayload({name: 'NoExp', uavId: '', expiresAt: ''}).expiresAt).toBeNull();
        expect(deviceKeyFieldErrors({fields: {name: 'Đã tồn tại'}})).toEqual({name: 'Đã tồn tại'});
        expect(deviceKeyFieldErrors(null)).toBeNull();
    });
});
