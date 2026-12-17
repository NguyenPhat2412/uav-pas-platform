import React, {useMemo} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {Stack, useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Compass, Layers} from 'lucide-react-native';
import {FeaturedServicesStrip} from '@/components/home/FeaturedServicesStrip';
import {MarketplaceSearchHero} from '@/components/home/MarketplaceSearchHero';
import {ServiceCategoryShowcase} from '@/components/home/ServiceCategoryShowcase';
import {MarketplaceListingGrid} from '@/components/marketplace/catalog/MarketplaceListingGrid';
import {
    AppText,
    Button,
    CONTENT_WIDTH,
    EmptyState,
    ErrorState,
    ListingGridSkeleton,
    SectionTitle,
} from '@/components/ui';
import {usePublicListings} from '@/hooks/useMarketplaceCatalog';
import {useI18n} from '@/providers/I18nContext';
import {colors, spacing} from '@/styles/tokens';

/**
 * Ultra-clean Shopee-inspired UAV PAS Home:
 * Crimson header + Search + 3-slide banner -> 6 Category Grid ->
 * Featured Horizontal Carousel -> 4-card Recommended Grid + Explore CTA.
 */
export function HomeScreen() {
    const {t} = useI18n();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const listingsQuery = usePublicListings({sortBy: 'featured', size: 8});

    const listings = useMemo(() => listingsQuery.data?.content ?? [], [listingsQuery.data?.content]);
    const previewListings = useMemo(() => listings.slice(0, 4), [listings]);

    return (
        <View style={styles.root}>
            <Stack.Screen options={{headerShown: false}}/>
            <ScrollView
                style={styles.root}
                bounces={false}
                alwaysBounceVertical={false}
                overScrollMode="never"
                showsVerticalScrollIndicator={false}
                contentInsetAdjustmentBehavior="never"
                automaticallyAdjustContentInsets={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={[styles.scrollContent, {paddingBottom: insets.bottom + 68}]}>
                <MarketplaceSearchHero/>

                <View style={styles.body}>
                    <ServiceCategoryShowcase/>

                    {listings.length > 0 ? <FeaturedServicesStrip items={listings}/> : null}

                    <SectionTitle
                        title={t('mobile.shop.feedTitle')}
                        action={
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={t('mobile.shop.viewAllBtn')}
                                onPress={() => router.navigate('/customer/services')}
                                style={({pressed}) => [pressed && styles.pressed]}>
                                <AppText variant="caption" style={styles.viewAllLink} numberOfLines={1}>
                                    {t('mobile.shop.viewAllBtn')}
                                </AppText>
                            </Pressable>
                        }
                    />

                    {listingsQuery.isPending && !listings.length ? (
                        <ListingGridSkeleton count={4} label={t('services.loading')}/>
                    ) : listingsQuery.isError && !listings.length ? (
                        <ErrorState
                            message={t('services.loadError')}
                            retryLabel={t('common.retry')}
                            onRetry={() => void listingsQuery.refetch()}
                        />
                    ) : previewListings.length === 0 ? (
                        <EmptyState
                            icon={Layers}
                            message={t('mobile.marketplace.emptyListings')}
                            action={
                                <Button
                                    size="sm"
                                    tone="secondary"
                                    icon={Compass}
                                    label={t('mobile.shop.exploreMoreBtn')}
                                    onPress={() => router.navigate('/customer/services')}
                                />
                            }
                        />
                    ) : (
                        <>
                            <MarketplaceListingGrid items={previewListings}/>
                            <Button
                                tone="secondary"
                                icon={Compass}
                                label={t('mobile.shop.exploreMoreBtn')}
                                onPress={() => router.navigate('/customer/services')}
                            />
                        </>
                    )}
                </View>
            </ScrollView>
            {insets.top > 0 ? (
                <View
                    pointerEvents="none"
                    style={[styles.statusBarGuard, {height: insets.top, backgroundColor: colors.canvas}]}
                />
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: {flex: 1, backgroundColor: colors.canvas},
    scrollContent: {gap: spacing.md + 2},
    body: {
        width: '100%',
        maxWidth: CONTENT_WIDTH,
        alignSelf: 'center',
        paddingHorizontal: spacing.lg,
        gap: spacing.md + 4,
    },
    statusBarGuard: {position: 'absolute', top: 0, left: 0, right: 0},
    feedHead: {gap: spacing.xs},
    viewAllLink: {color: colors.primary, fontWeight: '500', fontSize: 12.5},
    pressed: {opacity: 0.72},
});
