import React from 'react';
import {StyleSheet, View} from 'react-native';
import {CheckCircle2, ShieldCheck} from 'lucide-react-native';
import {AppText, Badge} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {verificationStatusLabel} from '@/shared/forms/marketplace-forms';
import type {ProviderVerificationStatus} from '@/shared/types/marketplace.types';
import {colors, radius, spacing} from '@/styles/tokens';

/** Compact status indicator shown only when a dossier is already submitted/reviewed or carries an admin note. */
export function ProviderKycStatusBanner({status, reviewNote}: {
    status: ProviderVerificationStatus | undefined;
    reviewNote?: string | null;
}) {
    const {t} = useI18n();
    if ((!status || status === 'DRAFT') && !reviewNote) return null;

    const tone =
        status === 'VERIFIED'
            ? {bg: colors.primaryLight, fg: colors.primary}
            : status === 'REJECTED' || status === 'SUSPENDED'
              ? {bg: colors.dangerLight, fg: colors.danger}
              : {bg: colors.slateLight, fg: colors.textSecondary};

    return (
        <View style={styles.wrap}>
            {status && status !== 'DRAFT' ? (
                <Badge
                    icon={status === 'VERIFIED' ? CheckCircle2 : ShieldCheck}
                    label={verificationStatusLabel(status)}
                    background={tone.bg}
                    color={tone.fg}
                />
            ) : null}
            {reviewNote ? (
                <View style={styles.noteBox}>
                    <AppText variant="caption" style={styles.danger}>
                        {t('mobile.provider.reviewNoteLabel', {note: reviewNote})}
                    </AppText>
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {gap: spacing.xs},
    danger: {color: colors.danger, fontWeight: '600'},
    noteBox: {
        padding: spacing.sm,
        borderRadius: radius.control,
        backgroundColor: colors.dangerLight,
    },
});
