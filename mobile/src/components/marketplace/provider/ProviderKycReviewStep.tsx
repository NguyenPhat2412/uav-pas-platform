import React from 'react';
import {StyleSheet, View} from 'react-native';
import {ArrowLeft, Clock3, Send} from 'lucide-react-native';
import {AppText, Button, Card, SectionTitle} from '@/components/ui';
import {
    ProviderKycChecklist,
    documentTypeLabel,
    missingRequiredTypes,
} from '@/components/marketplace/provider/ProviderKycChecklist';
import {useI18n} from '@/providers/I18nContext';
import type {
    ProviderDocument,
    ProviderOnboardingInput,
    ProviderVerificationStatus,
} from '@/shared/types/marketplace.types';
import {colors, radius, spacing} from '@/styles/tokens';

/** Mirrors the backend submit gate: MST/CCCD filled (TAX_OR_ID_REQUIRED) and every required type has a non-rejected document. */
export function kycSubmitBlockers(form: ProviderOnboardingInput, documents: ProviderDocument[]) {
    return {
        taxOrIdMissing: !(form.taxOrIdNumber ?? '').trim(),
        missingTypes: missingRequiredTypes(form.providerType, documents),
    };
}

/** Step 3: profile summary, required-document checklist, what is still missing, and the submit button. */
export function ProviderKycReviewStep({form, documents, status, submitting, onSubmit, onBack}: {
    form: ProviderOnboardingInput;
    documents: ProviderDocument[];
    status: ProviderVerificationStatus | undefined;
    submitting: boolean;
    onSubmit: () => void;
    onBack: () => void;
}) {
    const {t} = useI18n();
    const {taxOrIdMissing, missingTypes} = kycSubmitBlockers(form, documents);
    const canSubmit = !taxOrIdMissing && missingTypes.length === 0;
    const notSet = t('mobile.provider.notProvided');
    const summary: [string, string][] = [
        [t('mobile.provider.entityTypeLabel'), form.providerType === 'COMPANY' ? t('mobile.provider.typeCompany') : t('mobile.provider.typeIndividual')],
        [t('mobile.provider.displayNameLabel'), form.displayName.trim() || notSet],
        [t('mobile.provider.taxOrIdLabel'), (form.taxOrIdNumber ?? '').trim() || notSet],
        [t('mobile.provider.provinceLabel'), form.province.trim() || notSet],
        [t('mobile.provider.phoneLabel'), (form.contactPhone ?? '').trim() || notSet],
        [t('mobile.provider.bankNameLabel'), [form.bankName, form.bankAccountNumber].filter(Boolean).join(' · ') || notSet],
    ];

    return (
        <>
            <Card>
                <SectionTitle title={t('mobile.provider.kycStepProfile')}/>
                {summary.map(([label, value]) => (
                    <View key={label} style={styles.summaryRow}>
                        <AppText variant="caption" style={styles.flex}>{label}</AppText>
                        <AppText variant="small" style={styles.value} numberOfLines={2}>{value}</AppText>
                    </View>
                ))}
            </Card>

            <ProviderKycChecklist providerType={form.providerType} documents={documents}/>

            <Card>
                {taxOrIdMissing || missingTypes.length ? (
                    <View style={styles.missingBox}>
                        <AppText variant="small" style={styles.danger}>{t('mobile.provider.missingTitle')}</AppText>
                        {taxOrIdMissing ? (
                            <AppText variant="caption" style={styles.danger}>• {t('mobile.provider.taxIdMissing')}</AppText>
                        ) : null}
                        {missingTypes.map(type => (
                            <AppText key={type} variant="caption" style={styles.danger}>• {documentTypeLabel(type)}</AppText>
                        ))}
                    </View>
                ) : null}

                {status === 'PENDING_REVIEW' ? (
                    <View style={styles.pendingBox} accessibilityRole="alert">
                        <Clock3 size={18} color={colors.warning}/>
                        <AppText variant="small" style={styles.flex}>{t('mobile.provider.pendingReviewNotice')}</AppText>
                    </View>
                ) : (
                    <Button
                        icon={Send}
                        loading={submitting}
                        disabled={!canSubmit}
                        label={t('mobile.provider.submitDossierBtn')}
                        onPress={onSubmit}
                    />
                )}
                <Button tone="secondary" icon={ArrowLeft} label={t('mobile.provider.prevStepBtn')} onPress={onBack}/>
            </Card>
        </>
    );
}

const styles = StyleSheet.create({
    flex: {flex: 1},
    summaryRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.xs,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    value: {flex: 1.4, textAlign: 'right', color: colors.text, fontWeight: '600'},
    danger: {color: colors.danger, fontWeight: '600'},
    missingBox: {
        gap: spacing.xs6,
        padding: spacing.sm,
        borderRadius: radius.control,
        backgroundColor: colors.dangerLight,
    },
    pendingBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        padding: spacing.sm,
        borderRadius: radius.control,
        backgroundColor: colors.warningLight,
    },
});
