import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Stack, useLocalSearchParams, useRouter} from 'expo-router';
import {AssistantMascot} from '@/components/assistant/AssistantMascot';
import {ServicesSearchBar} from '@/components/catalog/ServicesSearchBar';
import {
    ArrowUpDown, Award, ChevronDown, Layers, Package, Plane, Sparkles, Star, Tag,
} from 'lucide-react-native';
import {
    Button, Card, ChipGroup, EmptyState, ErrorState, GlassSurface, ListingGridSkeleton, ScaledText, Screen, SectionTitle,
} from '@/components/ui';
import {GlassSelectField, type GlassOption} from '@/components/ui/GlassSelect';
import {ProvinceSelectField} from '@/components/ui/ProvinceSelectField';
import {MarketplaceListingGrid} from '@/components/marketplace/catalog/MarketplaceListingGrid';
import {useAssistantInfo} from '@/hooks/useAssistant';
import {usePublicListings} from '@/hooks/useMarketplaceCatalog';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {PRICING_MODEL_OPTIONS} from '@/shared/forms/marketplace-forms';
import {
    SERVICE_CATEGORIES,
    WEB_SERVICE_CATEGORIES,
} from '@/shared/lib/marketplace/service-categories';
import type {ListingSortOption, ListingType, PricingModel} from '@/shared/types/marketplace.types';
import type {MissionType} from '@/shared/types/mission.types';
import {colors, spacing} from '@/styles/tokens';

type LeaseFilter = ListingType | 'ALL';
const VALID_LEASE_FILTERS: readonly LeaseFilter[] = ['ALL', 'FLIGHT_SERVICE', 'WET_LEASE', 'DRY_LEASE'];
const VALID_MISSION_TYPES: readonly MissionType[] = ['AREA_INSPECTION', 'DATA_COLLECTION', 'AERIAL_RECORDING', 'UAV_RENTAL'];

