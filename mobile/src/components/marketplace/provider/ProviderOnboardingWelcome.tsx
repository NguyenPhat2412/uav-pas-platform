import React from 'react';
import {StyleSheet, View} from 'react-native';
import {ArrowRight, FileCheck2, Store, Wallet, type LucideIcon} from 'lucide-react-native';
import {AppText, Button, GlassSurface} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {colors, radius, spacing} from '@/styles/tokens';

function WelcomePoint({icon: Icon, text}: {icon: LucideIcon; text: string}) {
    return (
        <View style={styles.pointRow}>
            <View style={styles.pointIcon}>
                <Icon size={16} color={colors.primary}/>
            </View>
            <AppText variant="body" style={styles.pointText}>
                {text}
            </AppText>
        </View>
    );
}

/** Welcome intro card shown before the 3-step partner registration wizard. */
export function ProviderOnboardingWelcome({onStart}: {onStart: () => void}) {
    const {t} = useI18n();
    const points: {icon: LucideIcon; key: string}[] = [
        {icon: Store, key: 'mobile.provider.welcomePointStore'},
        {icon: FileCheck2, key: 'mobile.provider.welcomePointSteps'},
        {icon: Wallet, key: 'mobile.provider.welcomePointPayout'},
    ];

    return (
        <GlassSurface style={styles.card} fallback={styles.fallback}>
            <View style={styles.hero}>
                <View style={styles.emblem}>
                    <Store size={28} color={colors.primary} strokeWidth={1.5}/>
                </View>
                <AppText variant="heading" style={styles.headline}>
                    {t('mobile.provider.welcomeHeadline')}
                </AppText>
            </View>

            <View style={styles.points}>
                {points.map(item => (
                    <WelcomePoint key={item.key} icon={item.icon} text={t(item.key)}/>
                ))}
            </View>

            <Button
                icon={ArrowRight}
                label={t('mobile.provider.startStorefrontBtn')}
                onPress={onStart}
            />
        </GlassSurface>
    );
}

const styles = StyleSheet.create({
    card: {
        borderRadius: radius.card,
        padding: spacing.xl,
        gap: spacing.lg,
        borderWidth: 1,
        borderColor: colors.glassBorderSelected,
    },
    fallback: {backgroundColor: colors.white},
    hero: {alignItems: 'center', gap: spacing.md},
    emblem: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headline: {textAlign: 'center'},
    points: {
        gap: spacing.sm,
        paddingTop: spacing.xs,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    pointRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    pointIcon: {
        width: 32,
        height: 32,
        borderRadius: radius.control,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pointText: {flex: 1, color: colors.text, fontWeight: '600'},
});
