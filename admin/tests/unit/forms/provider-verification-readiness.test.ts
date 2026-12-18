import {describe, expect, it} from 'vitest';
import {
    evaluateProviderVerificationReadiness,
    providerDocumentKind,
} from '@/forms/provider-verification-checklist';
import type {AdminProviderDocument, ProviderVerificationStatus} from '@/types/marketplace.types';

const INDIVIDUAL = ['IDENTITY_CARD', 'PILOT_CERTIFICATE', 'UAV_REGISTRATION', 'INSURANCE_POLICY', 'PLATFORM_FEE_AGREEMENT'];
const COMPANY = [...INDIVIDUAL, 'BUSINESS_LICENSE', 'TAX_SETTLEMENT_DOSSIER'];
const BANK = {bankName: 'VCB', bankAccountNumber: '0071', bankAccountHolder: 'SKYFARM'};

const docs = (types: string[], status = 'APPROVED') =>
    types.map((documentType, id) => ({id, documentType, title: documentType, status})) as AdminProviderDocument[];

const provider = (over: Partial<Parameters<typeof evaluateProviderVerificationReadiness>[0]> = {}) => ({
    providerType: 'INDIVIDUAL' as const,
    verificationStatus: 'PENDING_REVIEW' as ProviderVerificationStatus,
    documents: docs(INDIVIDUAL),
    ...BANK,
    ...over,
});

describe('evaluateProviderVerificationReadiness (step 3 gate)', () => {
    it('enables verify when all required types are APPROVED, bank info is complete and status is PENDING_REVIEW or SUSPENDED', () => {
        const ready = evaluateProviderVerificationReadiness(provider());
        expect(ready).toMatchObject({requiredApproved: 5, requiredTotal: 5, bankInfoOk: true, statusEligible: true, blockers: [], canVerify: true});
        expect(evaluateProviderVerificationReadiness(provider({verificationStatus: 'SUSPENDED'})).canVerify).toBe(true);
        expect(evaluateProviderVerificationReadiness(provider({providerType: 'COMPANY', documents: docs(COMPANY)})))
            .toMatchObject({requiredApproved: 7, requiredTotal: 7, canVerify: true});
    });

    it('blocks on pending or rejected required documents and lists exactly which types', () => {
        const mixed = [...docs(INDIVIDUAL.slice(0, 3)), ...docs(['INSURANCE_POLICY'], 'PENDING'), ...docs(['PLATFORM_FEE_AGREEMENT'], 'REJECTED')];
        const r = evaluateProviderVerificationReadiness(provider({documents: mixed}));
        expect(r.canVerify).toBe(false);
        expect(r.blockers).toEqual(['DOCUMENTS']);
        expect(r.requiredApproved).toBe(3);
        expect(r.notApproved.map(i => i.requirement.code)).toEqual(['INSURANCE_POLICY', 'PLATFORM_FEE_AGREEMENT']);
        // A company also needs its two extra types; missing documents count as not approved.
        const company = evaluateProviderVerificationReadiness(provider({providerType: 'COMPANY', documents: null}));
        expect(company).toMatchObject({requiredApproved: 0, requiredTotal: 7});
    });

    it('blocks on blank bank fields and on DRAFT / VERIFIED status (while allowing REJECTED re-verification)', () => {
        expect(evaluateProviderVerificationReadiness(provider({bankAccountHolder: '  '})).blockers).toEqual(['BANK_INFO']);
        expect(evaluateProviderVerificationReadiness(provider({bankName: null})).bankInfoOk).toBe(false);
        for (const status of ['DRAFT', 'VERIFIED'] as const) {
            expect(evaluateProviderVerificationReadiness(provider({verificationStatus: status})).blockers).toEqual(['STATUS']);
        }
        expect(evaluateProviderVerificationReadiness(provider({verificationStatus: 'REJECTED'})).canVerify).toBe(true);
        expect(evaluateProviderVerificationReadiness(provider({documents: [], bankName: '', verificationStatus: 'DRAFT'})).blockers)
            .toEqual(['DOCUMENTS', 'BANK_INFO', 'STATUS']);
    });
});

describe('providerDocumentKind', () => {
    it('classifies by MIME type first, then by file name, and never treats SVG/HTML as previewable', () => {
        expect(providerDocumentKind('image/jpeg')).toBe('image');
        expect(providerDocumentKind('IMAGE/WEBP; charset=binary')).toBe('image');
        expect(providerDocumentKind('application/pdf', 'x.png')).toBe('pdf');
        expect(providerDocumentKind('image/svg+xml')).toBe('other');
        expect(providerDocumentKind('text/html', 'a.pdf')).toBe('other');
        expect(providerDocumentKind(null, 'https://cdn/a.JPG?sig=1')).toBe('image');
        expect(providerDocumentKind(undefined, 'scan.pdf#page=2')).toBe('pdf');
        expect(providerDocumentKind(null, 'notes.docx')).toBe('other');
        expect(providerDocumentKind()).toBe('other');
    });
});
