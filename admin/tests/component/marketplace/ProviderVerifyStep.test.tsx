// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ProviderVerifyStep} from '@/components/marketplace/ProviderVerifyStep';
import {evaluateProviderVerificationReadiness} from '@/forms/provider-verification-checklist';
import type {AdminProviderDocument, ProviderVerificationStatus} from '@/types/marketplace.types';

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.values(params).join(',')}` : key,
    }),
}));

const P = 'adminCommerce.marketplace.providers.';
const REQUIRED = ['IDENTITY_CARD', 'PILOT_CERTIFICATE', 'UAV_REGISTRATION', 'INSURANCE_POLICY', 'PLATFORM_FEE_AGREEMENT'];

function renderStep(status: ProviderVerificationStatus, {pending = [] as string[], bank = true, error = undefined as string | undefined} = {}) {
    const documents = REQUIRED.map((documentType, id) => ({
        id, documentType, title: documentType, status: pending.includes(documentType) ? 'PENDING' : 'APPROVED',
    })) as AdminProviderDocument[];
    const readiness = evaluateProviderVerificationReadiness({
        providerType: 'INDIVIDUAL', verificationStatus: status, documents,
        bankName: bank ? 'VCB' : null, bankAccountNumber: '1', bankAccountHolder: 'A',
    });
    const onModerate = vi.fn();
    render(
        <ProviderVerifyStep
            status={status} readiness={readiness} noteValue="" feeValue="" canModerate isPending={false} error={error}
            onNoteChange={vi.fn()} onFeeChange={vi.fn()} onModerate={onModerate}
        />,
    );
    return onModerate;
}

const verifyButton = () => screen.queryByRole('button', {name: new RegExp(`${P}(approveBtn|unsuspendBtn)`)}) as HTMLButtonElement | null;

describe('ProviderVerifyStep', () => {
    afterEach(cleanup);

    it('enables "Xác minh đối tác" only when every required document is approved and bank info exists', () => {
        const onModerate = renderStep('PENDING_REVIEW');
        expect(screen.getByText('5/5')).toBeTruthy();
        expect(screen.getByText(`${P}review.readyHint`)).toBeTruthy();
        expect(verifyButton()!.disabled).toBe(false);
        fireEvent.click(verifyButton()!);
        expect(onModerate).toHaveBeenCalledWith('VERIFIED');
    });

    it('disables verify and lists what is missing; "Yêu cầu bổ sung" stays available', () => {
        const onModerate = renderStep('PENDING_REVIEW', {pending: ['INSURANCE_POLICY'], bank: false, error: 'Vui lòng duyệt từng hồ sơ'});
        expect(verifyButton()!.disabled).toBe(true);
        expect(screen.getByText('4/5')).toBeTruthy();
        expect(screen.getByText(`${P}review.blockerDocs:INSURANCE_POLICY`)).toBeTruthy();
        expect(screen.getByText(`${P}review.blockerBank`)).toBeTruthy();
        expect(screen.getByRole('alert').textContent).toBe('Vui lòng duyệt từng hồ sơ');
        fireEvent.click(screen.getByRole('button', {name: new RegExp(`${P}requestRevisionBtn`)}));
        expect(onModerate).toHaveBeenCalledWith('REJECTED');
    });

    it('keeps the status action table: SUSPENDED offers unsuspend, VERIFIED offers no verify, REJECTED allows verify once docs are approved', () => {
        renderStep('SUSPENDED');
        expect(verifyButton()!.textContent).toContain('unsuspendBtn');
        cleanup();
        renderStep('VERIFIED');
        expect(verifyButton()).toBeNull();
        expect(screen.queryByText(`${P}review.blockedTitle`)).toBeNull();
        expect(screen.getByRole('button', {name: new RegExp(`${P}suspendBtn`)})).toBeTruthy();
        cleanup();
        renderStep('REJECTED');
        expect(verifyButton()!.disabled).toBe(false);
        cleanup();
        renderStep('DRAFT');
        expect(screen.getByText(`${P}awaitingResubmit`)).toBeTruthy();
        expect(screen.getByText(new RegExp(`${P}review.blockerStatus`))).toBeTruthy();
    });
});
