import assert from 'node:assert/strict';
import {describe, expect, it, test} from 'vitest';
import * as forms from '@/forms/marketplace-forms';
import {estimateBookingSubtotal, formatVndCompact} from '@/forms/marketplace-forms';

describe('booking price estimate', () => {
    it('multiplies price by units and rounds to whole dong', () => {
        expect(estimateBookingSubtotal(1_500_000, 3)).toBe(4_500_000);
        expect(estimateBookingSubtotal(333_333, 1.5)).toBe(500_000);
    });

    it('never charges below the minimum units, and never below half a unit', () => {
        expect(estimateBookingSubtotal(1_000_000, 1, 2)).toBe(2_000_000);
        expect(estimateBookingSubtotal(1_000_000, 0)).toBe(1_000_000);
        expect(estimateBookingSubtotal(1_000_000, 0.2, 0)).toBe(500_000);
        expect(estimateBookingSubtotal(1_000_000, -5, 0)).toBe(500_000);
    });

    it('falls back to the minimum when units is not a number', () => {
        expect(estimateBookingSubtotal(1_000_000, Number.NaN, 3)).toBe(3_000_000);
    });

    it('shows "Liên hệ" instead of a fake price when the price is unknown', () => {
        expect(formatVndCompact(null)).toBe('Liên hệ');
        expect(formatVndCompact(Number.NaN)).toBe('Liên hệ');
        expect(formatVndCompact(1234567.4).replace(/\s/g, ' ')).toBe('1.234.567 ₫');
    });
});

test('escrowStatusLabel maps all marketplace escrow lifecycle states in Vietnamese', () => {
    assert.match(forms.escrowStatusLabel('UNFUNDED'), /VietQR/i);
    assert.match(forms.escrowStatusLabel('HELD'), /giữ Ký quỹ/i);
    assert.match(forms.escrowStatusLabel('DISPUTED'), /khóa Ký quỹ/i);
    assert.match(forms.escrowStatusLabel('RELEASED'), /giải ngân/i);
    assert.match(forms.escrowStatusLabel('REFUNDED'), /Hoàn Ký quỹ/i);
    assert.match(forms.escrowStatusLabel(null), /Chưa phát hành/i);
});

test('extractActionableError surfaces structured server field errors before generic fallback', () => {
    assert.equal(
        forms.extractActionableError(
            {message: 'Invalid', details: {amountVnd: 'Tối thiểu 100.000 ₫', bankName: 'Thiếu ngân hàng'}},
            'Fallback',
        ),
        'Tối thiểu 100.000 ₫ · Thiếu ngân hàng',
    );
    assert.equal(forms.extractActionableError(new Error('Chưa xác minh KYC'), 'Fallback'), 'Chưa xác minh KYC');
    assert.equal(forms.extractActionableError({}, 'Lỗi mặc định'), 'Lỗi mặc định');
});

test('marketplace form initializers honor dynamic defaultServiceRadiusKm without hardcoding 100', () => {
    const onboarding = forms.initialOnboardingForm(null, 250);
    assert.equal(onboarding.serviceRadiusKm, 250);

    const existing = forms.initialOnboardingForm({displayName: 'Sky', province: 'Đà Nẵng', serviceRadiusKm: 80}, 250);
    assert.equal(existing.serviceRadiusKm, 80);

    const listing = forms.initialListingForm('Hải Phòng', 180);
    assert.equal(listing.province, 'Hải Phòng');
    assert.equal(listing.serviceRadiusKm, 180);
    assert.equal(forms.estimateBookingSubtotal(1_500_000, 0.2, 2), 3_000_000);
});

test('marketplace status/unit label helpers and fleet/bid initializers cover all states and defaults', () => {
    expect(forms.listingTypeLabel('WET_LEASE')).toContain('phi công');
    expect(forms.listingTypeLabel(null)).toBe('Dịch vụ UAV');
    expect(forms.pricingUnitLabel('PER_HECTARE')).toBe('ha');
    expect(forms.pricingUnitLabel(null)).toBe('đơn vị');
    expect(forms.pricingModelLabel('PER_DAY')).toContain('ngày');
    expect(forms.pricingModelLabel(null)).toBe('Theo đơn vị');

    expect(forms.verificationStatusLabel('VERIFIED')).toContain('xác minh');
    expect(forms.verificationStatusLabel('PENDING_REVIEW')).toContain('chờ');
    expect(forms.verificationStatusLabel('REJECTED')).toContain('bổ sung');
    expect(forms.verificationStatusLabel('SUSPENDED')).toContain('Tạm ngưng');
    expect(forms.verificationStatusLabel(null)).toContain('nháp');

    expect(forms.bidStatusLabel('ACCEPTED')).toContain('giao việc');
    expect(forms.bidStatusLabel('REJECTED')).toContain('Không');
    expect(forms.bidStatusLabel('WITHDRAWN')).toContain('rút');
    expect(forms.bidStatusLabel('PENDING')).toContain('chờ');

    expect(forms.moderationStatusLabel('PUBLISHED')).toContain('hiển thị');
    expect(forms.moderationStatusLabel('PENDING_REVIEW')).toContain('Chờ');
    expect(forms.moderationStatusLabel('PAUSED')).toContain('tạm ẩn');
    expect(forms.moderationStatusLabel('REJECTED')).toContain('Từ chối');
    expect(forms.moderationStatusLabel(null)).toBe('Bản nháp');

    expect(forms.providerOrderStatusLabel('OPEN_RFQ')).toContain('RFQ');
    expect(forms.providerOrderStatusLabel('PENDING_PROVIDER')).toContain('phản hồi');
    expect(forms.providerOrderStatusLabel('ACCEPTED')).toContain('nhận đơn');
    expect(forms.providerOrderStatusLabel('DECLINED')).toContain('từ chối');
    expect(forms.providerOrderStatusLabel(null)).toContain('tiêu chuẩn');

    expect(forms.walletTxLabel('ESCROW_HOLD')).toContain('ký quỹ');
    expect(forms.walletTxLabel('ESCROW_RELEASE')).toContain('Giải phóng');
    expect(forms.walletTxLabel('PAYOUT_REQUEST')).toContain('rút tiền');
    expect(forms.walletTxLabel('PAYOUT_COMPLETED')).toContain('giải ngân');
    expect(forms.walletTxLabel('PAYOUT_REJECTED')).toContain('Hoàn số dư');
    expect(forms.walletTxLabel('ESCROW_REFUND')).toContain('Hoàn tiền');

    expect(forms.payoutStatusLabel('PAID')).toContain('giải ngân');
    expect(forms.payoutStatusLabel('REJECTED')).toContain('Từ chối');
    expect(forms.payoutStatusLabel('PENDING')).toContain('duyệt');

    expect(forms.initialUavForm()).toMatchObject({manufacturer: 'DJI Enterprise'});
    expect(forms.initialEquipmentForm()).toMatchObject({type: 'SENSOR', quantity: 1});
    expect(forms.initialBidForm()).toMatchObject({proposedPriceVnd: 2500000, estimatedDeliveryHours: 24});
});
