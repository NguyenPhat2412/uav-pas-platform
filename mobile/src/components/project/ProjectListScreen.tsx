import React, {useMemo, useState} from 'react';
import {Image, Pressable, StyleSheet, View} from 'react-native';
import {Stack, useRouter} from 'expo-router';
import {
    ChevronRight,
    Compass,
    FolderKanban,
    Layers,
    MapPin,
    PackageCheck,
    Plus,
    Radar,
} from 'lucide-react-native';
import {GuestPromptCard} from '@/components/auth/GuestPromptCard';
import {HeaderIconButton} from '@/components/layout/AppHeader';
import {resolveProjectCoverSource} from '@/components/marketplace/catalog/listing-cover';
import {MarketplaceListingGrid} from '@/components/marketplace/catalog/MarketplaceListingGrid';
import {
    AppText,
    Badge,
    Button,
    Card,
    ChipGroup,
    EmptyState,
    ErrorState,
    LoadingState,
    ScaledText,
    Screen,
    SectionTitle,
    TextField,
} from '@/components/ui';
import {usePublicListings} from '@/hooks/useMarketplaceCatalog';
import {useProjectList} from '@/hooks/useProjects';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {cleanEntityName} from '@/utils/clean-text';
import {colors, radius, spacing} from '@/styles/tokens';

type ProjectFilter = 'ALL' | 'WITH_PLAN' | 'NEW';

/**
 * Rich Visual Customer Projects Hub (`GET /api/v1/projects`):
 * Summary KPIs -> Filter tabs -> Visual Project Cards with domain imagery & quick actions
 * -> Recommended packages grid so the screen stays rich and actionable.
 */
