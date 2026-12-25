import React from 'react';
import {describe, expect, test} from 'vitest';
import {screen} from '@testing-library/react';
import {
    ProviderKycChecklist,
    documentState,
    missingRequiredTypes,
    requiredDocumentTypes,
} from '@/components/marketplace/provider/ProviderKycChecklist';
import type {ProviderDocument} from '@/shared/types/marketplace.types';
import {renderWithProviders} from '../_setup/render';

const doc = (documentType: string, status: string, id = 1) =>
    ({id, documentType, status, title: documentType}) as unknown as ProviderDocument;

describe('ProviderKycChecklist', () => {
    test('required lists match the backend: 5 for individuals, 7 for companies', () => {
        expect(requiredDocumentTypes('INDIVIDUAL')).toHaveLength(5);
        expect(requiredDocumentTypes('COMPANY')).toEqual(expect.arrayContaining(['BUSINESS_LICENSE', 'TAX_SETTLEMENT_DOSSIER']));
        expect(requiredDocumentTypes('COMPANY')).toHaveLength(7);
    });

    test('approved wins over pending and rejected; only rejected counts as rejected', () => {
        expect(documentState('IDENTITY_CARD', [doc('IDENTITY_CARD', 'REJECTED'), doc('IDENTITY_CARD', 'APPROVED', 2)])).toBe('APPROVED');
        expect(documentState('IDENTITY_CARD', [doc('IDENTITY_CARD', 'REJECTED'), doc('IDENTITY_CARD', 'PENDING', 2)])).toBe('PENDING');
        expect(documentState('IDENTITY_CARD', [doc('IDENTITY_CARD', 'REJECTED')])).toBe('REJECTED');
        expect(documentState('IDENTITY_CARD', [])).toBe('MISSING');
    });

    test('an approved paper past its last day must be renewed', () => {
        const expired = {...doc('INSURANCE_POLICY', 'APPROVED'), expiresOn: '2020-01-01'};
        expect(documentState('INSURANCE_POLICY', [expired])).toBe('EXPIRED');
        expect(missingRequiredTypes('INDIVIDUAL', [expired])).toContain('INSURANCE_POLICY');
        expect(documentState('INSURANCE_POLICY', [expired, doc('INSURANCE_POLICY', 'PENDING', 2)])).toBe('PENDING');
    });

    test('missing = required types without a non-rejected document (drives the step-3 submit gate)', () => {
        const docs = [doc('IDENTITY_CARD', 'APPROVED'), doc('PILOT_CERTIFICATE', 'PENDING', 2), doc('UAV_REGISTRATION', 'REJECTED', 3)];
        expect(missingRequiredTypes('INDIVIDUAL', docs)).toEqual(['UAV_REGISTRATION', 'INSURANCE_POLICY', 'PLATFORM_FEE_AGREEMENT']);
        expect(missingRequiredTypes('COMPANY', docs)).toEqual(expect.arrayContaining(['BUSINESS_LICENSE', 'TAX_SETTLEMENT_DOSSIER']));
        expect(missingRequiredTypes('INDIVIDUAL', requiredDocumentTypes('INDIVIDUAL').map((type, i) => doc(type, 'PENDING', i)))).toEqual([]);
    });

    test('header counts approved and pending, not rejected', () => {
        renderWithProviders(
            <ProviderKycChecklist
                providerType="INDIVIDUAL"
                documents={[doc('IDENTITY_CARD', 'APPROVED'), doc('PILOT_CERTIFICATE', 'PENDING', 2), doc('UAV_REGISTRATION', 'REJECTED', 3)]}
            />,
        );
        expect(screen.getByText('Giấy tờ bắt buộc: 2/5')).toBeTruthy();
        expect(screen.getByText('Bị từ chối')).toBeTruthy();
        expect(screen.getAllByText('Chưa nộp')).toHaveLength(2);
    });
});
