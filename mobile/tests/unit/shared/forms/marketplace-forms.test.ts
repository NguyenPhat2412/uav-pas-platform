import {describe, expect, test} from 'vitest';
import {
    DOCUMENT_TYPE_OPTIONS,
    EQUIPMENT_CATEGORY_OPTIONS,
    LISTING_SORT_OPTIONS,
    LISTING_TYPE_OPTIONS,
    PRICING_MODEL_OPTIONS,
    escrowStatusLabel,
    estimateBookingSubtotal,
    extractActionableError,
    formatVndCompact,
    initialBidForm,
    initialEquipmentForm,
    initialListingForm,
    initialOnboardingForm,
    initialUavForm,
    listingTypeLabel,
    moderationStatusLabel,
    payoutStatusLabel,
    pricingModelLabel,
    pricingUnitLabel,
    providerOrderStatusLabel,
    verificationStatusLabel,
    walletTxLabel,
} from '@/shared/forms/marketplace-forms';

describe('shared/forms/marketplace-forms', () => {
    test('maps marketplace enum labels and falls back cleanly on null/unknown values', () => {
        expect(LISTING_SORT_OPTIONS.length).toBe(4);
        expect(LISTING_TYPE_OPTIONS.length).toBe(3);
        expect(PRICING_MODEL_OPTIONS.length).toBe(4);
        expect(DOCUMENT_TYPE_OPTIONS.length).toBe(8);
        expect(EQUIPMENT_CATEGORY_OPTIONS.length).toBe(5);

        expect(listingTypeLabel('WET_LEASE')).toBe('Thuê UAV kèm phi công');
        expect(listingTypeLabel(null)).toBe('Dịch vụ UAV');

        expect(pricingUnitLabel('PER_HECTARE')).toBe('ha');
        expect(pricingUnitLabel(undefined)).toBe('đơn vị');
        expect(pricingModelLabel('PER_PACKAGE')).toBe('Trọn gói nhiệm vụ');
        expect(pricingModelLabel(null)).toBe('Theo đơn vị');

        expect(verificationStatusLabel('VERIFIED')).toBe('Đã xác minh đối tác');
        expect(verificationStatusLabel('PENDING_REVIEW')).toBe('Đang chờ duyệt');
        expect(verificationStatusLabel('REJECTED')).toBe('Cần bổ sung hồ sơ');
        expect(verificationStatusLabel('SUSPENDED')).toBe('Tạm ngưng hoạt động');
        expect(verificationStatusLabel(null)).toBe('Bản nháp hồ sơ');

        expect(moderationStatusLabel('PUBLISHED')).toBe('Đang hiển thị trên sàn');
        expect(moderationStatusLabel('PENDING_REVIEW')).toBe('Chờ quản trị duyệt');
        expect(moderationStatusLabel('PAUSED')).toBe('Đang tạm ẩn');
        expect(moderationStatusLabel('REJECTED')).toBe('Từ chối duyệt');
        expect(moderationStatusLabel(null)).toBe('Bản nháp');

        expect(providerOrderStatusLabel('OPEN_RFQ')).toContain('RFQ');
        expect(providerOrderStatusLabel('PENDING_PROVIDER')).toBe('Chờ đối tác phản hồi');
        expect(providerOrderStatusLabel('ACCEPTED')).toBe('Đối tác đã nhận đơn');
        expect(providerOrderStatusLabel('DECLINED')).toBe('Đối tác từ chối');
        expect(providerOrderStatusLabel(null)).toBe('Điều phối tiêu chuẩn');

        expect(walletTxLabel('ESCROW_HOLD')).toContain('ký quỹ');
        expect(walletTxLabel('ESCROW_RELEASE')).toContain('doanh thu');
        expect(walletTxLabel('PAYOUT_REQUEST')).toContain('rút tiền');
        expect(walletTxLabel('PAYOUT_COMPLETED')).toContain('giải ngân');
        expect(walletTxLabel('PAYOUT_REJECTED')).toContain('từ chối');
        expect(walletTxLabel('ESCROW_REFUND')).toContain('Hoàn tiền');

        expect(payoutStatusLabel('PAID')).toBe('Đã giải ngân');
        expect(payoutStatusLabel('REJECTED')).toBe('Từ chối (Đã hoàn ví)');
        expect(payoutStatusLabel('PENDING')).toBe('Chờ kế toán duyệt');

        expect(escrowStatusLabel('UNFUNDED')).toContain('VietQR');
        expect(escrowStatusLabel('HELD')).toContain('Ký quỹ');
        expect(escrowStatusLabel('DISPUTED')).toContain('khóa');
        expect(escrowStatusLabel('RELEASED')).toContain('giải ngân');
        expect(escrowStatusLabel('REFUNDED')).toContain('Hoàn');
        expect(escrowStatusLabel(null)).toContain('Chưa phát hành');
    });

    test('extractActionableError prioritizes details map, then message, then fallback', () => {
        expect(
            extractActionableError({details: {a: 'Bad field', b: '   ', c: 'Another'}, message: 'Generic'}, 'Fallback'),
        ).toBe('Bad field · Another');
        expect(extractActionableError({details: [], message: '  Server message  '}, 'Fallback')).toBe('Server message');
        expect(extractActionableError({message: '   '}, 'Fallback')).toBe('Fallback');
        expect(extractActionableError(null, 'Fallback')).toBe('Fallback');
    });

    test('formats VND prices and rounds booking subtotals enforcing minUnits and 0.5 floor', () => {
        expect(formatVndCompact(null)).toBe('Liên hệ');
        expect(formatVndCompact(Number.NaN)).toBe('Liên hệ');
        expect(formatVndCompact(0)).toBe('0 ₫');
        expect(formatVndCompact(1500000.6)).toContain('1.500.001');
        expect(formatVndCompact(1500000.6)).toMatch(/₫$/);

        expect(estimateBookingSubtotal(1_000_000, 3, 1)).toBe(3_000_000);
        expect(estimateBookingSubtotal(1_000_000, 0.2, 2)).toBe(2_000_000);
        expect(estimateBookingSubtotal(1_000_000, Number.NaN, 1.5)).toBe(1_500_000);
        expect(estimateBookingSubtotal(999_999, 0.1, 0)).toBe(500_000);
    });

    test('builds initial onboarding, listing, uav, equipment, and bid form drafts', () => {
        const emptyOnboard = initialOnboardingForm(null, 80);
        expect(emptyOnboard.province).toBe('Hà Nội');
        expect(emptyOnboard.serviceRadiusKm).toBe(80);
        expect(emptyOnboard.submitForReview).toBe(true);

        const existingOnboard = initialOnboardingForm({displayName: 'Sky', province: 'Đà Nẵng', serviceRadiusKm: 150} as never);
        expect(existingOnboard.displayName).toBe('Sky');
        expect(existingOnboard.province).toBe('Đà Nẵng');
        expect(existingOnboard.serviceRadiusKm).toBe(150);

        expect(initialListingForm('TP.HCM', 50)).toMatchObject({province: 'TP.HCM', serviceRadiusKm: 50, basePriceVnd: 1500000});
        expect(initialUavForm()).toEqual({model: '', serialNumber: '', registrationNumber: '', maxTakeoffWeightKg: null, manufacturer: 'DJI Enterprise'});
        expect(initialEquipmentForm()).toEqual({name: '', type: 'SENSOR', serialNumber: '', quantity: 1});
        expect(initialBidForm()).toMatchObject({proposedPriceVnd: 2500000, estimatedDeliveryHours: 24});
    });
});