export function ProjectListScreen() {
    const {t} = useI18n();
    const {status} = useAuth();
    const router = useRouter();
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<ProjectFilter>('ALL');
    const query = useProjectList(search);
    const listingsQuery = usePublicListings({sortBy: 'featured', size: 4});

    const projects = useMemo(() => query.data?.content ?? [], [query.data?.content]);

    const totals = useMemo(() => {
        let subs = 0;
        let orders = 0;
        for (const p of projects) {
            subs += p.activeSubscriptionCount ?? 0;
            orders += p.missionCount ?? 0;
        }
        return {count: projects.length, subs, orders};
    }, [projects]);

    const visibleProjects = useMemo(() => {
        if (filter === 'WITH_PLAN') {
            return projects.filter(p => (p.activeSubscriptionCount ?? 0) > 0);
        }
        if (filter === 'NEW') {
            return projects.filter(p => (p.activeSubscriptionCount ?? 0) === 0);
        }
        return projects;
    }, [filter, projects]);

    if (status !== 'signed-in') {
        return (
            <Screen>
                <GuestPromptCard
                    icon={FolderKanban}
                    title={t('mobile.overnight.projectPromoTitle')}
                    description={t('mobile.overnight.projectPromoSub')}
                />
            </Screen>
        );
    }

    const recommended = listingsQuery.data?.content ?? [];

    return (
        <Screen
            onRefresh={() => {
                void query.refetch();
                void listingsQuery.refetch();
            }}
            refreshing={query.isRefetching}>
            <Stack.Screen
                options={{
                    headerRight: () => (
                        <HeaderIconButton
                            icon={Plus}
                            label={t('mobile.overnight.newProjectBtn')}
                            onPress={() => router.push('/customer/projects/create')}
                        />
                    ),
                }}
            />

            <View style={styles.statsRow}>
                <Card style={styles.statTile}>
                    <ScaledText style={styles.statVal}>{totals.count}</ScaledText>
                    <AppText variant="caption" numberOfLines={1}>
                        {t('mobile.shop.projectStatsTotal')}
                    </AppText>
                </Card>
                <Card style={styles.statTile}>
                    <ScaledText style={[styles.statVal, styles.statPrimary]}>{totals.subs}</ScaledText>
                    <AppText variant="caption" numberOfLines={1}>
                        {t('mobile.shop.projectStatsActive')}
                    </AppText>
                </Card>
                <Card style={styles.statTile}>
                    <ScaledText style={styles.statVal}>{totals.orders}</ScaledText>
                    <AppText variant="caption" numberOfLines={1}>
                        {t('mobile.shop.projectStatsOrders')}
                    </AppText>
                </Card>
            </View>

            <View style={styles.controls}>
                <TextField
                    placeholder={t('mobile.overnight.projectNamePlaceholder')}
                    value={search}
                    onChangeText={setSearch}
                    clearButtonMode="while-editing"
                />
                <ChipGroup<ProjectFilter>
                    value={filter}
                    onChange={setFilter}
                    options={[
                        {value: 'ALL', label: t('mobile.shop.projectFilterAll')},
                        {value: 'WITH_PLAN', label: t('mobile.shop.projectFilterWithPlan')},
                        {value: 'NEW', label: t('mobile.shop.projectFilterDraft')},
                    ]}
                />
            </View>

            {query.isPending && !query.data ? (
                <LoadingState label={t('mobile.overnight.projectsLoading')}/>
            ) : query.isError && projects.length === 0 ? (
                <ErrorState
                    message={t('mobile.overnight.projectsLoadError')}
                    retryLabel={t('common.retry')}
                    onRetry={() => void query.refetch()}
                />
            ) : visibleProjects.length === 0 ? (
                <EmptyState
                    icon={FolderKanban}
                    message={t('mobile.overnight.projectsEmpty')}
                    action={
                        <Button
                            icon={Plus}
                            label={t('mobile.overnight.createFirstProjectBtn')}
                            onPress={() => router.push('/customer/projects/create')}
                        />
                    }
                />
            ) : (
                visibleProjects.map(project => {
                    const cleanName = cleanEntityName(project.name);
                    const cover = resolveProjectCoverSource(cleanName, project.province);
                    return (
                        <Card
                            key={project.id}
                            style={styles.projectCard}
                            onPress={() =>
                                router.push({
                                    pathname: '/customer/projects/[id]',
                                    params: {id: String(project.id)},
                                })
                            }
                            accessibilityLabel={cleanName}>
                            <View style={styles.cardMain}>
                                <View style={styles.thumbWrap}>
                                    <Image
                                        source={cover}
                                        style={styles.thumb}
                                        resizeMode="cover"
                                        accessibilityLabel={cleanName}
                                    />
                                    {project.areaGeoJson ? (
                                        <View style={styles.zoneTag}>
                                            <Radar size={10} color={colors.white}/>
                                        </View>
                                    ) : null}
                                </View>
                                <View style={styles.flex}>
                                    <View style={styles.titleRow}>
                                        <AppText variant="title" numberOfLines={2} style={styles.flex}>
                                            {cleanName}
                                        </AppText>
                                        <ChevronRight size={17} color={colors.muted}/>
                                    </View>
                                    <View style={styles.metaRow}>
                                        <MapPin size={12} color={colors.slate}/>
                                        <AppText variant="caption" numberOfLines={1} style={styles.flex}>
                                            {project.province}
                                        </AppText>
                                    </View>
                                    <View style={styles.badgeRow}>
                                        <Badge
                                            icon={Layers}
                                            label={t('mobile.overnight.projectSubsCount', {
                                                count: project.activeSubscriptionCount ?? 0,
                                            })}
                                            background={colors.primaryLight}
                                            color={colors.primary}
                                        />
                                        <Badge
                                            icon={PackageCheck}
                                            label={t('mobile.overnight.projectOrdersCount', {
                                                count: project.missionCount ?? 0,
                                            })}
                                            background={colors.slateLight}
                                            color={colors.slateDark}
                                        />
                                    </View>
                                </View>
                            </View>

                            <View style={styles.cardFooter}>
                                {project.areaGeoJson ? (
                                    <Badge
                                        icon={Radar}
                                        label={t('mobile.shop.projectZoneBadge')}
                                        background={colors.emeraldLight}
                                        color={colors.emerald}
                                    />
                                ) : (
                                    <View/>
                                )}
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={`${t('mobile.shop.projectAddServiceCta')} ${cleanName}`}
                                    onPress={() => router.navigate('/customer/services')}
                                    style={({pressed}) => [styles.addPlanBtn, pressed && styles.pressed]}>
                                    <Plus size={13} color={colors.primary}/>
                                    <ScaledText style={styles.addPlanText} numberOfLines={1}>
                                        {t('mobile.shop.projectAddServiceCta')}
                                    </ScaledText>
                                </Pressable>
                            </View>
                        </Card>
                    );
                })
            )}

            {recommended.length > 0 ? (
                <View style={styles.recSection}>
                    <SectionTitle
                        title={t('mobile.shop.projectRecommendTitle')}
                        action={
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={t('mobile.shop.viewAllBtn')}
                                onPress={() => router.navigate('/customer/services')}
                                style={({pressed}) => [pressed && styles.pressed]}>
                                <AppText variant="caption" style={styles.viewAll} numberOfLines={1}>
                                    {t('mobile.shop.viewAllBtn')}
                                </AppText>
                            </Pressable>
                        }
                    />
                    <MarketplaceListingGrid items={recommended}/>
                    <Button
                        size="sm"
                        tone="secondary"
                        icon={Compass}
                        label={t('mobile.shop.exploreMoreBtn')}
                        onPress={() => router.navigate('/customer/services')}
                    />
                </View>
            ) : null}
        </Screen>
    );
}

const styles = StyleSheet.create({
    statsRow: {flexDirection: 'row', gap: spacing.sm},
    statTile: {flex: 1, paddingVertical: spacing.sm, paddingHorizontal: spacing.xs, alignItems: 'center', gap: 2},
    statVal: {fontSize: 20, fontWeight: '800', color: colors.text},
    statPrimary: {color: colors.primary},
    controls: {gap: spacing.sm},
    projectCard: {padding: spacing.md, gap: spacing.sm},
    cardMain: {flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start'},
    thumbWrap: {
        width: 82,
        height: 82,
        borderRadius: radius.control,
        overflow: 'hidden',
        backgroundColor: colors.slateLight,
    },
    thumb: {width: '100%', height: '100%'},
    zoneTag: {
        position: 'absolute',
        bottom: 4,
        right: 4,
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: colors.emerald,
        alignItems: 'center',
        justifyContent: 'center',
    },
    titleRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 4},
    metaRow: {flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2},
    badgeRow: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 6},
    cardFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
        paddingTop: spacing.xs,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    addPlanBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: radius.control,
        backgroundColor: colors.primaryLight,
    },
    addPlanText: {fontSize: 12, fontWeight: '700', color: colors.primary},
    recSection: {gap: spacing.sm, marginTop: spacing.xs},
    viewAll: {color: colors.primary, fontWeight: '700'},
    flex: {flex: 1},
    pressed: {opacity: 0.72},
});
