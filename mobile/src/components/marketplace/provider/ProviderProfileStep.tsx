import React from 'react';
import {StyleSheet, View} from 'react-native';
import {ArrowRight, Building2, UserRound} from 'lucide-react-native';
import {Button, Card, SectionTitle, TextField} from '@/components/ui';
import {GlassSelectCards, type GlassOption} from '@/components/ui/GlassSelect';
import {useI18n} from '@/providers/I18nContext';
import type {ProviderOnboardingInput, ProviderType} from '@/shared/types/marketplace.types';
import {spacing} from '@/styles/tokens';

type SetField = <K extends keyof ProviderOnboardingInput>(key: K, value: ProviderOnboardingInput[K]) => void;

/** Step 1: partner identity and payout details; "Lưu & tiếp tục" saves a draft and moves to the documents step. */
export function ProviderProfileStep({form, set, defaultServiceRadiusKm, saving, onSaveAndContinue}: {
    form: ProviderOnboardingInput;
    set: SetField;
    defaultServiceRadiusKm: number;
    saving: boolean;
    onSaveAndContinue: () => void;
}) {
    const {t} = useI18n();
    const providerTypeOptions: GlassOption<ProviderType>[] = [
        {value: 'COMPANY', label: t('mobile.provider.typeCompany'), icon: Building2},
        {value: 'INDIVIDUAL', label: t('mobile.provider.typeIndividual'), icon: UserRound},
    ];

    return (
        <Card>
            <SectionTitle title={t('mobile.provider.kycStepProfile')}/>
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
                label={t('mobile.provider.taxOrIdLabel')} required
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
            <Button
                icon={ArrowRight}
                loading={saving}
                label={t('mobile.provider.saveAndContinueBtn')}
                onPress={onSaveAndContinue}
            />
        </Card>
    );
}

const styles = StyleSheet.create({
    row: {flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm},
    flex: {flex: 1},
});
