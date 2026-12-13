import React from 'react';
import {StyleSheet, View} from 'react-native';
import {CheckCircle2, ShieldCheck} from 'lucide-react-native';
import {AppText, Badge, Card} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {verificationStatusLabel} from '@/shared/forms/marketplace-forms';
import type {ProviderVerificationStatus} from '@/shared/types/marketplace.types';
import {colors, radius, spacing} from '@/styles/tokens';

/** Dossier status (draft / pending / verified / needs changes) plus the admin's profile review note. */
export function ProviderKycStatusBanner({status, reviewNote}: {
    status: ProviderVerificationStatus | undefined;
    reviewNote?: string | null;
}) {
    const {t} = useI18n();
    const message: Record<ProviderVerificationStatus, string> = {
        DRAFT: t('mobile.provider.kycBannerDraft'),
        PENDING_REVIEW: t('mobile.provider.kycBannerPending'),
        VERIFIED: t('mobile.provider.kycBannerVerified'),
        REJECTED: t('mobile.provider.kycBannerRejected'),
        SUSPENDED: t('mobile.provider.kycBannerSuspended'),
    };
    const tone =
        status === 'VERIFIED'
            ? {bg: colors.primaryLight, fg: colors.primary}
            : status === 'REJECTED' || status === 'SUSPENDED'
              ? {bg: colors.dangerLight, fg: colors.danger}
              : {bg: colors.slateLight, fg: colors.textSecondary};

    return (
        <Card>
            <View style={styles.row}>
                <Badge
                    icon={status === 'VERIFIED' ? CheckCircle2 : ShieldCheck}
                    label={verificationStatusLabel(status)}
                    background={tone.bg}
                    color={tone.fg}
                />
            </View>
            <AppText variant="small">{message[status ?? 'DRAFT']}</AppText>
            {reviewNote ? (
                <View style={styles.noteBox}>
                    <AppText variant="caption" style={styles.danger}>
                        {t('mobile.provider.reviewNoteLabel', {note: reviewNote})}
                    </AppText>
                </View>
            ) : null}
        </Card>
    );
}

const styles = StyleSheet.create({
    row: {flexDirection: 'row'},
    danger: {color: colors.danger, fontWeight: '600'},
    noteBox: {
        padding: spacing.sm,
        borderRadius: radius.control,
        backgroundColor: colors.dangerLight,
    },
});
