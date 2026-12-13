import React, {type ReactNode} from 'react';
import {StyleSheet, View} from 'react-native';
import {useRouter} from 'expo-router';
import {CheckCircle2, Crown} from 'lucide-react-native';
import {AppText, Badge, Button, Card, LoadingState} from '@/components/ui';
import {useMyQuota} from '@/hooks/useCustomerBilling';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {hasPlanAccess, type RequiredPlanTier} from '@/shared/utils/plan-entitlement';
import {colors, radius, spacing} from '@/styles/tokens';

export interface MobilePlanUpgradeGateProps {
    requiredPlan: RequiredPlanTier;
    featureKey:
        | 'featureAnalytics'
        | 'featureSarCockpit'
        | 'featureSimulation'
        | 'featureAssistant'
        | 'featureService';
    requiresSarAi?: boolean;
    children: ReactNode;
}

/**
 * Soft paywall wrapper for plan-gated Mobile screens.
 * Admins and accounts on `requiredPlan` (or higher) pass through cleanly;
 * lower-tier accounts see an amber Crown upgrade prompt linking to `/customer/billing?plan=...`.
 */
export function MobilePlanUpgradeGate({
    requiredPlan,
    featureKey,
    requiresSarAi = false,
    children,
}: MobilePlanUpgradeGateProps) {
    const {t} = useI18n();
    const {user} = useAuth();
    const router = useRouter();
    const quotaQuery = useMyQuota();

    if (quotaQuery.isPending) {
        return (
            <View style={styles.wrap}>
                <LoadingState/>
            </View>
        );
    }

    const allowed = hasPlanAccess({
        currentPlanCode: quotaQuery.data?.planCode,
        requiredPlan,
        role: user?.role,
        allowSarAi: quotaQuery.data?.allowSarAi,
        requiresSarAi,
    });

    if (allowed) {
        return <>{children}</>;
    }

    const benefits =
        requiredPlan === 'ENTERPRISE'
            ? [t('planGate.benefitEnterprise1'), t('planGate.benefitEnterprise2')]
            : [t('planGate.benefitPro1'), t('planGate.benefitPro2')];

    return (
        <View style={styles.wrap}>
            <Card style={styles.card}>
                <View style={styles.headerRow}>
                    <View style={styles.crownIconBox}>
                        <Crown size={22} color={colors.primary}/>
                    </View>
                    <View style={styles.headerTextCol}>
                        <Badge
                            icon={Crown}
                            label={t('planGate.crownLabel', {plan: requiredPlan})}
                            background={colors.primaryLight}
                            color={colors.primary}
                        />
                        <AppText variant="title" style={styles.title}>
                            {t('planGate.lockedTitle', {plan: requiredPlan})}
                        </AppText>
                    </View>
                </View>

                <View style={styles.benefitsBox}>
                    {benefits.map(item => (
                        <View key={item} style={styles.benefitRow}>
                            <CheckCircle2 size={15} color={colors.primary}/>
                            <AppText variant="small" style={styles.benefitText}>{item}</AppText>
                        </View>
                    ))}
                </View>

                <Button
                    label={t('planGate.upgradeCta', {plan: requiredPlan})}
                    icon={Crown}
                    onPress={() => router.push({pathname: '/customer/billing', params: {plan: requiredPlan}})}
                />
            </Card>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {flex: 1, justifyContent: 'center', padding: spacing.lg, backgroundColor: colors.canvas},
    card: {borderColor: colors.primarySoftBorder, borderWidth: 1, gap: spacing.md},
    headerRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
    crownIconBox: {
        width: 44,
        height: 44,
        borderRadius: radius.card,
        backgroundColor: colors.primaryLight,
        borderWidth: 1,
        borderColor: colors.primarySoftBorder,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTextCol: {flex: 1, gap: spacing.xs},
    title: {color: colors.text},
    desc: {color: colors.textSecondary, lineHeight: 20},
    benefitsBox: {
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radius.control,
        backgroundColor: colors.canvas,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
    },
    benefitRow: {flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm},
    benefitText: {flex: 1, color: colors.slateDark},
});
