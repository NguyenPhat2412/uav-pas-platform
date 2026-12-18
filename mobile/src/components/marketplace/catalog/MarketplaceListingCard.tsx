import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {useRouter} from 'expo-router';
import {
    CheckCircle2,
    Clock3,
    Crown,
    MapPin,
    ShieldCheck,
    Star,
} from 'lucide-react-native';
import {
    LISTING_CATEGORY_ICONS,
    resolveListingCategoryIconName,
    resolveListingCoverSource,
} from '@/components/marketplace/catalog/listing-cover';
import {AppText, Card, ScaledText} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {
    formatVndCompact,
    pricingUnitLabel,
} from '@/shared/forms/marketplace-forms';
import type {MarketplaceListing} from '@/shared/types/marketplace.types';
import {requiredPlanForListing, shortPlanTierLabel} from '@/shared/utils/plan-entitlement';
import {cleanEntityName} from '@/utils/clean-text';
import {colors, font, iconStroke, radius, spacing} from '@/styles/tokens';

/**
 * Shopee-style Flight Service Card:
 * - Full-width 4:3 cover photo with Mall/KYC top-left overlay & SLA pill bottom-right
 * - Clean 2-line title, crisp crimson price (no inline grey disclaimer clutter),
 *   location row, and rating + booking count social proof.
 */
export function MarketplaceListingCard({
    item,
    compact = false,
}: {
    item: MarketplaceListing;
    compact?: boolean;
}) {
    const {t} = useI18n();
    const router = useRouter();
    const unit = pricingUnitLabel(item.pricingModel);
    const CategoryIcon = LISTING_CATEGORY_ICONS[resolveListingCategoryIconName(item)];
    const coverSource = resolveListingCoverSource(item);
    const ratingAvg = Number(item.providerBadge?.ratingAvg ?? item.ratingAvg ?? 0);
    const reviewCount = Number(item.providerBadge?.reviewCount ?? item.reviewCount ?? 0);
    const bookingCount = Number(item.bookingCount ?? 0);
    const deliveryHours = item.deliverySlaHours ?? 48;
    const cleanTitle = cleanEntityName(item.title);
    const isMall = Boolean(item.officialPlatformListing);
    const requiredPlan = requiredPlanForListing(item);

    return (
        <Card
            style={[styles.card, compact && styles.cardCompact]}
            onPress={() =>
                router.push({
                    pathname: '/customer/marketplace/[slug]',
                    params: {slug: item.slug},
                })
            }
            accessibilityLabel={`${cleanTitle} ${formatVndCompact(item.basePriceVnd)}`}>
            <View style={styles.coverWrap}>
                {coverSource ? (
                    <Image
                        source={coverSource}
                        style={styles.coverImg}
                        resizeMode="cover"
                        accessibilityLabel={cleanTitle}
                    />
                ) : (
                    <View style={styles.coverFallback}>
                        <CategoryIcon size={compact ? 28 : 34} color={colors.primary} strokeWidth={1.5}/>
                    </View>
                )}

                <View style={[styles.topTag, isMall ? styles.mallTag : styles.kycTag]}>
                    {isMall ? (
                        <ShieldCheck size={10} color={colors.white} strokeWidth={1.5}/>
                    ) : (
                        <CheckCircle2 size={10} color={colors.white} strokeWidth={1.5}/>
                    )}
                    <ScaledText style={styles.topTagText} numberOfLines={1}>
                        {isMall ? t('mobile.shop.mallTag') : t('mobile.shop.verifiedTag')}
                    </ScaledText>
                </View>

                {requiredPlan ? (
                    <View style={styles.crownTag}>
                        <Crown size={10} color={colors.white} strokeWidth={1.5}/>
                        <ScaledText style={styles.crownTagText} numberOfLines={1}>
                            {shortPlanTierLabel(requiredPlan)}
                        </ScaledText>
                    </View>
                ) : null}

                <View style={styles.slaPill}>
                    <Clock3 size={10} color={colors.white} strokeWidth={1.5}/>
                    <ScaledText style={styles.slaText} numberOfLines={1}>
                        {deliveryHours}h
                    </ScaledText>
                </View>
            </View>

            <View style={[styles.body, compact && styles.bodyCompact]}>
                <AppText
                    variant="title"
                    style={compact ? styles.titleCompact : styles.titleFull}
                    numberOfLines={2}>
                    {cleanTitle}
                </AppText>

                <View style={styles.priceRow}>
                    <ScaledText
                        style={styles.priceText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}>
                        {formatVndCompact(item.basePriceVnd)}
                    </ScaledText>
                    <ScaledText style={styles.unitText} numberOfLines={1}>
                        /{unit}
                    </ScaledText>
                </View>

                <View style={styles.footerRow}>
                    <View style={styles.ratingInline}>
                        <Star size={11} color={colors.primary} fill={colors.primary} strokeWidth={1.5}/>
                        <ScaledText style={styles.ratingText} numberOfLines={1}>
                            {reviewCount > 0 ? ratingAvg.toFixed(1) : '5.0'}
                        </ScaledText>
                    </View>
                    {bookingCount > 0 ? (
                        <ScaledText style={styles.bookedText} numberOfLines={1}>
                            {t('mobile.shop.bookedCount', {count: bookingCount})}
                        </ScaledText>
                    ) : null}
                </View>

                <View style={styles.locRow}>
                    <MapPin size={11} color={colors.muted} strokeWidth={iconStroke}/>
                    <AppText variant="caption" style={styles.locText} numberOfLines={1}>
                        {item.province}
                    </AppText>
                </View>
            </View>
        </Card>
    );
}

