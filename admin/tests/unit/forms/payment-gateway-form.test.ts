import {describe, expect, it} from 'vitest';
import {
    NAPAS_BANK_PRESETS,
    canSubmitPaymentGateway,
    paymentGatewayDraftFromConfig,
    toPaymentGatewayPayload,
    validatePaymentGatewayDraft,
} from '@/forms/payment-gateway-form';

describe('forms/payment-gateway-form', () => {
    it('hydrates draft converting vatRate (0.08 -> 8%) and validates NAPAS BIN, account number, holder, and VAT bounds', () => {
        expect(NAPAS_BANK_PRESETS.length).toBeGreaterThanOrEqual(10);
        const draft = paymentGatewayDraftFromConfig({
            bankBin: '970436',
            bankName: 'Vietcombank',
            accountNumber: '0123456789',
            accountName: 'CONG TY UAV',
            vatRate: 0.08,
        } as never);
        expect(draft.vatPercent).toBe('8');
        expect(canSubmitPaymentGateway(draft)).toBe(true);

        // Partial bank fields trigger all required bank checks
        const bad = validatePaymentGatewayDraft({
            bankBin: '9704',
            bankName: 'x'.repeat(121),
            accountNumber: '12 34',
            accountName: '  ',
            vatPercent: '101',
        });
        expect(bad.bankBin).toBeTruthy();
        expect(bad.bankName).toBeTruthy();
        expect(bad.accountNumber).toBeTruthy();
        expect(bad.accountName).toBeTruthy();
        expect(bad.vatPercent).toBeTruthy();
        expect(canSubmitPaymentGateway({...draft, accountName: 'a'.repeat(121)})).toBe(false);

        // Completely empty bank section with valid VAT is allowed (disabling bank transfer)
        expect(
            canSubmitPaymentGateway({
                bankBin: '',
                bankName: '',
                accountNumber: '',
                accountName: '',
                vatPercent: '10',
            }),
        ).toBe(true);
    });

    it('normalizes accountName to uppercase and converts vatPercent to 4-decimal vatRate', () => {
        expect(
            toPaymentGatewayPayload({
                bankBin: ' 970436 ',
                bankName: ' Vietcombank ',
                accountNumber: ' 0123456789 ',
                accountName: ' cong ty uav ',
                vatPercent: '8.5',
            }),
        ).toEqual({
            bankBin: '970436',
            bankName: 'Vietcombank',
            accountNumber: '0123456789',
            accountName: 'CONG TY UAV',
            vatRate: 0.085,
        });
        expect(
            toPaymentGatewayPayload({
                bankBin: '',
                bankName: '',
                accountNumber: '',
                accountName: '',
                vatPercent: 'bad',
            }).vatRate,
        ).toBe(0.1);
    });
});
