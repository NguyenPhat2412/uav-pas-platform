import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {ArrowLeft, ArrowRight, Building2, ChevronDown, ChevronUp, UserRound} from 'lucide-react-native';
import {AppText, Button, Card, SectionTitle, TextField} from '@/components/ui';
import {GlassSelectCards, type GlassOption} from '@/components/ui/GlassSelect';
import {ProvinceSelectField} from '@/components/ui/ProvinceSelectField';
import {useI18n} from '@/providers/I18nContext';
import type {
    ProviderOnboardingInput,
    ProviderType,
    ProviderVerificationStatus,
} from '@/shared/types/marketplace.types';
import {colors, radius, spacing} from '@/styles/tokens';

type SetField = <K extends keyof ProviderOnboardingInput>(key: K, value: ProviderOnboardingInput[K]) => void;

/** Step 1: partner identity and payout details, grouped cleanly with collapsible optional extras. */
export function ProviderProfileStep({
    form,
    set,
    defaultServiceRadiusKm,
    verificationStatus,
    saving,
    onSaveAndContinue,
    onBack,
}: {
    form: ProviderOnboardingInput;
    set: SetField;
    defaultServiceRadiusKm: number;
    verificationStatus?: ProviderVerificationStatus;
    saving: boolean;
    onSaveAndContinue: () => void;
    onBack?: () => void;
}) {
    const {t} = useI18n();
    const [showExtra, setShowExtra] = useState(() =>
        Boolean((form.flightLicenseNumber ?? '').trim() || (form.bio ?? '').trim()),
    );
    const [radiusDraft, setRadiusDraft] = useState<string | null>(null);
    const suspended = verificationStatus === 'SUSPENDED';
    const ExtraChevron = showExtra ? ChevronUp : ChevronDown;
    const providerTypeOptions: GlassOption<ProviderType>[] = [
        {value: 'COMPANY', label: t('mobile.provider.typeCompany'), icon: Building2},
        {value: 'INDIVIDUAL', label: t('mobile.provider.typeIndividual'), icon: UserRound},
    ];

    return (
        <>
            <Card>
                <SectionTitle title={t('mobile.provider.kycStepProfile')}/>
                {verificationStatus === 'VERIFIED' ? (
                    <View style={styles.warnBox}>
                        <AppText variant="caption" style={styles.warnText}>
                            {t('mobile.sync.verifiedEditWarning')}
                        </AppText>
                    </View>
                ) : null}
                <GlassSelectCards<ProviderType>
                    label={t('mobile.provider.entityTypeLabel')} required
                    columns={2}
                    value={form.providerType}
                    options={providerTypeOptions}
                    onChange={val => set('providerType', val)}
                />
                <TextField
                    label={t('mobile.provider.displayNameLabel')} required
                    editable={!suspended}
                    value={form.displayName}
                    onChangeText={val => set('displayName', val)}
                    maxLength={140}
                />
                <TextField
                    label={t('mobile.provider.taxOrIdLabel')} required
                    editable={!suspended}
                    value={form.taxOrIdNumber ?? ''}
                    onChangeText={val => set('taxOrIdNumber', val)}
                    maxLength={60}
                />
                <View style={styles.row}>
                    <View style={styles.flex}>
                        <ProvinceSelectField
                            label={t('mobile.provider.provinceLabel')}
                            required
                            disabled={suspended}
                            value={form.province}
                            onChange={val => set('province', val)}
                        />
                    </View>
                    <View style={styles.flex}>
                        <TextField
                            label={t('mobile.provider.radiusKmLabel')} optional
                            editable={!suspended}
                            keyboardType="number-pad"
                            value={radiusDraft ?? String(form.serviceRadiusKm ?? defaultServiceRadiusKm)}
                            onChangeText={val => {
                                const digits = val.replace(/\D/g, '');
                                setRadiusDraft(digits);
                                if (digits) set('serviceRadiusKm', Math.min(2000, Math.max(5, Number(digits))));
                            }}
                            onBlur={() => {
                                if (radiusDraft !== null) {
                                    const parsed = Number(radiusDraft);
                                    const clamped = Number.isFinite(parsed) && parsed >= 5
                                        ? Math.min(2000, parsed)
                                        : defaultServiceRadiusKm;
                                    set('serviceRadiusKm', clamped);
                                    setRadiusDraft(null);
                                }
                            }}
                        />
                    </View>
                </View>
                <TextField
                    label={t('mobile.provider.phoneLabel')} optional
                    keyboardType="phone-pad"
                    value={form.contactPhone ?? ''}
                    onChangeText={val => set('contactPhone', val)}
                />
            </Card>

            <Card>
                <SectionTitle title={t('mobile.provider.bankSectionTitle')}/>
                <View style={styles.row}>
                    <View style={styles.flex}>
                        <TextField
                            label={t('mobile.provider.bankNameLabel')} required
                            value={form.bankName ?? ''}
                            onChangeText={val => set('bankName', val)}
                        />
                    </View>
                    <View style={styles.flex}>
                        <TextField
                            label={t('mobile.provider.bankAccountLabel')} required
                            keyboardType="number-pad"
                            value={form.bankAccountNumber ?? ''}
                            onChangeText={val => set('bankAccountNumber', val)}
                        />
                    </View>
                </View>
                <TextField
                    label={t('mobile.provider.bankHolderLabel')} required
                    autoCapitalize="characters"
                    value={form.bankAccountHolder ?? ''}
                    onChangeText={val => set('bankAccountHolder', val)}
                />

                <Pressable
                    accessibilityRole="button"
                    accessibilityState={{expanded: showExtra}}
                    accessibilityLabel={t('mobile.provider.extraInfoToggle')}
                    onPress={() => setShowExtra(open => !open)}
                    style={styles.toggle}>
                    <AppText variant="small" style={styles.toggleText}>
                        {t('mobile.provider.extraInfoToggle')}
                    </AppText>
                    <ExtraChevron size={18} color={colors.muted}/>
                </Pressable>
                {showExtra ? (
                    <>
                        <TextField
                            label={t('mobile.provider.flightLicenseLabel')} optional
                            value={form.flightLicenseNumber ?? ''}
                            onChangeText={val => set('flightLicenseNumber', val)}
                            maxLength={80}
                        />
                        <TextField
                            label={t('mobile.provider.bioLabel')} optional
                            multiline
                            value={form.bio ?? ''}
                            onChangeText={val => set('bio', val)}
                            maxLength={1000}
                        />
                    </>
                ) : null}
            </Card>

            <View style={styles.nav}>
                {onBack ? (
                    <Pressable
                        onPress={onBack}
                        accessibilityRole="button"
                        accessibilityLabel={t('mobile.provider.prevStepBtn')}
                        style={({pressed}) => [styles.iconBack, pressed && styles.pressed]}>
                        <ArrowLeft size={20} color={colors.text} strokeWidth={1.5}/>
                    </Pressable>
                ) : null}
                <Button
                    icon={ArrowRight}
                    loading={saving}
                    disabled={suspended}
                    style={styles.flex}
                    label={t('mobile.provider.saveAndContinueBtn')}
                    onPress={onSaveAndContinue}
                />
            </View>
        </>
    );
}

const styles = StyleSheet.create({
    row: {flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm},
    flex: {flex: 1},
    toggle: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: spacing.sm,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    toggleText: {flex: 1, color: colors.text, fontWeight: '600'},
    nav: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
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
    warnBox: {
        padding: spacing.sm,
        borderRadius: radius.control,
        backgroundColor: colors.warningLight,
    },
    warnText: {color: colors.text, fontWeight: '600'},
    pressed: {opacity: 0.72},
});
