import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {ChevronLeft, ChevronRight, Share2, Store} from 'lucide-react-native';
import {AppText, Card} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {formatVndCompact} from '@/shared/forms/marketplace-forms';
import type {MarketplaceListing} from '@/shared/types/marketplace.types';
import {cleanEntityName} from '@/utils/clean-text';
import {colors, radius, spacing} from '@/styles/tokens';

export function ListingDepositBanner({amount}: { amount: number }) {
    const {t} = useI18n();
    if (amount <= 0) return null;
    return (
        <View style={styles.depositBox}>
            <View style={styles.depositTopRow}>
                <AppText variant="small" style={styles.bold} numberOfLines={1}>
                    {t('mobile.marketplace.securityDepositLabel')}
                </AppText>
                <AppText variant="title" style={styles.depositPrice} numberOfLines={1}>
                    {formatVndCompact(amount)}
                </AppText>
            </View>
        </View>
    );
}

export function ListingProviderCard({
    listing,
    partnerReviewCount,
    onOpenStorefront,
}: {
    listing: MarketplaceListing;
    partnerReviewCount: number;
    onOpenStorefront?: () => void;
}) {
    const {t} = useI18n();
    if (!listing.providerDisplayName && !onOpenStorefront) return null;
    return (
        <Card
            style={styles.providerCard}
            onPress={onOpenStorefront}
            accessibilityLabel={listing.providerDisplayName || t('mobile.marketplace.providerCardTitle')}>
            <View style={styles.providerRow}>
                <View style={styles.providerIconBox}>
                    <Store size={19} color={colors.primary} strokeWidth={1.5}/>
                </View>
                <View style={styles.flex}>
                    <AppText variant="caption">{t('mobile.marketplace.providerCardTitle')}</AppText>
                    <AppText variant="title" numberOfLines={1}>
                        {cleanEntityName(listing.providerDisplayName || t('mobile.marketplace.officialBadge'))}
                    </AppText>
                    <AppText variant="caption" numberOfLines={1}>
                        {listing.province} · {listing.serviceRadiusKm} km
                        {partnerReviewCount > 0
                            ? ` · ★ ${Number(listing.providerBadge?.ratingAvg ?? 5).toFixed(1)} (${partnerReviewCount})`
                            : ''}
                    </AppText>
                </View>
                {onOpenStorefront ? (
                    <View style={styles.shopCtaRow}>
                        <AppText variant="caption" style={styles.shopCtaText}>
                            {t('mobile.marketplace.viewStorefrontBtn')}
                        </AppText>
                        <ChevronRight size={16} color={colors.primary} strokeWidth={1.5}/>
                    </View>
                ) : null}
            </View>
        </Card>
    );
}

export function ListingStickyTopBar({
    topInset,
    title,
    onBack,
    onShare,
}: {
    topInset: number;
    title: string;
    onBack: () => void;
    onShare: () => void;
}) {
    const {t} = useI18n();
    return (
        <View style={[styles.stickyTopBar, {paddingTop: topInset + spacing.xs}]}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.back')}
                onPress={onBack}
                style={({pressed}) => [styles.stickyNavBtn, pressed && styles.pressed]}>
                <ChevronLeft size={21} color={colors.text} strokeWidth={1.5}/>
            </Pressable>
            <AppText variant="title" style={styles.stickyTopTitle} numberOfLines={1}>
                {title}
            </AppText>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('mobile.overnight.reportShareBtn')}
                onPress={onShare}
                style={({pressed}) => [styles.stickyNavBtn, pressed && styles.pressed]}>
                <Share2 size={18} color={colors.text} strokeWidth={1.5}/>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    flex: {flex: 1},
    bold: {fontWeight: '600', color: colors.text},
    depositBox: {
        backgroundColor: colors.slateLight,
        borderRadius: radius.control,
        padding: spacing.md,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        gap: spacing.xxs,
    },
    depositTopRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
    depositPrice: {color: colors.slateDark, fontWeight: '600'},
    providerCard: {padding: spacing.md},
    providerRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    providerIconBox: {
        width: 42,
        height: 42,
        borderRadius: radius.control,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    shopCtaRow: {flexDirection: 'row', alignItems: 'center', gap: 2},
    shopCtaText: {color: colors.primary, fontWeight: '600'},
    stickyTopBar: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        paddingBottom: spacing.sm,
        backgroundColor: colors.surface,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
    },
    stickyNavBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: colors.slateLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stickyTopTitle: {flex: 1, fontSize: 15},
    pressed: {opacity: 0.75},
});
