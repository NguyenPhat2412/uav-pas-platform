// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ProviderOnboardingDocumentsStep} from '@/components/marketplace/provider/ProviderOnboardingDocumentsStep';
import type {ProviderProfile} from '@/types/marketplace.types';

// Translation keys are returned as-is, so the test can assert which message is shown.
vi.mock('@/providers/I18nContext', () => ({useI18n: () => ({t: (key: string) => key, locale: 'vi'})}));

function setup(profile: ProviderProfile | null) {
    const onUploadFile = vi.fn().mockResolvedValue({mediaId: 42});
    const view = render(
        <ProviderOnboardingDocumentsStep
            profile={profile}
            providerType="INDIVIDUAL"
            docForm={{documentType: 'PILOT_CERTIFICATE', title: '', documentNumber: '', fileUrl: ''}}
            isSaving={false}
            isDeleting={false}
            onDocFormChange={vi.fn()}
            onUploadFile={onUploadFile}
            onGetDocumentDownloadUrl={vi.fn()}
            onAddDocument={vi.fn().mockResolvedValue(true)}
            onDeleteDocument={vi.fn()}
            onBack={vi.fn()}
            onNext={vi.fn()}
        />,
    );
    const fileInput = view.container.querySelector('input[type="file"]') as HTMLInputElement;
    const pick = () => fireEvent.change(fileInput, {target: {files: [new File([new Uint8Array(10)], 'cccd.jpg', {type: 'image/jpeg'})]}});
    return {onUploadFile, pick};
}

describe('ProviderOnboardingDocumentsStep: upload needs a saved provider profile', () => {
    afterEach(cleanup);

    it('disables upload and explains why when the profile has not been saved yet', () => {
        const {onUploadFile, pick} = setup(null);

        expect((screen.getByRole('button', {name: /Tải ảnh \/ PDF hồ sơ/}) as HTMLButtonElement).disabled).toBe(true);
        expect(screen.getByText('opsMarketplace.onboarding.documents.uploadNeedsProfileHint')).toBeTruthy();

        pick(); // even if the hidden input fires, nothing is sent to the server
        expect(onUploadFile).not.toHaveBeenCalled();
    });

    it('uploads once the profile exists', async () => {
        const {onUploadFile, pick} = setup({id: 1, documents: []} as unknown as ProviderProfile);

        expect((screen.getByRole('button', {name: /Tải ảnh \/ PDF hồ sơ/}) as HTMLButtonElement).disabled).toBe(false);
        pick();

        await waitFor(() => expect(onUploadFile).toHaveBeenCalledTimes(1));
    });
});
