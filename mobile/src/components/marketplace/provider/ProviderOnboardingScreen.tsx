import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useLocalSearchParams} from 'expo-router';
import {ArrowLeft, ArrowRight} from 'lucide-react-native';
import {Button, ErrorState, LoadingState, Screen, useConfirmDestructive} from '@/components/ui';
import {MissionCheckoutStepper, type CheckoutStep} from '@/components/mission/MissionCheckoutStepper';
import {missingRequiredTypes} from '@/components/marketplace/provider/ProviderKycChecklist';
import {ProviderKycDocumentsCard} from '@/components/marketplace/provider/ProviderKycDocumentsCard';
import {ProviderKycReviewStep} from '@/components/marketplace/provider/ProviderKycReviewStep';
import {ProviderKycStatusBanner} from '@/components/marketplace/provider/ProviderKycStatusBanner';
import type {KycDocumentActions} from '@/components/marketplace/provider/ProviderKycTypeRow';
import {ProviderOnboardingWelcome} from '@/components/marketplace/provider/ProviderOnboardingWelcome';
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
import {colors, radius, spacing} from '@/styles/tokens';

/** Opens where the partner left off: no profile -> step 1, documents missing -> step 2, otherwise review. */
function resumeStep(profile: ProviderProfile | null | undefined): CheckoutStep {
    if (!profile) return 1;
    return missingRequiredTypes(profile.providerType, profile.documents ?? []).length ? 2 : 3;
}

/** Partner KYC in 3 steps: profile (saved as draft) -> per-type documents -> review & submit for admin approval. */
export function ProviderOnboardingScreen() {
    const {t} = useI18n();
    const toast = useToast();
    const params = useLocalSearchParams<{start?: string}>();
    const {defaultServiceRadiusKm} = useSiteInfo();
    const profileQuery = useMyProviderProfile();
    const mutations = useProviderStudioMutations();
    const profile = profileQuery.data;

    const [overrides, setOverrides] = useState<Partial<ProviderOnboardingInput>>({});
    const [started, setStarted] = useState(false);
    const [dismissedStartParam, setDismissedStartParam] = useState(false);
    const [chosenStep, setChosenStep] = useState<CheckoutStep | null>(null);
    const [pullRefreshing, setPullRefreshing] = useState(false);
    const confirmDestructive = useConfirmDestructive();

    if (profileQuery.isPending && !profile) {
        return (
            <Screen>
                <LoadingState/>
            </Screen>
        );
    }

    if (profileQuery.isError && !profile) {
        return (
            <Screen>
                <ErrorState
                    message={extractActionableError(profileQuery.error, t('mobile.provider.saveError'))}
                    retryLabel={t('common.retry')}
                    onRetry={() => void profileQuery.refetch()}
                />
            </Screen>
        );
    }

    const showWelcome = !profile && !started && (params.start !== '1' || dismissedStartParam);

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
        if (profile?.verificationStatus === 'SUSPENDED') {
            toast.show(t('mobile.sync.suspendedProfileNotice'), 'error');
            return;
        }
        if (!form.displayName.trim()) {
            toast.show(t('mobile.provider.displayNameRequired'), 'error');
            return;
        }
        if (
            !form.bankName?.trim() ||
            !form.bankAccountNumber?.trim() ||
            !form.bankAccountHolder?.trim()
        ) {
            toast.show(t('mobile.sync.bankRequiredNotice'), 'error');
            return;
        }
        const runMutate = () => {
            const wasVerified = profile?.verificationStatus === 'VERIFIED';
            mutations.upsertProfile.mutate(
                {
                    ...form,
                    displayName: form.displayName.trim(),
                    province: form.province.trim() || 'Hà Nội',
                    submitForReview,
                },
                {
                    onSuccess: saved => {
                        setOverrides({});
                        const demoted = wasVerified && saved?.verificationStatus === 'PENDING_REVIEW';
                        toast.show(
                            demoted
                                ? t('mobile.sync.reverificationTriggeredToast')
                                : submitForReview
                                    ? t('mobile.provider.submittedKycToast')
                                    : t('mobile.provider.savedProfileToast'),
                            demoted ? 'info' : 'success',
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
        const norm = (v?: string | null) => (v ?? '').trim();
        const sensitiveChanged =
            profile?.verificationStatus === 'VERIFIED' &&
            (form.providerType !== profile.providerType ||
                norm(form.taxOrIdNumber) !== norm(profile.taxOrIdNumber) ||
                norm(form.bankName) !== norm(profile.bankName) ||
                norm(form.bankAccountNumber) !== norm(profile.bankAccountNumber) ||
                norm(form.bankAccountHolder) !== norm(profile.bankAccountHolder));
        if (sensitiveChanged) {
            confirmDestructive(
                t('mobile.sync.verifiedEditConfirmTitle'),
                t('mobile.sync.verifiedEditConfirmBody'),
                runMutate,
            );
            return;
        }
        runMutate();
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

    if (showWelcome) {
        return (
            <Screen
                onRefresh={() => void handleRefresh()}
                refreshing={pullRefreshing}>
                <ProviderOnboardingWelcome onStart={() => setStarted(true)}/>
            </Screen>
        );
    }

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
                    verificationStatus={profile?.verificationStatus}
                    saving={mutations.upsertProfile.isPending}
                    onSaveAndContinue={() => saveProfile(false, () => setChosenStep(2))}
                    onBack={!profile ? () => { setStarted(false); setDismissedStartParam(true); } : undefined}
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
                        <Pressable
                            onPress={() => goTo(1)}
                            accessibilityRole="button"
                            accessibilityLabel={t('mobile.provider.prevStepBtn')}
                            style={({pressed}) => [styles.iconBack, pressed && styles.pressed]}>
                            <ArrowLeft size={20} color={colors.text} strokeWidth={1.5}/>
                        </Pressable>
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
    nav: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    flex: {flex: 1},
    iconBack: {
        width: 44,
        height: 44,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: colors.inputBorder,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pressed: {opacity: 0.72},
});
