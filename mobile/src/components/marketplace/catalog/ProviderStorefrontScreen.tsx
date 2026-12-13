import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useLocalSearchParams} from 'expo-router';
import {Award, CheckCircle2, Layers, MapPin, Star, Store} from 'lucide-react-native';
import {MarketplaceListingGrid} from '@/components/marketplace/catalog/MarketplaceListingGrid';
import {
    AppText,
    Badge,
    Card,
    EmptyState,
    ErrorState,
    LoadingState,
    Screen,
    SectionTitle,
} from '@/components/ui';
import {BrandGradientBox} from '@/components/ui/BrandGradientBox';
import {usePublicProvider} from '@/hooks/useMarketplaceCatalog';
import {useI18n} from '@/providers/I18nContext';
import {cardShadow, colors, radius, spacing} from '@/styles/tokens';

export function ProviderStorefrontScreen() {
    const {t, formatNumber} = useI18n();
    const {slug} = useLocalSearchParams<{ slug: string }>();
    const validSlug = Boolean(slug?.trim());
    const query = usePublicProvider(validSlug ? slug : undefined);
    const [pullRefreshing, setPullRefreshing] = useState(false);

    if (!validSlug) {
        return (
            <Screen>
                <ErrorState message={t('mobile.marketplace.storefrontNotFound')}/>
            </Screen>
        );
    }
    if (query.isPending) {
        return (
            <Screen>
                <LoadingState label={t('services.loading')}/>
            </Screen>
        );
    }

    const storefront = query.data;
    if (query.isError || !storefront) {
        return (
            <Screen>
                <ErrorState
                    message={t('mobile.marketplace.storefrontNotFound')}
                    retryLabel={t('common.retry')}
                    onRetry={() => void query.refetch()}
                />
            </Screen>
        );
    }

    const {provider, listings, reviews} = storefront;

    const handleRefresh = async () => {
        setPullRefreshing(true);
        try {
            await query.refetch();
        } finally {
            setPullRefreshing(false);
        }
    };

    return (
        <Screen
            onRefresh={() => void handleRefresh()}
            refreshing={pullRefreshing}>
            <BrandGradientBox variant="brand" style={styles.shopBanner}>
                <View style={styles.topRow}>
                    <View style={styles.iconCircle}>
                        <Store size={24} color={colors.primary}/>
                    </View>
                    <View style={styles.flex}>
                        <AppText variant="heading" style={styles.shopTitle}>
                            {provider.displayName}
                        </AppText>
                        <View style={styles.metaRow}>
                            <Badge
                                icon={CheckCircle2}
                                label={t('mobile.marketplace.verifiedPartnerBadge')}
                                background={colors.overlayLight}
                                color={colors.white}
                            />
                            <View style={styles.metaChip}>
                                <MapPin size={13} color={colors.headerSubWhite}/>
                                <AppText variant="caption" style={styles.shopSub}>
                                    {provider.province} · {provider.serviceRadiusKm} km
                                </AppText>
                            </View>
                        </View>
                    </View>
                </View>

                {provider.bio ? (
                    <AppText variant="small" style={styles.shopBio}>
                        {provider.bio}
                    </AppText>
                ) : null}

                <View style={styles.statsRow}>
                    <View style={styles.statBox}>
                        <Star size={15} color={colors.primary} fill={colors.primary}/>
                        <AppText variant="title">
                            {provider.reviewCount > 0 ? Number(provider.ratingAvg).toFixed(1) : '—'}
                        </AppText>
                        <AppText variant="caption">
                            {t('mobile.marketplace.reviewsShort', {count: formatNumber(provider.reviewCount)})}
                        </AppText>
                    </View>
                    <View style={styles.statBox}>
                        <Award size={15} color={colors.primary}/>
                        <AppText variant="title">
                            {formatNumber(provider.completedMissionsCount)}
                        </AppText>
                        <AppText variant="caption">
                            {t('mobile.marketplace.completedFlights')}
                        </AppText>
                    </View>
                </View>
            </BrandGradientBox>

            <SectionTitle title={t('mobile.marketplace.storefrontListings', {count: listings.length})}/>
            {listings.length === 0 ? (
                <EmptyState icon={Layers} message={t('mobile.marketplace.emptyListings')}/>
            ) : (
                <MarketplaceListingGrid items={listings}/>
            )}

            {reviews.length > 0 ? (
                <>
                    <SectionTitle title={t('mobile.marketplace.reviewsTitle', {count: reviews.length})}/>
                    {reviews.slice(0, 8).map(rev => (
                        <Card key={rev.id}>
                            <View style={styles.topRow}>
                                <AppText variant="small" style={styles.bold}>
                                    {rev.customerName}
                                </AppText>
                                <Badge
                                    icon={Star}
                                    label={`${rev.overallRating ?? 5}/5`}
                                    background={colors.primaryLight}
                                    color={colors.primary}
                                />
                            </View>
                            {rev.comment ? <AppText variant="small">{rev.comment}</AppText> : null}
                        </Card>
                    ))}
                </>
            ) : null}
        </Screen>
    );
}

const styles = StyleSheet.create({
    shopBanner: {borderRadius: radius.sheet, padding: spacing.lg, gap: spacing.md, ...cardShadow},
    topRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
    iconCircle: {
        width: 52,
        height: 52,
        borderRadius: radius.card,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.white,
    },
    shopTitle: {color: colors.white},
    shopSub: {color: colors.headerSubWhite},
    shopBio: {color: colors.headerSubWhite},
    metaRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs},
    metaChip: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    statsRow: {flexDirection: 'row', gap: spacing.sm},
    statBox: {
        flex: 1,
        backgroundColor: colors.surface,
        borderRadius: radius.control,
        padding: spacing.sm,
        alignItems: 'center',
        gap: spacing.xxs,
    },
    bold: {fontWeight: '700', color: colors.text},
    flex: {flex: 1},
});
