import {describe, expect, it} from 'vitest';
import {expiryState, localIsoDate, permitFilingDeadline} from '@/lib/credential-expiry';
import {canEditMissionPermit} from '@/forms/permit-form';
import {canUploadDocType, docTypeStatus, kycExpiryField, kycReadiness} from '@/forms/provider-kyc';
import type {ProviderDocument} from '@/types/marketplace.types';

const NOW = new Date(2027, 2, 10, 23, 30);

function inDays(days: number): string {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return localIsoDate(date);
}

function insurance(status: ProviderDocument['status'], expiresOn: string | null): ProviderDocument {
    return {id: 1, documentType: 'INSURANCE_POLICY', title: 'Bảo hiểm', status, expiresOn};
}

describe('expiryState', () => {
    it('keeps a paper valid through its last day and warns 30 days ahead', () => {
        expect(expiryState('2027-03-09', NOW)).toBe('EXPIRED');
        expect(expiryState('2027-03-10', NOW)).toBe('SOON');
        expect(expiryState('2027-04-09', NOW)).toBe('SOON');
        expect(expiryState('2027-04-10', NOW)).toBe('OK');
        expect(expiryState(null, NOW)).toBeNull();
    });
});

describe('permitFilingDeadline', () => {
    it('is seven days before the flight, across month ends', () => {
        expect(permitFilingDeadline('2027-03-17T06:00:00', NOW)).toEqual({date: '2027-03-10', late: false});
        expect(permitFilingDeadline('2027-03-16T06:00:00', NOW)).toEqual({date: '2027-03-09', late: true});
        expect(permitFilingDeadline('2027-04-03T06:00', NOW)?.date).toBe('2027-03-27');
        expect(permitFilingDeadline('', NOW)).toBeNull();
    });

    it('lets the fleet owner file for an order flown by one of its pilots', () => {
        const order = {status: 'READY', customerId: 1, operatorId: 2} as const;
        expect(canEditMissionPermit({...order, providerId: 9}, 3, false)).toBe(true);
        expect(canEditMissionPermit({...order, providerId: null}, 3, false)).toBe(false);
        expect(canEditMissionPermit({...order, providerId: 9}, undefined, false)).toBe(false);
    });
});

describe('partner papers with an expiry date', () => {
    it('reopens the upload when the approved paper is about to end, and asks again once it has', () => {
        expect(canUploadDocType([insurance('APPROVED', inDays(200))])).toBe(false);
        expect(canUploadDocType([insurance('APPROVED', null)])).toBe(false);
        expect(canUploadDocType([insurance('APPROVED', inDays(10))])).toBe(true);
        expect(canUploadDocType([])).toBe(true);

        const expired = insurance('APPROVED', inDays(-1));
        expect(docTypeStatus([expired])).toBe('EXPIRED');
        expect(kycReadiness('INDIVIDUAL', [expired]).missing).toContain('INSURANCE_POLICY');
        const renewed = [expired, insurance('PENDING', inDays(365))];
        expect(docTypeStatus(renewed)).toBe('PENDING');
        expect(kycReadiness('INDIVIDUAL', renewed).missing).not.toContain('INSURANCE_POLICY');
    });

    it('asks for a date only where the paper has one', () => {
        expect(kycExpiryField('INSURANCE_POLICY')).toBe('REQUIRED');
        expect(kycExpiryField('UAV_REGISTRATION')).toBe('OPTIONAL');
        expect(kycExpiryField('PLATFORM_FEE_AGREEMENT')).toBeNull();
    });
});