const styles = StyleSheet.create({
    card: {padding: 0, overflow: 'hidden', gap: 0},
    cardCompact: {flex: 1},
    coverWrap: {
        width: '100%',
        aspectRatio: 4 / 3,
        backgroundColor: colors.slateLight,
        overflow: 'hidden',
    },
    coverImg: {width: '100%', height: '100%'},
    coverFallback: {
        flex: 1,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    topTag: {
        position: 'absolute',
        top: 6,
        left: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: spacing.xs6,
        paddingVertical: spacing.xxs,
        borderRadius: 5,
    },
    mallTag: {backgroundColor: colors.primary},
    kycTag: {backgroundColor: colors.overlayPill},
    topTagText: {color: colors.white, fontSize: 10, fontWeight: '600'},
    crownTag: {
        position: 'absolute',
        top: 6,
        right: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: spacing.xs6,
        paddingVertical: spacing.xxs,
        borderRadius: 5,
        backgroundColor: colors.overlayPill,
    },
    crownTagText: {color: colors.white, fontSize: 9.5, fontWeight: '600'},
    slaPill: {
        position: 'absolute',
        right: 6,
        bottom: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: spacing.xs6,
        paddingVertical: spacing.xxs,
        borderRadius: radius.control,
        backgroundColor: colors.overlayPill,
    },
    slaText: {color: colors.white, fontSize: 10, fontWeight: '600'},
    body: {padding: spacing.md, gap: 5},
    bodyCompact: {paddingHorizontal: 10, paddingVertical: 10, gap: spacing.xs},
    titleFull: {fontSize: font.body, lineHeight: 19, fontWeight: '500'},
    titleCompact: {fontSize: 13, lineHeight: 17.5, fontWeight: '500', minHeight: 35},
    priceRow: {flexDirection: 'row', alignItems: 'baseline', gap: 2, marginTop: 1},
    priceText: {fontSize: 14, color: colors.primary, fontWeight: '600', flexShrink: 1, fontVariant: ['tabular-nums']},
    unitText: {fontSize: 11, color: colors.primary, fontWeight: '500'},
    footerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.xs,
        marginTop: 1,
    },
    ratingInline: {flexDirection: 'row', alignItems: 'center', gap: 3},
    ratingText: {fontSize: 11, color: colors.text, fontWeight: '600', fontVariant: ['tabular-nums']},
    bookedText: {fontSize: 11, color: colors.muted, fontWeight: '400', fontVariant: ['tabular-nums']},
    locRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingTop: spacing.xs,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    locText: {flex: 1, fontSize: 11, color: colors.muted},
});
