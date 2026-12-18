import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useRouter} from 'expo-router';
import {LogIn, ShieldCheck, Store, UserPlus, type LucideIcon} from 'lucide-react-native';
import {AppText, Badge, Button, Card} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {colors, radius, spacing} from '@/styles/tokens';

/**
 * Clean 60-30-10 Guest sign-in invitation card shown when unauthenticated visitors open personal tabs
 * (Flights / Me), highlighting both Buyer Escrow protection and Seller Storefront capabilities.
 */
export function GuestPromptCard({
    icon: Icon = ShieldCheck,
    title,
    description,
    showSellerTeaser = false,
}: {
    icon?: LucideIcon;
    title: string;
    description: string;
    showSellerTeaser?: boolean;
}) {
    const {t} = useI18n();
    const router = useRouter();

    return (
        <View style={styles.wrap}>
            <Card style={styles.heroCard}>
                <View style={styles.iconWrap}>
                    <Icon size={24} color={colors.primary}/>
                </View>
                <View style={styles.badgeWrap}>
                    <Badge
                        icon={ShieldCheck}
                        label={t('mobile.shop.mallBadge')}
                        background={colors.primaryLight}
                        color={colors.primary}
                    />
                </View>
                <View style={styles.copyBlock}>
                    <AppText variant="heading" style={styles.centerText}>
                        {title}
                    </AppText>
                    <AppText variant="small" style={styles.descText}>
                        {description}
                    </AppText>
                </View>
                <View style={styles.ctaCol}>
                    <Button
                        icon={LogIn}
                        label={t('customerAuth.signIn')}
                        onPress={() => router.push('/login')}
                    />
                    <Button
                        tone="secondary"
                        icon={UserPlus}
                        label={t('mobile.shop.createAccountBtn')}
                        onPress={() => router.push('/register')}
                    />
                </View>
            </Card>

            {showSellerTeaser && (
                <Card style={styles.sellerCard} onPress={() => router.push('/login')}>
                    <View style={styles.sellerTop}>
                        <View style={styles.sellerIcon}>
                            <Store size={16} color={colors.white} strokeWidth={1.5}/>
                        </View>
                        <AppText variant="caption" style={styles.sellerBadge}>
                            {t('mobile.shop.sellerCardBadge')}
                        </AppText>
                    </View>
                    <AppText variant="title" style={[styles.sellerTitle, styles.centerText]}>
                        {t('mobile.shop.sellerCardTitle')}
                    </AppText>
                    <AppText variant="caption" style={[styles.sellerDesc, styles.centerText]}>
                        {t('mobile.shop.sellerCardDesc')}
                    </AppText>
                </Card>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {gap: spacing.md},
    heroCard: {
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.xl,
        paddingHorizontal: spacing.lg,
    },
    iconWrap: {
        width: 54,
        height: 54,
        borderRadius: radius.card,
        backgroundColor: colors.primaryLight,
        borderWidth: 1,
        borderColor: colors.primarySoftBorder,
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeWrap: {alignItems: 'center'},
    copyBlock: {
        width: '100%',
        alignItems: 'center',
        gap: spacing.xs,
        marginTop: spacing.xxs,
    },
    centerText: {textAlign: 'center'},
    descText: {textAlign: 'center', maxWidth: 320},
    ctaCol: {width: '100%', gap: spacing.sm, marginTop: spacing.sm},
    sellerCard: {
        backgroundColor: colors.slate900,
        borderColor: colors.slateDark,
        alignItems: 'center',
        gap: spacing.xs,
        paddingVertical: spacing.lg,
        paddingHorizontal: spacing.lg,
    },
    sellerTop: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    sellerIcon: {
        width: 28,
        height: 28,
        borderRadius: radius.control,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sellerBadge: {color: colors.primarySoftBorder, fontWeight: '600', letterSpacing: 0.4},
    sellerTitle: {color: colors.white},
    sellerDesc: {color: colors.border},
});
