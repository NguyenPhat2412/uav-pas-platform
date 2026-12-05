import React, {useCallback, useMemo, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Stack, usePathname, useRouter} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Compass, Layers} from 'lucide-react-native';
import {FeaturedServicesStrip} from '@/components/home/FeaturedServicesStrip';
import {MarketplaceSearchHero} from '@/components/home/MarketplaceSearchHero';
import {OrderStatusBarCard} from '@/components/home/OrderStatusBarCard';
import {ProjectPackagePromoCard} from '@/components/home/ProjectPackagePromoCard';
import {ServiceCategoryShowcase} from '@/components/home/ServiceCategoryShowcase';
import {MarketplaceListingGrid} from '@/components/marketplace/catalog/MarketplaceListingGrid';
import {IllustrativeFooterNote} from '@/components/shared/IllustrativeDisclaimer';
import {
    AppText,
    Button,
    ChipGroup,
    EmptyState,
    ErrorState,
    LoadingState,
    Screen,
    SectionTitle,
} from '@/components/ui';
import {usePublicListings} from '@/hooks/useMarketplaceCatalog';
import {useCustomerOrderSummary} from '@/hooks/useOrders';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {WEB_SERVICE_CATEGORIES} from '@/shared/lib/marketplace/service-categories';
import {colors, spacing} from '@/styles/tokens';

/**
 * Shopee-style UAV PAS Marketplace Home:
 * Crimson header + Search + 3-slide banner -> Colorful Category Grid ->
 * Featured Horizontal Carousel -> Compact Order Bar + Project Promo ->
 * Quick-filter tabs + 2-column recommended flight service feed.
 */
export function HomeScreen() {
    const {t} = useI18n();
    const {status} = useAuth();
    const router = useRouter();
    const pathname = usePathname();
    const isFocused = pathname === '/customer' || pathname.endsWith('/home');
    const insets = useSafeAreaInsets();
    const orderSummary = useCustomerOrderSummary();
    const listingsQuery = usePublicListings({sortBy: 'featured', size: 16});
    const [refreshing, setRefreshing] = useState(false);
    const [feedCat, setFeedCat] = useState('all');
    const [scrolledPastHeader, setScrolledPastHeader] = useState(false);

    const handleScrollOffset = useCallback((y: number) => {
        const next = y > 120;
        setScrolledPastHeader(prev => (prev === next ? prev : next));
    }, []);

    const listings = useMemo(() => listingsQuery.data?.content ?? [], [listingsQuery.data?.content]);

    const filteredListings = useMemo(() => {
        if (feedCat === 'all') return listings;
        if (feedCat === 'WET_LEASE' || feedCat === 'DRY_LEASE') {
            return listings.filter(item => item.listingType === feedCat);
        }
        return listings.filter(item => item.missionType === feedCat);
    }, [feedCat, listings]);

    const chipOptions = useMemo(
        () =>
            WEB_SERVICE_CATEGORIES.map(cat => ({
                value: cat.key,
                label: t(cat.labelKey),
            })),
        [t],
    );

    const handleRefresh = () => {
        setRefreshing(true);
        const tasks: Promise<unknown>[] = [listingsQuery.refetch()];
        if (status === 'signed-in') tasks.push(orderSummary.refetch());
        void Promise.allSettled(tasks).finally(() => setRefreshing(false));
    };

    return (
        <View style={styles.root}>
            {isFocused ? <StatusBar style={scrolledPastHeader ? 'dark' : 'light'}/> : null}
            <Screen onRefresh={handleRefresh} refreshing={refreshing} onScrollOffset={handleScrollOffset}>
                <Stack.Screen options={{headerShown: false}}/>

            <MarketplaceSearchHero/>

            <ServiceCategoryShowcase/>

            {listings.length > 0 ? <FeaturedServicesStrip items={listings}/> : null}

            <ProjectPackagePromoCard/>

            {status === 'signed-in' ? <OrderStatusBarCard/> : null}

            <View style={styles.feedHead}>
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
                <ChipGroup options={chipOptions} value={feedCat} onChange={setFeedCat}/>
            </View>

            {listingsQuery.isPending && !listings.length ? (
                <LoadingState label={t('services.loading')}/>
            ) : listingsQuery.isError && !listings.length ? (
                <ErrorState
                    message={t('services.loadError')}
                    retryLabel={t('common.retry')}
                    onRetry={() => void listingsQuery.refetch()}
                />
            ) : filteredListings.length === 0 ? (
                <EmptyState
                    icon={Layers}
                    message={t('mobile.marketplace.emptyListings')}
                    action={
                        <Button
                            size="sm"
                            tone="secondary"
                            icon={Compass}
                            label={t('mobile.marketplace.filterAll')}
                            onPress={() => setFeedCat('all')}
                        />
                    }
                />
            ) : (
                <>
                    <MarketplaceListingGrid items={filteredListings}/>
                    <Button
                        tone="secondary"
                        icon={Compass}
                        label={t('mobile.shop.exploreMoreBtn')}
                        onPress={() => router.navigate('/customer/services')}
                    />
                    <IllustrativeFooterNote/>
                </>
            )}
        </Screen>
        {insets.top > 0 ? (
            <View
                pointerEvents="none"
                style={[
                    styles.statusBarGuard,
                    {height: insets.top, backgroundColor: scrolledPastHeader ? colors.surface : colors.primary},
                ]}
            />
        ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: {flex: 1, backgroundColor: colors.canvas},
    statusBarGuard: {position: 'absolute', top: 0, left: 0, right: 0},
    feedHead: {gap: spacing.xs},
    viewAllLink: {color: colors.primary, fontWeight: '700'},
    pressed: {opacity: 0.72},
});
