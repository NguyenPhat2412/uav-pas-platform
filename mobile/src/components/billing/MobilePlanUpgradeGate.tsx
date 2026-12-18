import React, {type ReactNode} from 'react';
import {StyleSheet, View} from 'react-native';
import {useRouter} from 'expo-router';
import {CheckCircle2, Crown} from 'lucide-react-native';
import {AppText, Badge, Button, Card, LoadingState} from '@/components/ui';
import {useMyQuota} from '@/hooks/useCustomerBilling';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {hasPlanAccess, type RequiredPlanTier} from '@/shared/utils/plan-entitlement';
import {colors, iconStroke, radius, spacing} from '@/styles/tokens';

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
                        <Crown size={20} color={colors.primary} strokeWidth={iconStroke}/>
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

                <View style={styles.body}>
                    <View style={styles.benefitsList}>
                        {benefits.map((item, idx) => (
                            <View key={item} style={[styles.benefitRow, idx > 0 && styles.benefitRowDivider]}>
                                <CheckCircle2 size={15} color={colors.primary} strokeWidth={iconStroke}/>
                                <AppText variant="small" style={styles.benefitText}>{item}</AppText>
                            </View>
                        ))}
                    </View>

                    <View style={styles.actions}>
                        <Button
                            label={t('planGate.upgradeCta', {plan: requiredPlan})}
                            icon={Crown}
                            onPress={() => router.push({pathname: '/customer/billing', params: {plan: requiredPlan}})}
                        />
                        <Button
                            label={t('planGate.viewPlans')}
                            tone="secondary"
                            onPress={() => router.push('/customer/billing')}
                        />
                    </View>
                </View>
            </Card>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {flex: 1, justifyContent: 'center', padding: spacing.lg, backgroundColor: colors.canvas},
    card: {
        padding: 0,
        gap: 0,
        borderColor: colors.border,
        borderWidth: 1,
        shadowOpacity: 0,
        elevation: 0,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.lg,
        backgroundColor: colors.canvas,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
    },
    crownIconBox: {
        width: 40,
        height: 40,
        borderRadius: radius.control,
        backgroundColor: colors.primaryLight,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.primarySoftBorder,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTextCol: {flex: 1, gap: spacing.xs},
    title: {color: colors.text},
    body: {padding: spacing.lg, gap: spacing.md},
    benefitsList: {
        borderTopWidth: StyleSheet.hairlineWidth,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
    },
    benefitRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.sm,
        paddingVertical: spacing.sm,
    },
    benefitRowDivider: {
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    benefitText: {flex: 1, color: colors.slateDark},
    actions: {gap: spacing.sm},
});
