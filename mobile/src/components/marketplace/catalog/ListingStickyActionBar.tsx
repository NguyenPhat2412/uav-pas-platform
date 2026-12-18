import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Crown, FolderKanban, MessageSquareText, Store} from 'lucide-react-native';
import {AppText, ScaledText} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import type {RequiredPlanTier} from '@/shared/utils/plan-entitlement';
import {colors, font, radius, spacing} from '@/styles/tokens';

/**
 * Shopee-style sticky conversion bar pinned at the bottom of a Flight Service detail page:
 * - Left: Quick Chat Advisor icon action (1-line label)
 * - Right: Prominent primary CTA ("Đăng ký cho dự án" + illustrative price, 1-line labels)
 */
export function ListingStickyActionBar({
    priceLabel,
    hasShop,
    canBook,
    upgradePlan,
    onChatPress,
    onShopPress,
    onCheckoutPress,
    onUpgradePress,
}: {
    priceLabel: string;
    hasShop: boolean;
    canBook: boolean;
    upgradePlan?: RequiredPlanTier | null;
    onChatPress: () => void;
    onShopPress?: () => void;
    onCheckoutPress: () => void;
    onUpgradePress?: () => void;
}) {
    const insets = useSafeAreaInsets();
    const {t} = useI18n();

    return (
        <View style={[styles.bar, {paddingBottom: Math.max(insets.bottom, spacing.sm)}]}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('mobile.shop.chatAdvisorBtn')}
                onPress={onChatPress}
                style={({pressed}) => [styles.iconAction, pressed && styles.pressed]}>
                <MessageSquareText size={19} color={colors.slateDark} strokeWidth={1.5}/>
                <AppText variant="caption" style={styles.iconLabel} numberOfLines={1}>
                    {t('mobile.shop.chatAdvisorBtn')}
                </AppText>
            </Pressable>

            {hasShop && onShopPress ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mobile.shop.visitShopBtn')}
                    onPress={onShopPress}
                    style={({pressed}) => [styles.iconAction, styles.iconDivider, pressed && styles.pressed]}>
                    <Store size={19} color={colors.slateDark} strokeWidth={1.5}/>
                    <AppText variant="caption" style={styles.iconLabel} numberOfLines={1}>
                        {t('mobile.shop.visitShopBtn')}
                    </AppText>
                </Pressable>
            ) : null}

            {upgradePlan && onUpgradePress ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('planGate.upgradeCta', {plan: upgradePlan})}
                    onPress={onUpgradePress}
                    style={({pressed}) => [styles.upgradeBtn, pressed && styles.pressed]}>
                    <Crown size={18} color={colors.primary} strokeWidth={1.5}/>
                    <View style={styles.checkoutTextCol}>
                        <ScaledText
                            style={styles.upgradeTitle}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.85}>
                            {t('planGate.upgradeCta', {plan: upgradePlan})}
                        </ScaledText>
                        <ScaledText
                            style={styles.upgradeSub}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.85}>
                            {t('planGate.crownLabel', {plan: upgradePlan})}
                        </ScaledText>
                    </View>
                </Pressable>
            ) : canBook ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t('mobile.overnight.subscribeForProjectBtn')} ${priceLabel}`}
                    onPress={onCheckoutPress}
                    style={({pressed}) => [styles.checkoutBtn, pressed && styles.pressed]}>
                    <FolderKanban size={18} color={colors.white} strokeWidth={1.5}/>
                    <View style={styles.checkoutTextCol}>
                        <ScaledText
                            style={styles.checkoutTitle}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.85}>
                            {t('mobile.overnight.subscribeForProjectBtn')}
                        </ScaledText>
                        <ScaledText
                            style={styles.checkoutPrice}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.85}>
                            {priceLabel}
                        </ScaledText>
                    </View>
                </Pressable>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    bar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        paddingTop: spacing.sm,
        backgroundColor: colors.surface,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    iconAction: {
        minWidth: 54,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xxs,
        paddingVertical: spacing.xs,
        paddingHorizontal: spacing.xs,
    },
    iconDivider: {
        borderLeftWidth: StyleSheet.hairlineWidth,
        borderLeftColor: colors.border,
        paddingLeft: spacing.sm,
    },
    iconLabel: {color: colors.slateDark, fontWeight: '600'},
    checkoutBtn: {
        flex: 1,
        minHeight: 50,
        borderRadius: radius.control,
        backgroundColor: colors.primary,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs6,
    },
    upgradeBtn: {
        flex: 1,
        minHeight: 50,
        borderRadius: radius.control,
        backgroundColor: colors.primaryLight,
        borderWidth: 1.5,
        borderColor: colors.primarySoftBorder,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs6,
    },
    upgradeTitle: {color: colors.primary, fontSize: font.small, fontWeight: '600', lineHeight: 16},
    upgradeSub: {color: colors.textSecondary, fontSize: font.caption, fontWeight: '600', lineHeight: 15},
    checkoutTextCol: {alignItems: 'flex-start', flexShrink: 1},
    checkoutTitle: {color: colors.white, fontSize: font.small, fontWeight: '600', lineHeight: 16},
    checkoutPrice: {color: colors.primaryLight, fontSize: font.caption, fontWeight: '600', lineHeight: 15},
    pressed: {opacity: 0.78},
});
