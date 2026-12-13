import {describe, expect, it, vi} from 'vitest';
import {
    docTypeStatus,
    kycReadiness,
    optionalDocTypes,
    requiredDocTypes,
    uploadKycDocument,
    validateKycFile,
} from '@/forms/provider-kyc';
import type {ProviderDocument} from '@/types/marketplace.types';

const d = (documentType: ProviderDocument['documentType'], status: ProviderDocument['status']) =>
    ({id: 1, documentType, title: documentType, status}) as ProviderDocument;

describe('provider-kyc rules', () => {
    it('requires 5 types for individuals and 7 for companies; the rest are optional', () => {
        expect(requiredDocTypes('INDIVIDUAL')).toEqual([
            'IDENTITY_CARD', 'PILOT_CERTIFICATE', 'UAV_REGISTRATION', 'INSURANCE_POLICY', 'PLATFORM_FEE_AGREEMENT',
        ]);
        expect(requiredDocTypes('COMPANY')).toHaveLength(7);
        expect(requiredDocTypes('COMPANY')).toEqual(expect.arrayContaining(['BUSINESS_LICENSE', 'TAX_SETTLEMENT_DOSSIER']));
        expect(optionalDocTypes('COMPANY')).toEqual(['FLIGHT_OPERATION_PERMIT']);
        expect(optionalDocTypes('INDIVIDUAL')).toHaveLength(3);
    });

    it('counts a required type only when it has a non-rejected document, and needs the tax ID to submit', () => {
        const all = requiredDocTypes('INDIVIDUAL').map(code => d(code, 'PENDING'));
        expect(kycReadiness('INDIVIDUAL', all, '001').canSubmit).toBe(true);
        expect(kycReadiness('INDIVIDUAL', all, '  ').canSubmit).toBe(false);
        const withRejected = [...all.slice(1), d('IDENTITY_CARD', 'REJECTED')];
        const r = kycReadiness('INDIVIDUAL', withRejected, '001');
        expect(r).toMatchObject({done: 4, total: 5, missing: ['IDENTITY_CARD'], canSubmit: false});
    });

    it('derives the per-type status', () => {
        expect(docTypeStatus([])).toBe('MISSING');
        expect(docTypeStatus([d('IDENTITY_CARD', 'REJECTED')])).toBe('REJECTED');
        expect(docTypeStatus([d('IDENTITY_CARD', 'REJECTED'), d('IDENTITY_CARD', 'PENDING')])).toBe('PENDING');
        expect(docTypeStatus([d('IDENTITY_CARD', 'PENDING'), d('IDENTITY_CARD', 'APPROVED')])).toBe('APPROVED');
    });

    it('validates file type per picker and the 25 MB limit', () => {
        const big = new File(['x'], 'a.pdf', {type: 'application/pdf'});
        Object.defineProperty(big, 'size', {value: 25_000_001});
        expect(validateKycFile(new File(['x'], 'a.jpg', {type: 'image/jpeg'}), 'IMAGE')).toBeNull();
        expect(validateKycFile(new File(['x'], 'a.pdf', {type: 'application/pdf'}), 'IMAGE')).toBe('TYPE');
        expect(validateKycFile(new File(['x'], 'a.heic', {type: 'image/heic'}), 'IMAGE')).toBe('TYPE');
        expect(validateKycFile(big, 'PDF')).toBe('SIZE');
    });

    it('uploads then creates the document without fileUrl, and frees the file when creation fails', async () => {
        const file = new File(['x'], 'a.pdf', {type: 'application/pdf'});
        const upload = vi.fn().mockResolvedValue({mediaId: 5});
        const attach = vi.fn().mockResolvedValue({});
        const phases: string[] = [];
        await uploadKycDocument({file, documentType: 'UAV_REGISTRATION', title: 'Đăng ký UAV', documentNumber: '  ', upload, attach, onPhase: p => phases.push(p)});
        expect(attach).toHaveBeenCalledWith({documentType: 'UAV_REGISTRATION', title: 'Đăng ký UAV', documentNumber: undefined, mediaAssetId: 5});
        expect(phases).toEqual(['UPLOADING', 'SAVING']);

        const discard = vi.fn();
        await expect(uploadKycDocument({
            file, documentType: 'UAV_REGISTRATION', title: 'x', upload, attach: vi.fn().mockRejectedValue(new Error('boom')), discard,
        })).rejects.toThrow('boom');
        await vi.waitFor(() => expect(discard).toHaveBeenCalledWith(5));
    });
});
