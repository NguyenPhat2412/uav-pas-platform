import {describe, expect, it} from 'vitest';
import {
    ALL_PROVIDER_DOCUMENT_REQUIREMENTS,
    VERIFICATION_WORKFLOW_STAGES,
    computeProviderDocumentChecklist,
    getRequirementLevel,
} from '@/forms/provider-verification-checklist';
import type {AdminProviderDocument} from '@/types/marketplace.types';

describe('forms/provider-verification-checklist', () => {
    it('differentiates INDIVIDUAL vs COMPANY mandatory document requirements (BUSINESS_LICENSE & TAX_SETTLEMENT_DOSSIER)', () => {
        const biz = ALL_PROVIDER_DOCUMENT_REQUIREMENTS.find(r => r.code === 'BUSINESS_LICENSE')!;
        const tax = ALL_PROVIDER_DOCUMENT_REQUIREMENTS.find(r => r.code === 'TAX_SETTLEMENT_DOSSIER')!;

        expect(getRequirementLevel(biz, 'INDIVIDUAL')).toBe('NOT_APPLICABLE');
        expect(getRequirementLevel(biz, 'COMPANY')).toBe('REQUIRED');
        expect(getRequirementLevel(tax, 'INDIVIDUAL')).toBe('CONDITIONAL');
        expect(getRequirementLevel(tax, 'COMPANY')).toBe('REQUIRED');
        expect(VERIFICATION_WORKFLOW_STAGES.map(s => s.status)).toEqual([
            'DRAFT',
            'PENDING_REVIEW',
            'VERIFIED',
            'REJECTED',
            'SUSPENDED',
        ]);
    });

    it('computes required uploaded/missing counts, status tallies, and separates unknown document types', () => {
        const docs = [
            {id: 1, documentType: 'IDENTITY_CARD', status: 'APPROVED'},
            {id: 2, documentType: 'PILOT_CERTIFICATE', status: 'VERIFIED'},
            {id: 3, documentType: 'UAV_REGISTRATION', status: 'REJECTED'},
            {id: 4, documentType: 'INSURANCE_POLICY', status: 'PENDING'},
            {id: 5, documentType: 'CUSTOM_CERT', status: 'PENDING'},
        ] as unknown as AdminProviderDocument[];

        const indiv = computeProviderDocumentChecklist('INDIVIDUAL', docs);
        // Individual has 5 REQUIRED items; REJECTED docs don't count as uploaded (matches backend),
        // so 3 uploaded and 2 missing (UAV_REGISTRATION rejected, PLATFORM_FEE_AGREEMENT absent).
        expect(indiv.requiredTotal).toBe(5);
        expect(indiv.requiredUploaded).toBe(3);
        expect(indiv.requiredMissing.map(i => i.requirement.code)).toEqual(['UAV_REGISTRATION', 'PLATFORM_FEE_AGREEMENT']);
        expect(indiv.approvedCount).toBe(2);
        expect(indiv.rejectedCount).toBe(1);
        expect(indiv.pendingCount).toBe(2);
        expect(indiv.otherDocuments).toHaveLength(1);
        expect(indiv.items.find(i => i.requirement.code === 'UAV_REGISTRATION')?.hasRejected).toBe(true);

        const company = computeProviderDocumentChecklist('COMPANY', docs);
        // Company has 7 REQUIRED items; 3 uploaded, 4 missing (UAV_REGISTRATION is REJECTED)
        expect(company.requiredTotal).toBe(7);
        expect(company.requiredMissing.map(i => i.requirement.code)).toEqual([
            'BUSINESS_LICENSE',
            'UAV_REGISTRATION',
            'PLATFORM_FEE_AGREEMENT',
            'TAX_SETTLEMENT_DOSSIER',
        ]);
    });
});
