import {describe, expect, it} from 'vitest';
import {
    buildAutoDispatchInput,
    buildListingModerationInput,
    buildManualDispatchInput,
    canAdminCancelMarketplaceOrder,
    canAdminCancelSubscription,
    formatAdminConflictError,
    formatMarketplaceVnd,
    sanitizeEntityName,
    sanitizeMarketplaceText,
    validateAdminOrderCancelReason,
    validateListingModerationInput,
    validatePayoutProcessInput,
    validateProviderModerationInput,
} from '@/forms/admin-marketplace-form';

describe('forms/admin-marketplace-form', () => {
    it('formats VND amounts with rounding and handles 0/NaN safely', () => {
        expect(formatMarketplaceVnd(1250000.6)).toBe('1.250.001 ₫');
        expect(formatMarketplaceVnd(0)).toBe('0 ₫');
        expect(formatMarketplaceVnd(Number.NaN)).toBe('0 ₫');
    });

    it('sanitizes legacy illustrative suffixes and RTK positioning claims', () => {
        expect(sanitizeEntityName('Đội Bay M350 RTK (minh họa)')).toBe('Đội Bay M350 GNSS');
        expect(sanitizeMarketplaceText('Khảo sát — giả lập · RTK')).toBe('Khảo sát · GNSS');
        expect(sanitizeEntityName(null)).toBe('');
    });

    it('maps known conflict codes via translator and falls back to Error message or retry key', () => {
        const t = (key: string) =>
            key === 'adminCommerce.marketplace.conflicts.UAV_TIME_CONFLICT'
                ? 'UAV bận trong khung giờ này'
                : key === 'adminCommerce.marketplace.retry'
                  ? 'Thử lại'
                  : key;

        expect(formatAdminConflictError({code: 'UAV_TIME_CONFLICT'}, t)).toBe('UAV bận trong khung giờ này');
        expect(formatAdminConflictError({code: 'UAV_IN_USE'}, t)).toBe('Thử lại');
        expect(formatAdminConflictError(new Error('  Backend failed  '), t)).toBe('Backend failed');
        expect(formatAdminConflictError(null, t)).toBe('Thử lại');
    });

    it('validates provider moderation fee rate bounds (0-50%) and requires note on REJECTED/SUSPENDED', () => {
        expect(validateProviderModerationInput({status: 'VERIFIED', rawFeePct: '-1'})).toMatchObject({
            ok: false,
            code: 'INVALID_FEE_RATE',
        });
        expect(validateProviderModerationInput({status: 'VERIFIED', rawFeePct: '50.1'})).toMatchObject({
            ok: false,
            code: 'INVALID_FEE_RATE',
        });
        expect(validateProviderModerationInput({status: 'REJECTED', rawNote: '   '})).toMatchObject({
            ok: false,
            code: 'NOTE_REQUIRED',
        });
        expect(validateProviderModerationInput({status: 'SUSPENDED'})).toMatchObject({
            ok: false,
            code: 'NOTE_REQUIRED',
        });

        expect(
            validateProviderModerationInput({status: 'VERIFIED', rawFeePct: '12.5', rawNote: '  Đạt chuẩn  '}),
        ).toEqual({
            ok: true,
            payload: {status: 'VERIFIED', reviewNote: 'Đạt chuẩn', commissionRateOverride: 0.125},
        });
        expect(validateProviderModerationInput({status: 'VERIFIED', rawFeePct: '0'})).toEqual({
            ok: true,
            payload: {status: 'VERIFIED', reviewNote: undefined, commissionRateOverride: 0},
        });
    });

    it('validates listing moderation note requirement and builds dispatch inputs', () => {
        expect(validateListingModerationInput({status: 'REJECTED', featured: false})).toMatchObject({
            ok: false,
            code: 'NOTE_REQUIRED',
        });
        expect(validateListingModerationInput({status: 'PAUSED', rawNote: ' ', featured: true})).toMatchObject({
            ok: false,
            code: 'NOTE_REQUIRED',
        });
        expect(validateListingModerationInput({status: 'PUBLISHED', rawNote: ' OK ', featured: true})).toEqual({
            ok: true,
            payload: {status: 'PUBLISHED', moderationNote: 'OK', featured: true},
        });
        expect(buildListingModerationInput({status: 'PUBLISHED', rawNote: '  ', featured: false})).toEqual({
            status: 'PUBLISHED',
            moderationNote: undefined,
            featured: false,
        });
        expect(buildManualDispatchInput({providerId: 8, rawNote: '  ưu tiên  '})).toEqual({
            providerId: 8,
            note: 'ưu tiên',
        });
        expect(buildAutoDispatchInput({missionId: 5, rawNote: ''})).toEqual({missionId: 5, note: undefined});
    });

    it('validates payout approval bank transfer reference vs rejection accounting note', () => {
        expect(validatePayoutProcessInput({approve: true, rawBankTransferRef: '  '})).toMatchObject({
            ok: false,
            code: 'TRANSFER_REF_REQUIRED',
        });
        expect(validatePayoutProcessInput({approve: false, rawAdminNote: ''})).toMatchObject({
            ok: false,
            code: 'ADMIN_NOTE_REQUIRED',
        });
        expect(
            validatePayoutProcessInput({approve: true, rawBankTransferRef: ' FT2601 ', rawAdminNote: ' Đã CK '}),
        ).toEqual({
            ok: true,
            payload: {approve: true, bankTransferRef: 'FT2601', adminNote: 'Đã CK'},
        });
        expect(validatePayoutProcessInput({approve: false, rawAdminNote: ' Sai STK '})).toEqual({
            ok: true,
            payload: {approve: false, bankTransferRef: undefined, adminNote: 'Sai STK'},
        });
    });

    it('enforces order/subscription cancellation eligibility and non-empty cancel reason', () => {
        expect(canAdminCancelMarketplaceOrder(null)).toBe(false);
        expect(canAdminCancelMarketplaceOrder('IN_PROGRESS')).toBe(false);
        expect(canAdminCancelMarketplaceOrder('COMPLETED')).toBe(false);
        expect(canAdminCancelMarketplaceOrder('CONFIRMED', 'IN_FLIGHT')).toBe(false);
        expect(canAdminCancelMarketplaceOrder('PENDING_DISPATCH', 'PENDING')).toBe(true);

        expect(validateAdminOrderCancelReason('  ')).toEqual({ok: false, code: 'REASON_REQUIRED'});
        expect(validateAdminOrderCancelReason('  Khách yêu cầu hủy  ')).toEqual({
            ok: true,
            reason: 'Khách yêu cầu hủy',
        });

        expect(canAdminCancelSubscription('ACTIVE')).toBe(true);
        expect(canAdminCancelSubscription('PAUSED')).toBe(true);
        expect(canAdminCancelSubscription('CANCELLED')).toBe(false);
    });
});
