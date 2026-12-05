import React, {useCallback, useMemo, useState} from 'react';
import {Pressable, Share, StyleSheet, View} from 'react-native';
import {Stack, useLocalSearchParams, usePathname, useRouter} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {CheckCircle2, Clock3, Crown, MapPin, ShieldCheck, Star} from 'lucide-react-native';
import {
    LISTING_CATEGORY_ICONS,
    resolveListingCategoryIconName,
    resolveListingGallerySources,
} from '@/components/marketplace/catalog/listing-cover';
import {
    ListingDepositBanner,
    ListingProviderCard,
    ListingStickyTopBar,
} from '@/components/marketplace/catalog/ListingDetailExtras';
import {ListingHeroGallery} from '@/components/marketplace/catalog/ListingHeroGallery';
import {ListingSpecsAndReviews} from '@/components/marketplace/catalog/ListingSpecsAndReviews';
import {ListingStickyActionBar} from '@/components/marketplace/catalog/ListingStickyActionBar';
import {MarketplaceListingGrid} from '@/components/marketplace/catalog/MarketplaceListingGrid';
import {IllustrativeFooterNote} from '@/components/shared/IllustrativeDisclaimer';
import {
    AppText, Badge, Card, ErrorState, LoadingState, ScaledText, Screen, SectionTitle, TextField,
} from '@/components/ui';
import {useMyQuota} from '@/hooks/useCustomerBilling';
import {usePublicListingDetail, usePublicListings} from '@/hooks/useMarketplaceCatalog';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {
    estimateBookingSubtotal,
    formatVndCompact,
    listingTypeLabel,
    pricingUnitLabel,
} from '@/shared/forms/marketplace-forms';
import {displayLabel} from '@/shared/lib/presentation';
import {hasPlanAccess, requiredPlanForListing, shortPlanTierLabel} from '@/shared/utils/plan-entitlement';
import {cleanEntityName} from '@/utils/clean-text';
import {colors, font, radius, spacing} from '@/styles/tokens';

