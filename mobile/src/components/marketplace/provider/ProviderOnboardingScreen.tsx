import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {ArrowLeft, ArrowRight} from 'lucide-react-native';
import {Button, LoadingState, Screen} from '@/components/ui';
import {MissionCheckoutStepper, type CheckoutStep} from '@/components/mission/MissionCheckoutStepper';
import {missingRequiredTypes} from '@/components/marketplace/provider/ProviderKycChecklist';
import {ProviderKycDocumentsCard} from '@/components/marketplace/provider/ProviderKycDocumentsCard';
import {ProviderKycReviewStep} from '@/components/marketplace/provider/ProviderKycReviewStep';
import {ProviderKycStatusBanner} from '@/components/marketplace/provider/ProviderKycStatusBanner';
import type {KycDocumentActions} from '@/components/marketplace/provider/ProviderKycTypeRow';
import {ProviderProfileStep} from '@/components/marketplace/provider/ProviderProfileStep';
import {
    useMyProviderProfile,
    useProviderStudioMutations,
} from '@/hooks/useProviderStudio';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {extractActionableError, initialOnboardingForm} from '@/shared/forms/marketplace-forms';
import type {ProviderOnboardingInput, ProviderProfile} from '@/shared/types/marketplace.types';
import {spacing} from '@/styles/tokens';

/** Opens where the partner left off: no profile -> step 1, documents missing -> step 2, otherwise review. */
function resumeStep(profile: ProviderProfile | null | undefined): CheckoutStep {
    if (!profile) return 1;
    return missingRequiredTypes(profile.providerType, profile.documents ?? []).length ? 2 : 3;
}

/** Partner KYC in 3 steps: profile (saved as draft) -> per-type documents -> review & submit for admin approval. */
export function ProviderOnboardingScreen() {
    const {t} = useI18n();
    const toast = useToast();
    const {defaultServiceRadiusKm} = useSiteInfo();
    const profileQuery = useMyProviderProfile();
    const mutations = useProviderStudioMutations();
    const profile = profileQuery.data;

    const [overrides, setOverrides] = useState<Partial<ProviderOnboardingInput>>({});
    const [chosenStep, setChosenStep] = useState<CheckoutStep | null>(null);
    const [pullRefreshing, setPullRefreshing] = useState(false);

    if (profileQuery.isPending) {
        return (
            <Screen>
                <LoadingState/>
            </Screen>
        );
    }

    const step = chosenStep ?? resumeStep(profile);
    const documents = profile?.documents ?? [];
    const form: ProviderOnboardingInput = {
        ...initialOnboardingForm(profile, defaultServiceRadiusKm),
        ...overrides,
    };

    const set = <K extends keyof ProviderOnboardingInput>(
        key: K,
        value: ProviderOnboardingInput[K],
    ) => setOverrides(prev => ({...prev, [key]: value}));

    // Documents hang off the provider record, so steps 2-3 need the step 1 draft saved first.
    const goTo = (next: CheckoutStep) => {
        if (next > 1 && !profile) {
            toast.show(t('mobile.provider.profileRequiredFirst'), 'error');
            return;
        }
        setChosenStep(next);
    };

    const saveProfile = (submitForReview: boolean, onSaved?: () => void) => {
        if (!form.displayName.trim()) {
            toast.show(t('mobile.provider.displayNameRequired'), 'error');
            return;
        }
        mutations.upsertProfile.mutate(
            {
                ...form,
                displayName: form.displayName.trim(),
                province: form.province.trim() || 'Hà Nội',
                submitForReview,
            },
            {
                onSuccess: () => {
                    toast.show(
                        submitForReview
                            ? t('mobile.provider.submittedKycToast')
                            : t('mobile.provider.savedProfileToast'),
                        'success',
                    );
                    onSaved?.();
                },
                onError: err =>
                    toast.show(
                        extractActionableError(err, t('mobile.provider.saveError')),
                        'error',
                    ),
            },
        );
    };

    const documentActions: KycDocumentActions = {
        onUploadAsset: asset => mutations.uploadDocumentAsset.mutateAsync(asset),
        onDiscardUpload: mediaId => void mutations.discardDocumentUpload.mutateAsync(mediaId).catch(() => undefined),
        onAddDocument: input => mutations.addDocument.mutateAsync(input),
        onGetDocumentDownloadUrl: docId => mutations.getDocumentDownloadUrl.mutateAsync(docId),
        onDeleteDocument: docId =>
            mutations.deleteDocument.mutate(docId, {
                onError: err => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
            }),
    };

    const handleRefresh = async () => {
        setPullRefreshing(true);
        try {
            await profileQuery.refetch();
        } finally {
            setPullRefreshing(false);
        }
    };

    return (
        <Screen
            onRefresh={() => void handleRefresh()}
            refreshing={pullRefreshing}>
            <ProviderKycStatusBanner status={profile?.verificationStatus} reviewNote={profile?.reviewNote}/>
            <MissionCheckoutStepper
                step={step}
                onSelectStep={goTo}
                labels={[
                    t('mobile.provider.kycStepProfile'),
                    t('mobile.provider.kycStepDocs'),
                    t('mobile.provider.kycStepReview'),
                ]}
            />

            {step === 1 ? (
                <ProviderProfileStep
                    form={form}
                    set={set}
                    defaultServiceRadiusKm={defaultServiceRadiusKm}
                    saving={mutations.upsertProfile.isPending}
                    onSaveAndContinue={() => saveProfile(false, () => setChosenStep(2))}
                />
            ) : null}

            {step === 2 ? (
                <>
                    <ProviderKycDocumentsCard
                        providerType={form.providerType}
                        documents={documents}
                        actions={documentActions}
                    />
                    <View style={styles.nav}>
                        <Button tone="secondary" icon={ArrowLeft} style={styles.flex}
                                label={t('mobile.provider.prevStepBtn')} onPress={() => goTo(1)}/>
                        <Button icon={ArrowRight} style={styles.flex}
                                label={t('mobile.provider.nextStepBtn')} onPress={() => goTo(3)}/>
                    </View>
                </>
            ) : null}

            {step === 3 ? (
                <ProviderKycReviewStep
                    form={form}
                    documents={documents}
                    status={profile?.verificationStatus}
                    submitting={mutations.upsertProfile.isPending}
                    onSubmit={() => saveProfile(true)}
                    onBack={() => goTo(2)}
                />
            ) : null}
        </Screen>
    );
}

const styles = StyleSheet.create({
    nav: {flexDirection: 'row', gap: spacing.sm},
    flex: {flex: 1},
});
