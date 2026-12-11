import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Building2, Save, Send, UserRound} from 'lucide-react-native';
import {
    Badge,
    Button,
    Card,
    LoadingState,
    Screen,
    SectionTitle,
    TextField,
} from '@/components/ui';
import {GlassSelectCards, type GlassOption} from '@/components/ui/GlassSelect';
import {ProviderKycDocumentsCard} from '@/components/marketplace/provider/ProviderKycDocumentsCard';
import {
    useMyProviderProfile,
    useProviderStudioMutations,
} from '@/hooks/useProviderStudio';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {
    extractActionableError,
    initialOnboardingForm,
    verificationStatusLabel,
} from '@/shared/forms/marketplace-forms';
import type {
    ProviderDocumentInput,
    ProviderOnboardingInput,
    ProviderType,
} from '@/shared/types/marketplace.types';
import {colors, spacing} from '@/styles/tokens';

export function ProviderOnboardingScreen() {
    const {t} = useI18n();
    const toast = useToast();
    const {defaultServiceRadiusKm} = useSiteInfo();
    const profileQuery = useMyProviderProfile();
    const mutations = useProviderStudioMutations();
    const profile = profileQuery.data;

    const [overrides, setOverrides] = useState<Partial<ProviderOnboardingInput>>({});
    const [pullRefreshing, setPullRefreshing] = useState(false);

    if (profileQuery.isPending) {
        return (
            <Screen>
                <LoadingState/>
            </Screen>
        );
    }

    const form: ProviderOnboardingInput = {
        ...initialOnboardingForm(profile, defaultServiceRadiusKm),
        ...overrides,
    };

    const set = <K extends keyof ProviderOnboardingInput>(
        key: K,
        value: ProviderOnboardingInput[K],
    ) => setOverrides(prev => ({...prev, [key]: value}));

    const providerTypeOptions: GlassOption<ProviderType>[] = [
        {
            value: 'COMPANY',
            label: t('mobile.provider.typeCompany'),
            icon: Building2,
        },
        {
            value: 'INDIVIDUAL',
            label: t('mobile.provider.typeIndividual'),
            icon: UserRound,
        },
    ];

    const submitProfile = (submitForReview: boolean) => {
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
                onSuccess: () =>
                    toast.show(
                        submitForReview
                            ? t('mobile.provider.submittedKycToast')
                            : t('mobile.provider.savedProfileToast'),
                        'success',
                    ),
                onError: err =>
                    toast.show(
                        extractActionableError(err, t('mobile.provider.saveError')),
                        'error',
                    ),
            },
        );
    };

    const handleAddDoc = (input: ProviderDocumentInput, onDone: () => void) => {
        mutations.addDocument.mutate(input, {
            onSuccess: () => {
                onDone();
                toast.show(t('mobile.provider.docAddedToast'), 'success');
            },
            onError: err =>
                toast.show(
                    extractActionableError(err, t('mobile.provider.saveError')),
                    'error',
                ),
        });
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
            <Card>
                <SectionTitle
                    title={t('mobile.provider.kycSectionTitle')}
                    action={
                        <Badge
                            label={verificationStatusLabel(profile?.verificationStatus)}
                            background={
                                profile?.verificationStatus === 'VERIFIED'
                                    ? colors.primaryLight
                                    : profile?.verificationStatus === 'REJECTED'
                                      ? colors.dangerLight
                                      : colors.slateLight
                            }
                            color={
                                profile?.verificationStatus === 'VERIFIED'
                                    ? colors.primary
                                    : profile?.verificationStatus === 'REJECTED'
                                      ? colors.danger
                                      : colors.textSecondary
                            }
                        />
                    }
                />

                <GlassSelectCards<ProviderType>
                    label={t('mobile.provider.entityTypeLabel')} required
                    columns={2}
                    value={form.providerType}
                    options={providerTypeOptions}
                    onChange={val => set('providerType', val)}
                />

                <TextField
                    label={t('mobile.provider.displayNameLabel')} required
                    value={form.displayName}
                    onChangeText={val => set('displayName', val)}
                    maxLength={140}
                />
                <TextField
                    label={t('mobile.provider.taxOrIdLabel')} optional
                    value={form.taxOrIdNumber ?? ''}
                    onChangeText={val => set('taxOrIdNumber', val)}
                    maxLength={60}
                />
                <TextField
                    label={t('mobile.provider.flightLicenseLabel')} optional
                    value={form.flightLicenseNumber ?? ''}
                    onChangeText={val => set('flightLicenseNumber', val)}
                    maxLength={80}
                />
                <View style={styles.row}>
                    <View style={styles.flex}>
                        <TextField
                            label={t('mobile.provider.provinceLabel')} required
                            value={form.province}
                            onChangeText={val => set('province', val)}
                        />
                    </View>
                    <View style={styles.flex}>
                        <TextField
                            label={t('mobile.provider.radiusKmLabel')} optional
                            keyboardType="number-pad"
                            value={String(form.serviceRadiusKm ?? defaultServiceRadiusKm)}
                            onChangeText={val => set('serviceRadiusKm', Number(val) || 50)}
                        />
                    </View>
                </View>
                <TextField
                    label={t('mobile.provider.phoneLabel')} optional
                    keyboardType="phone-pad"
                    value={form.contactPhone ?? ''}
                    onChangeText={val => set('contactPhone', val)}
                />
                <TextField
                    label={t('mobile.provider.bankNameLabel')} optional
                    value={form.bankName ?? ''}
                    onChangeText={val => set('bankName', val)}
                />
                <TextField
                    label={t('mobile.provider.bankAccountLabel')} optional
                    keyboardType="number-pad"
                    value={form.bankAccountNumber ?? ''}
                    onChangeText={val => set('bankAccountNumber', val)}
                />
                <TextField
                    label={t('mobile.provider.bankHolderLabel')} optional
                    autoCapitalize="characters"
                    value={form.bankAccountHolder ?? ''}
                    onChangeText={val => set('bankAccountHolder', val)}
                />
                <TextField
                    label={t('mobile.provider.bioLabel')} optional
                    multiline
                    value={form.bio ?? ''}
                    onChangeText={val => set('bio', val)}
                    maxLength={1000}
                />

                <View style={styles.actions}>
                    <Button
                        icon={Send}
                        loading={mutations.upsertProfile.isPending}
                        label={t('mobile.provider.submitKycBtn')}
                        onPress={() => submitProfile(true)}
                    />
                    <Button
                        tone="secondary"
                        icon={Save}
                        disabled={mutations.upsertProfile.isPending}
                        label={t('mobile.missions.saveDraft')}
                        onPress={() => submitProfile(false)}
                    />
                </View>
            </Card>

            <ProviderKycDocumentsCard
                documents={profile?.documents ?? []}
                isAdding={mutations.addDocument.isPending}
                onUploadAsset={asset => mutations.uploadDocumentAsset.mutateAsync(asset)}
                onDiscardUpload={mediaId => void mutations.discardDocumentUpload.mutateAsync(mediaId).catch(() => undefined)}
                onGetDocumentDownloadUrl={docId => mutations.getDocumentDownloadUrl.mutateAsync(docId)}
                onAddDocument={handleAddDoc}
                onDeleteDocument={docId => mutations.deleteDocument.mutate(docId)}
            />
        </Screen>
    );
}

const styles = StyleSheet.create({
    row: {flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm},
    flex: {flex: 1},
    actions: {gap: spacing.xs},
});
