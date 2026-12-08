import React from 'react';
import {Image, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useRouter} from 'expo-router';
import {Crown, Flame, ShieldCheck, Star} from 'lucide-react-native';
import {resolveListingCoverSource} from '@/components/marketplace/catalog/listing-cover';
import {AppText, ScaledText} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {formatVndCompact, pricingUnitLabel} from '@/shared/forms/marketplace-forms';
import type {MarketplaceListing} from '@/shared/types/marketplace.types';
import {requiredPlanForListing, shortPlanTierLabel} from '@/shared/utils/plan-entitlement';
import {cleanEntityName} from '@/utils/clean-text';
import {cardShadow, colors, radius, spacing} from '@/styles/tokens';

/**
 * Shopee-style horizontal "Gói nổi bật tuần này" carousel driven by DB featured listings.
 */
export function FeaturedServicesStrip({items}: { items: MarketplaceListing[] }) {
    const {t} = useI18n();
    const router = useRouter();
    const featured = items.filter(item => item.featured).slice(0, 6);
    if (featured.length === 0) return null;

    return (
        <View style={styles.wrap}>
            <View style={styles.headerRow}>
                <View style={styles.titleWrap}>
                    <View style={styles.flameBox}>
                        <Flame size={14} color={colors.white}/>
                    </View>
                    <AppText variant="title" numberOfLines={1} style={styles.heading}>
                        {t('mobile.shop.featuredStripTitle')}
                    </AppText>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mobile.shop.viewAllBtn')}
                    onPress={() => router.navigate('/customer/services')}
                    style={({pressed}) => [pressed && styles.pressed]}>
                    <AppText variant="caption" style={styles.moreLink} numberOfLines={1}>
                        {t('mobile.shop.viewAllBtn')}
                    </AppText>
                </Pressable>
            </View>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.rail}>
                {featured.map(item => {
                    const cover = resolveListingCoverSource(item);
                    const title = cleanEntityName(item.title);
                    const unit = pricingUnitLabel(item.pricingModel);
                    const rating = Number(item.providerBadge?.ratingAvg ?? item.ratingAvg ?? 5).toFixed(1);
                    const requiredPlan = requiredPlanForListing(item);
                    return (
                        <Pressable
                            key={item.id}
                            accessibilityRole="button"
                            accessibilityLabel={`${title} ${formatVndCompact(item.basePriceVnd)}`}
                            onPress={() =>
                                router.push({
                                    pathname: '/customer/marketplace/[slug]',
                                    params: {slug: item.slug},
                                })
                            }
                            style={({pressed}) => [styles.card, pressed && styles.pressed]}>
                            <View style={styles.photoWrap}>
                                {cover ? (
                                    <Image
                                        source={cover}
                                        style={styles.photo}
                                        resizeMode="cover"
                                        accessibilityLabel={title}
                                    />
                                ) : null}
                                <View style={styles.badge}>
                                    <ShieldCheck size={10} color={colors.white}/>
                                    <ScaledText style={styles.badgeText} numberOfLines={1}>
                                        {t('mobile.shop.fastDeliveryTag', {hours: item.deliverySlaHours ?? 24})}
                                    </ScaledText>
                                </View>
                                {requiredPlan ? (
                                    <View style={styles.crownBadge}>
                                        <Crown size={10} color={colors.amberBorder}/>
                                        <ScaledText style={styles.crownBadgeText} numberOfLines={1}>
                                            {shortPlanTierLabel(requiredPlan)}
                                        </ScaledText>
                                    </View>
                                ) : null}
                            </View>
                            <View style={styles.body}>
                                <AppText variant="small" style={styles.title} numberOfLines={2}>
                                    {title}
                                </AppText>
                                <ScaledText
                                    style={styles.price}
                                    numberOfLines={1}
                                    adjustsFontSizeToFit
                                    minimumFontScale={0.8}>
                                    {formatVndCompact(item.basePriceVnd)}/{unit}
                                </ScaledText>
                                <View style={styles.meta}>
                                    <Star size={11} color={colors.warning} fill={colors.warning}/>
                                    <ScaledText style={styles.metaText} numberOfLines={1}>
                                        {rating} · {t('mobile.shop.bookedCount', {count: item.bookingCount ?? 0})}
                                    </ScaledText>
                                </View>
                            </View>
                        </Pressable>
                    );
                })}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {gap: spacing.sm},
    headerRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
    titleWrap: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flex: 1},
    flameBox: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    heading: {flex: 1, fontWeight: '700'},
    moreLink: {color: colors.primary, fontWeight: '700'},
    rail: {gap: spacing.sm, paddingVertical: spacing.xxs},
    card: {
        width: 162,
        borderRadius: radius.card,
        backgroundColor: colors.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        overflow: 'hidden',
        ...cardShadow,
    },
    photoWrap: {width: '100%', height: 106, backgroundColor: colors.slateLight},
    photo: {width: '100%', height: '100%'},
    badge: {
        position: 'absolute',
        left: 6,
        top: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: spacing.xs6,
        paddingVertical: spacing.xxs,
        borderRadius: 5,
        backgroundColor: colors.primary,
    },
    badgeText: {color: colors.white, fontSize: 10, fontWeight: '700'},
    crownBadge: {
        position: 'absolute',
        left: 6,
        bottom: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: 6,
        paddingVertical: spacing.xxs,
        borderRadius: 5,
        backgroundColor: colors.overlayPill,
    },
    crownBadgeText: {color: colors.amberBorder, fontSize: 9, fontWeight: '800', letterSpacing: 0.3},
    body: {padding: 9, gap: spacing.xs},
    title: {color: colors.text, fontWeight: '600', fontSize: 12.5, lineHeight: 16, minHeight: 32},
    price: {color: colors.primary, fontWeight: '800', fontSize: 13.5},
    meta: {flexDirection: 'row', alignItems: 'center', gap: 3},
    metaText: {fontSize: 10.5, color: colors.textSecondary, fontWeight: '500', flex: 1},
    pressed: {opacity: 0.78},
});
