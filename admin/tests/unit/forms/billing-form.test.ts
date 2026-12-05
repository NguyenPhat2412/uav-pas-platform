import {describe, expect, it} from 'vitest';
import {
    canSubmitCreateInvoice,
    canSubmitServicePlan,
    canSubmitUserQuota,
    createServicePlanDraft,
    emptyCreateInvoiceDraft,
    invoiceFieldErrors,
    quotaFieldErrors,
    servicePlanFieldErrors,
    toCreateInvoicePayload,
    toServicePlanPayload,
    toUserQuotaDraft,
    toUserQuotaPayload,
} from '@/forms/billing-form';

describe('forms/billing-form', () => {
    it('creates, validates, and normalizes service plan payloads (uppercase code, edit allows empty code)', () => {
        const empty = createServicePlanDraft(null);
        expect(empty).toMatchObject({billingCycle: 'MONTHLY', maxMonthlyFlightHours: '20', maxConcurrentUavs: '1', allowSarAi: false});
        expect(canSubmitServicePlan(empty, false)).toBe(false);

        const filled = {
            ...empty,
            code: ' pro_plus ',
            name: ' Gói Pro Plus ',
            price: '1500000',
            description: '  ',
        };
        expect(canSubmitServicePlan(filled, false)).toBe(true);
        expect(canSubmitServicePlan({...filled, code: ''}, true)).toBe(true);
        expect(toServicePlanPayload(filled)).toEqual({
            code: 'PRO_PLUS',
            name: 'Gói Pro Plus',
            price: 1500000,
            billingCycle: 'MONTHLY',
            maxMonthlyFlightHours: 20,
            maxConcurrentUavs: 1,
            allowSarAi: false,
            description: undefined,
        });
        expect(servicePlanFieldErrors({fields: {code: 'Trùng mã'}})).toEqual({code: 'Trùng mã'});
        expect(servicePlanFieldErrors(null)).toBeNull();
    });

    it('validates and normalizes create invoice draft and optional planId/missionId', () => {
        const draft = emptyCreateInvoiceDraft();
        expect(canSubmitCreateInvoice(draft)).toBe(false);

        const valid = {
            customer: {id: 14, name: 'Cty A'},
            amount: '2500000',
            planId: ' 3 ',
            missionId: '',
            notes: '  Thanh toán đợt 1  ',
        };
        expect(canSubmitCreateInvoice(valid)).toBe(true);
        expect(toCreateInvoicePayload(valid)).toEqual({
            userId: 14,
            amount: 2500000,
            notes: 'Thanh toán đợt 1',
            planId: 3,
            missionId: undefined,
        });
        expect(toCreateInvoicePayload({...draft, amount: '0'}).userId).toBe(0);
        expect(invoiceFieldErrors({fields: {amount: 'Số nguyên dương'}})).toEqual({amount: 'Số nguyên dương'});
        expect(invoiceFieldErrors({})).toBeNull();
    });

    it('converts and validates user quota draft and payload', () => {
        const draft = toUserQuotaDraft({planCode: 'PRO', flightHoursLimit: 60});
        expect(draft).toEqual({planCode: 'PRO', flightHoursLimit: '60'});
        expect(canSubmitUserQuota(draft)).toBe(true);
        expect(canSubmitUserQuota({planCode: ' ', flightHoursLimit: '60'})).toBe(false);
        expect(toUserQuotaPayload(7, {planCode: ' PRO ', flightHoursLimit: '80'})).toEqual({
            userId: 7,
            planCode: 'PRO',
            flightHoursLimit: 80,
        });
        expect(quotaFieldErrors({fields: {flightHoursLimit: '>= 0'}})).toEqual({flightHoursLimit: '>= 0'});
        expect(quotaFieldErrors(undefined)).toBeNull();
    });
});