export function MarketplaceListingDetailScreen() {
    const {t} = useI18n();
    const {status, can, user} = useAuth();
    const quotaQuery = useMyQuota(status === 'signed-in');
    const toast = useToast();
    const router = useRouter();
    const pathname = usePathname();
    const insets = useSafeAreaInsets();
    const {slug} = useLocalSearchParams<{ slug: string }>();
    const isFocused = pathname === `/customer/marketplace/${slug}`;
    const query = usePublicListingDetail(slug);
    const [unitsInput, setUnitsInput] = useState('');
    const [scrolledPastHero, setScrolledPastHero] = useState(false);

    const handleScrollOffset = useCallback((y: number) => {
        const next = y > 180;
        setScrolledPastHero(prev => (prev === next ? prev : next));
    }, []);

    const listing = query.data?.listing;
    const reviews = query.data?.reviews ?? [];
    const similarQuery = usePublicListings({missionType: listing?.missionType ?? '', size: 5});
    const similarItems = useMemo(
        () => (similarQuery.data?.content ?? []).filter(item => item.slug !== listing?.slug).slice(0, 4),
        [listing?.slug, similarQuery.data?.content],
    );

    if (query.isPending) {
        return <Screen><LoadingState label={t('services.loading')}/></Screen>;
    }
    if (query.isError || !listing) {
        return (
            <Screen>
                <ErrorState
                    message={t('mobile.marketplace.listingNotFound')}
                    retryLabel={t('common.retry')}
                    onRetry={() => void query.refetch()}
                />
            </Screen>
        );
    }

    const minUnits = Number(listing.minBookingUnits || 1);
    const parsedUnits = unitsInput.trim() === '' ? minUnits : Number(unitsInput);
    const effectiveUnits = Number.isFinite(parsedUnits) && parsedUnits >= minUnits ? parsedUnits : minUnits;
    const subtotal = estimateBookingSubtotal(Number(listing.basePriceVnd), effectiveUnits, minUnits);
    const securityDeposit = Number(listing.securityDepositVnd ?? 0);
    const unitLabel = pricingUnitLabel(listing.pricingModel);
    const providerSlug = listing.providerSlug?.trim() || null;
    const openProviderStorefront = providerSlug
        ? () => router.push({pathname: '/customer/providers/[slug]', params: {slug: providerSlug}})
        : undefined;
    const listingReviewCount = Number(listing.reviewCount ?? 0);
    const partnerReviewCount = Number(listing.providerBadge?.reviewCount ?? 0);
    const heroRatingLabel = listingReviewCount > 0
        ? `${Number(listing.ratingAvg).toFixed(1)} (${listingReviewCount})`
        : partnerReviewCount > 0
          ? `${Number(listing.providerBadge?.ratingAvg ?? 5).toFixed(1)} (${partnerReviewCount} · ${t('mobile.marketplace.providerRatingLabel')})`
          : t('mobile.marketplace.newListing');
    const canBook = status !== 'signed-in' || can('MISSION_CREATE');
    const requiredPlan = requiredPlanForListing(listing);
    const isPlanLocked =
        requiredPlan != null &&
        status === 'signed-in' &&
        !quotaQuery.isPending &&
        !hasPlanAccess({
            currentPlanCode: quotaQuery.data?.planCode,
            requiredPlan,
            role: user?.role,
            allowSarAi: quotaQuery.data?.allowSarAi,
        });
    const gallery = resolveListingGallerySources(listing);
    const CategoryIcon = LISTING_CATEGORY_ICONS[resolveListingCategoryIconName(listing)];
    const presets = Array.from(
        new Set([minUnits, Math.max(minUnits * 2, 2), Math.max(minUnits * 5, 5), Math.max(minUnits * 10, 10)]),
    );

    const handleSubscribeForProject = () => {
        if (status !== 'signed-in') {
            toast.show(t('mobile.shop.loginToBookToast'), 'info');
            router.push('/login');
            return;
        }
        router.push({
            pathname: '/customer/marketplace/subscribe',
            params: {slug: listing.slug, units: String(effectiveUnits)},
        });
    };

    const cleanTitle = cleanEntityName(listing.title);
    const handleShare = () => {
        void Share.share({
            title: cleanTitle,
            message: `${cleanTitle} — ${formatVndCompact(listing.basePriceVnd)}/${unitLabel}`,
        }).catch(() => undefined);
    };

    return (
        <View style={styles.root}>
            <Stack.Screen options={{headerShown: false}}/>
            {isFocused ? <StatusBar style={scrolledPastHero ? 'dark' : 'light'}/> : null}

            <Screen
                onRefresh={() => void query.refetch()}
                refreshing={query.isRefetching}
                onScrollOffset={handleScrollOffset}
                contentStyle={styles.scrollPad}>
                <ListingHeroGallery
                    gallery={gallery}
                    title={cleanTitle}
                    fallbackIcon={CategoryIcon}
                    onBack={() => router.back()}
                    onShare={handleShare}
                />

                <Card style={styles.heroCard}>
                    <View style={styles.badgeRow}>
                        <Badge
                            icon={listing.officialPlatformListing ? ShieldCheck : CheckCircle2}
                            label={
                                listing.officialPlatformListing
                                    ? t('mobile.marketplace.officialBadge')
                                    : t('mobile.marketplace.verifiedPartnerBadge')
                            }
                            background={colors.primary}
                            color={colors.white}
                        />
                        <Badge label={listingTypeLabel(listing.listingType)} background={colors.slateLight} color={colors.slateDark}/>
                        {requiredPlan ? (
                            <Badge
                                icon={Crown}
                                label={t('planGate.crownLabel', {plan: shortPlanTierLabel(requiredPlan)})}
                                background={colors.warningLight}
                                color={colors.warning}
                            />
                        ) : null}
                    </View>

                    <View style={styles.priceHeadRow}>
                        <ScaledText style={styles.priceLarge} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                            {formatVndCompact(listing.basePriceVnd)}
                        </ScaledText>
                        <ScaledText style={styles.priceUnit}>/ {unitLabel}</ScaledText>
                    </View>

                    <AppText variant="heading" style={styles.titleText}>{cleanTitle}</AppText>

                    <View style={styles.metaRow}>
                        <View style={styles.metaItem}>
                            <Star size={14} color={colors.warning} fill={colors.warning}/>
                            <AppText variant="caption" style={styles.bold} numberOfLines={1}>
                                {heroRatingLabel}
                            </AppText>
                        </View>
                        {listing.bookingCount > 0 ? (
                            <AppText variant="caption" style={styles.bookedTag}>
                                · {t('mobile.shop.bookedCount', {count: listing.bookingCount})}
                            </AppText>
                        ) : null}
                        <View style={styles.metaItem}>
                            <MapPin size={13} color={colors.slate}/>
                            <AppText variant="caption" numberOfLines={1}>{listing.province} · {listing.serviceRadiusKm}km</AppText>
                        </View>
                        <View style={styles.metaItem}>
                            <Clock3 size={13} color={colors.slate}/>
                            <AppText variant="caption" numberOfLines={1}>{listing.deliverySlaHours ?? 48}h</AppText>
                        </View>
                        <Badge label={displayLabel(listing.missionType)} background={colors.slateLight} color={colors.slateDark}/>
                    </View>

                    <View style={styles.guaranteeBar}>
                        <ShieldCheck size={15} color={colors.primary}/>
                        <AppText variant="caption" style={styles.guaranteeSub} numberOfLines={1}>
                            {t('mobile.shop.guaranteeStripItems')}
                        </AppText>
                    </View>
                </Card>

                <Card>
                    <SectionTitle title={t('mobile.marketplace.quickUnitsLabel')}/>
                    <View style={styles.presetRow}>
                        {presets.map(val => {
                            const active = effectiveUnits === val;
                            return (
                                <Pressable
                                    key={val}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${val} ${unitLabel}`}
                                    accessibilityState={{selected: active}}
                                    onPress={() => setUnitsInput(String(val))}
                                    style={({pressed}) => [styles.presetChip, active && styles.presetChipActive, pressed && styles.pressed]}>
                                    <ScaledText numberOfLines={1} style={[styles.presetText, active && styles.presetTextActive]}>
                                        {val} {unitLabel}
                                    </ScaledText>
                                </Pressable>
                            );
                        })}
                    </View>

                    <TextField
                        label={t('mobile.marketplace.unitsInputLabel', {unit: unitLabel, min: minUnits})}
                        required
                        keyboardType="decimal-pad"
                        value={unitsInput}
                        placeholder={String(minUnits)}
                        onChangeText={setUnitsInput}
                    />

                    <View style={styles.totalBox}>
                        <AppText variant="small" numberOfLines={1}>{t('mobile.marketplace.estimatedEscrow')}</AppText>
                        <AppText variant="title" style={styles.priceText} numberOfLines={1}>{formatVndCompact(subtotal)}</AppText>
                    </View>
                    <ListingDepositBanner amount={securityDeposit}/>
                </Card>

                <ListingProviderCard
                    listing={listing}
                    partnerReviewCount={partnerReviewCount}
                    onOpenStorefront={openProviderStorefront}
                />

                <ListingSpecsAndReviews listing={listing} reviews={reviews}/>

                {similarItems.length > 0 ? (
                    <View style={styles.similarWrap}>
                        <SectionTitle title={t('mobile.shop.similarServicesTitle')}/>
                        <MarketplaceListingGrid items={similarItems}/>
                    </View>
                ) : null}

                <IllustrativeFooterNote/>
            </Screen>

            {scrolledPastHero ? (
                <ListingStickyTopBar
                    topInset={insets.top}
                    title={cleanTitle}
                    onBack={() => router.back()}
                    onShare={handleShare}
                />
            ) : null}

            <ListingStickyActionBar
                priceLabel={formatVndCompact(subtotal)}
                hasShop={Boolean(openProviderStorefront)}
                canBook={canBook}
                upgradePlan={isPlanLocked ? requiredPlan : null}
                onChatPress={() => router.push('/customer/support')}
                onShopPress={openProviderStorefront}
                onCheckoutPress={handleSubscribeForProject}
                onUpgradePress={
                    requiredPlan
                        ? () => router.push({pathname: '/customer/billing', params: {plan: requiredPlan}})
                        : undefined
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: {flex: 1, backgroundColor: colors.canvas},
    scrollPad: {paddingBottom: spacing.xl},
    heroCard: {marginTop: -18, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, gap: spacing.sm},
    badgeRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs},
    priceHeadRow: {flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs},
    priceLarge: {fontSize: 28, fontWeight: '800', color: colors.primary},
    priceUnit: {fontSize: 15, fontWeight: '700', color: colors.primary},
    titleText: {fontSize: 20, lineHeight: 26},
    metaRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xxs},
    metaItem: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    bookedTag: {color: colors.textSecondary, fontWeight: '600'},
    guaranteeBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.sm,
        borderRadius: radius.control,
        backgroundColor: colors.primaryLight,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.primarySoftBorder,
        marginTop: spacing.xxs,
    },
    guaranteeSub: {flex: 1, color: colors.slateDark, fontWeight: '600'},
    planBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.sm,
        borderRadius: radius.control,
        backgroundColor: colors.warningLight,
        borderWidth: 1,
        borderColor: colors.amberBorder,
    },
    planBannerText: {flex: 1, color: colors.warning, fontWeight: '600'},
    bold: {fontWeight: '700', color: colors.text},
    priceText: {color: colors.primary, fontWeight: '800'},
    presetRow: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs},
    presetChip: {minHeight: 38, justifyContent: 'center', borderRadius: radius.control, borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: spacing.sm},
    presetChipActive: {backgroundColor: colors.primary, borderColor: colors.primary},
    presetText: {fontSize: font.caption, fontWeight: '600', color: colors.text},
    presetTextActive: {color: colors.white},
    totalBox: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.brandSoftBg, borderRadius: radius.control, padding: spacing.md, borderWidth: 1, borderColor: colors.primarySoftBorder},
    similarWrap: {gap: spacing.sm},
    flex: {flex: 1},
    pressed: {opacity: 0.75},
});