export function ServicesScreen() {
    const {t, formatNumber} = useI18n();
    const {status} = useAuth();
    const router = useRouter();
    const params = useLocalSearchParams<{ q?: string; type?: string; category?: string }>();

    const requestedQ = typeof params.q === 'string' ? params.q : '';
    const requestedType: LeaseFilter = VALID_LEASE_FILTERS.includes(params.type as LeaseFilter)
        ? (params.type as LeaseFilter)
        : 'ALL';
    const requestedMission: MissionType | '' = VALID_MISSION_TYPES.includes(params.category as MissionType)
        ? (params.category as MissionType)
        : '';
    const paramSignature = `${requestedQ}|${requestedType}|${requestedMission}`;

    const [filterState, setFilterState] = useState<{
        sig: string;
        keyword: string;
        leaseFilter: LeaseFilter;
        missionFilter: MissionType | '';
    }>({
        sig: paramSignature,
        keyword: requestedQ,
        leaseFilter: requestedType,
        missionFilter: requestedMission,
    });

    const active =
        filterState.sig === paramSignature
            ? filterState
            : {sig: paramSignature, keyword: requestedQ, leaseFilter: requestedType, missionFilter: requestedMission};

    const setKeyword = (keyword: string) => setFilterState({...active, sig: paramSignature, keyword});
    const setLeaseFilter = (leaseFilter: LeaseFilter) =>
        setFilterState({
            ...active,
            sig: paramSignature,
            leaseFilter,
            missionFilter: leaseFilter === 'WET_LEASE' || leaseFilter === 'DRY_LEASE' ? '' : active.missionFilter,
        });
    const handleSelectCategoryKey = (key: string) => {
        if (key === 'all') {
            setFilterState({...active, sig: paramSignature, leaseFilter: 'ALL', missionFilter: ''});
            return;
        }
        const cat = SERVICE_CATEGORIES.find(item => item.key === key);
        if (!cat) return;
        setFilterState({
            ...active,
            sig: paramSignature,
            leaseFilter: cat.listingType ?? 'ALL',
            missionFilter: cat.missionType ?? '',
        });
    };

    const {keyword, leaseFilter, missionFilter} = active;
    const activeCategoryKey = missionFilter
        ? missionFilter
        : leaseFilter === 'WET_LEASE' || leaseFilter === 'DRY_LEASE'
          ? leaseFilter
          : 'all';

    const [sortBy, setSortBy] = useState<ListingSortOption>('featured');
    const [province, setProvince] = useState('');
    const [pricingModel, setPricingModel] = useState<PricingModel | ''>('');
    const [pageSize, setPageSize] = useState(20);
    const [filtersExpanded, setFiltersExpanded] = useState(false);
    const [pullRefreshing, setPullRefreshing] = useState(false);

    const listingsQuery = usePublicListings({
        keyword: keyword.trim() || undefined,
        listingType: leaseFilter === 'ALL' ? '' : leaseFilter,
        missionType: missionFilter || '',
        province: province || undefined,
        pricingModel: pricingModel || undefined,
        sortBy,
        size: pageSize,
    });
    const assistantInfo = useAssistantInfo();
    const chatTarget = status === 'signed-in' && assistantInfo.data?.enabled ? '/customer/assistant' : '/customer/support';

    const leaseOptions: GlassOption<LeaseFilter>[] = [
        {value: 'ALL', label: t('mobile.marketplace.filterAll'), description: t('mobile.marketplace.filterAllDesc'), icon: Layers},
        {value: 'FLIGHT_SERVICE', label: t('mobile.marketplace.typeFlightService'), description: t('mobile.marketplace.typeFlightServiceDesc'), icon: Plane},
        {value: 'WET_LEASE', label: t('mobile.marketplace.typeWetLease'), description: t('mobile.marketplace.typeWetLeaseDesc'), icon: Award},
        {value: 'DRY_LEASE', label: t('mobile.marketplace.typeDryLease'), description: t('mobile.marketplace.typeDryLeaseDesc'), icon: Package},
    ];

    const sortOptions: GlassOption<ListingSortOption>[] = [
        {value: 'featured', label: t('mobile.marketplace.sortFeatured'), icon: Sparkles},
        {value: 'rating', label: t('mobile.marketplace.sortRating'), icon: Star},
        {value: 'price_asc', label: t('mobile.marketplace.sortPriceAsc'), icon: ArrowUpDown},
        {value: 'price_desc', label: t('mobile.marketplace.sortPriceDesc'), icon: ArrowUpDown},
    ];

    const sortShortLabel =
        sortBy === 'rating'
            ? t('mobile.shop.sortBarRating')
            : sortBy === 'price_asc'
              ? t('mobile.shop.sortBarPriceAsc')
              : sortBy === 'price_desc'
                ? t('mobile.shop.sortBarPriceDesc')
                : t('mobile.shop.sortBarPopular');

    const pricingOptions: GlassOption<PricingModel | ''>[] = [
        {value: '', label: t('mobile.sync.filterAllPricing'), icon: Tag},
        ...PRICING_MODEL_OPTIONS.map(opt => ({value: opt.value, label: opt.label, badge: `/${opt.unitShort}`, icon: Tag})),
    ];

    const activeFilterCount =
        (leaseFilter !== 'ALL' ? 1 : 0) +
        (sortBy !== 'featured' ? 1 : 0) +
        (province ? 1 : 0) +
        (pricingModel ? 1 : 0);
    const categoryChips = WEB_SERVICE_CATEGORIES.map(cat => ({value: cat.key, label: t(cat.labelKey)}));
    const listings = listingsQuery.data?.content ?? [];
    const totalElements = listingsQuery.data?.totalElements ?? listings.length;
    const isFiltering = listingsQuery.isFetching && listingsQuery.isPlaceholderData;

    const handleRefresh = () => {
        setPullRefreshing(true);
        void listingsQuery.refetch().finally(() => setPullRefreshing(false));
    };

    return (
        <Screen onRefresh={handleRefresh} refreshing={pullRefreshing}>
            <Stack.Screen
                options={{
                    headerRight: () => (
                        <Pressable
                            onPress={() => router.push(chatTarget)}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel={t('admin.assistant.open')}
                            style={({pressed}) => [pressed && styles.pressed]}>
                            <GlassSurface
                                interactive
                                style={styles.assistantBtn}
                                fallback={styles.assistantBtnFallback}>
                                <AssistantMascot size={24}/>
                            </GlassSurface>
                        </Pressable>
                    ),
                }}
            />

            <View style={styles.topControls}>
                <ServicesSearchBar
                    keyword={keyword}
                    onChangeKeyword={setKeyword}
                    filtersExpanded={filtersExpanded}
                    activeFilterCount={activeFilterCount}
                    onToggleFilters={() => setFiltersExpanded(prev => !prev)}
                />

                <ChipGroup
                    options={categoryChips}
                    value={activeCategoryKey}
                    onChange={handleSelectCategoryKey}
                />

                {filtersExpanded && (
                    <Card style={styles.filterDrawer}>
                        <GlassSelectField<LeaseFilter>
                            label={t('mobile.marketplace.leaseTypeLabel')}
                            sheetTitle={t('mobile.marketplace.leaseTypeLabel')}
                            value={leaseFilter}
                            options={leaseOptions}
                            onChange={setLeaseFilter}
                        />
                        <ProvinceSelectField
                            label={t('mobile.sync.filterProvinceLabel')}
                            allLabel={t('mobile.sync.filterAllProvinces')}
                            value={province}
                            onChange={next => { setProvince(next); setPageSize(20); }}
                        />
                        <GlassSelectField<PricingModel | ''>
                            label={t('mobile.sync.filterPricingLabel')}
                            sheetTitle={t('mobile.sync.filterPricingLabel')}
                            value={pricingModel}
                            options={pricingOptions}
                            onChange={next => { setPricingModel(next); setPageSize(20); }}
                        />
                        <GlassSelectField<ListingSortOption>
                            label={t('mobile.marketplace.sortLabel')}
                            sheetTitle={t('mobile.marketplace.sortLabel')}
                            value={sortBy}
                            options={sortOptions}
                            onChange={setSortBy}
                        />
                    </Card>
                )}
            </View>

            <SectionTitle
                title={t('mobile.marketplace.catalogTitle', {
                    count: formatNumber(listingsQuery.data?.totalElements ?? listings.length),
                })}
                action={
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('mobile.marketplace.sortLabel')}
                        onPress={() => setFiltersExpanded(prev => !prev)}
                        style={({pressed}) => [styles.sortInlineBtn, pressed && styles.pressed]}>
                        <ScaledText numberOfLines={1} style={styles.sortInlineText}>
                            {sortShortLabel}
                        </ScaledText>
                        <ChevronDown size={13} color={colors.primary} strokeWidth={1.5}/>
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
            ) : listings.length === 0 ? (
                <EmptyState
                    icon={Layers}
                    message={t('mobile.marketplace.emptyListings')}
                    action={
                        keyword.trim() || leaseFilter !== 'ALL' || Boolean(missionFilter) || Boolean(province) || Boolean(pricingModel) ? (
                            <Button
                                size="sm"
                                tone="secondary"
                                label={t('mobile.marketplace.filterAll')}
                                onPress={() => {
                                    setProvince('');
                                    setPricingModel('');
                                    setFilterState({
                                        sig: paramSignature,
                                        keyword: '',
                                        leaseFilter: 'ALL',
                                        missionFilter: '',
                                    });
                                }}
                            />
                        ) : undefined
                    }
                />
            ) : (
                <View style={isFiltering ? styles.gridFiltering : undefined}>
                    <MarketplaceListingGrid items={listings}/>
                    {listings.length < totalElements ? (
                        <Button
                            tone="secondary"
                            size="sm"
                            loading={listingsQuery.isFetching}
                            label={t('mobile.sync.loadMoreBtn')}
                            onPress={() => setPageSize(prev => prev + 20)}
                        />
                    ) : null}
                </View>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    topControls: {gap: spacing.xs6},
    filterDrawer: {gap: spacing.sm, padding: spacing.md},
    sortInlineBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xxs + 2,
        borderRadius: 999,
        backgroundColor: colors.primaryLight,
    },
    sortInlineText: {fontSize: 11.5, fontWeight: '600', color: colors.primary},
    gridFiltering: {opacity: 0.55},
    assistantBtn: {width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center'},
    assistantBtnFallback: {backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border},
    pressed: {opacity: 0.72},
});
