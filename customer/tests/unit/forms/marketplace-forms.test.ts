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
