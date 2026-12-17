import React, {useCallback, useMemo, useState} from 'react';
import {Image, Pressable, StyleSheet, View} from 'react-native';
import {Stack, useFocusEffect, useRouter} from 'expo-router';
import {
    ChevronRight,
    Compass,
    FolderKanban,
    MapPin,
    Plus,
    Radar,
} from 'lucide-react-native';
import {GuestPromptCard} from '@/components/auth/GuestPromptCard';
import {HeaderIconButton} from '@/components/layout/AppHeader';
import {resolveProjectCoverSource} from '@/components/marketplace/catalog/listing-cover';
import {MarketplaceListingGrid} from '@/components/marketplace/catalog/MarketplaceListingGrid';
import {
    AppText,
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
 * Compact Visual Customer Projects Hub (`GET /api/v1/projects`) in strict 60-30-10 palette:
 * 3 KPI counters -> Search & Filter -> Scannable Photo Project Cards -> Suggested Packages.
 */
export function ProjectListScreen() {
    const {t} = useI18n();
    const {status} = useAuth();
    const router = useRouter();
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<ProjectFilter>('ALL');
    const [pullRefreshing, setPullRefreshing] = useState(false);
    const query = useProjectList(search);
    const {refetch: refetchProjects} = query;
    const listingsQuery = usePublicListings({sortBy: 'featured', size: 4});

    useFocusEffect(
        useCallback(() => {
            if (status === 'signed-in') void refetchProjects();
        }, [status, refetchProjects]),
    );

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
        if (filter === 'WITH_PLAN') return projects.filter(p => (p.activeSubscriptionCount ?? 0) > 0);
        if (filter === 'NEW') return projects.filter(p => (p.activeSubscriptionCount ?? 0) === 0);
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
                setPullRefreshing(true);
                void Promise.allSettled([query.refetch(), listingsQuery.refetch()]).finally(() => setPullRefreshing(false));
            }}
            refreshing={pullRefreshing}>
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

            <View style={styles.summaryStrip}>
                <ScaledText style={styles.summaryText} numberOfLines={1}>
                    <ScaledText style={styles.summaryStrong}>{totals.count}</ScaledText> {t('mobile.shop.projectStatsTotal').toLowerCase()}
                    {' · '}
                    <ScaledText style={styles.summaryPrimary}>{totals.subs}</ScaledText> {t('mobile.shop.projectStatsActive').toLowerCase()}
                    {' · '}
                    <ScaledText style={styles.summaryStrong}>{totals.orders}</ScaledText> {t('mobile.shop.projectStatsOrders').toLowerCase()}
                </ScaledText>
            </View>

            <View style={styles.controls}>
                {projects.length >= 4 || search.length > 0 ? (
                    <TextField
                        placeholder={t('common.search')}
                        value={search}
                        onChangeText={setSearch}
                        clearButtonMode="while-editing"
                    />
                ) : null}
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
                    const subsText = t('mobile.overnight.projectSubsCount', {count: project.activeSubscriptionCount ?? 0});
                    const ordersText = t('mobile.overnight.projectOrdersCount', {count: project.missionCount ?? 0});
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
                                    <Image source={cover} style={styles.thumb} resizeMode="cover" accessibilityLabel={cleanName}/>
                                    {project.areaGeoJson ? (
                                        <View style={styles.zoneDot}>
                                            <Radar size={10} color={colors.white} strokeWidth={1.5}/>
                                        </View>
                                    ) : null}
                                </View>
                                <View style={styles.flex}>
                                    <View style={styles.titleRow}>
                                        <AppText variant="title" numberOfLines={2} style={styles.title}>
                                            {cleanName}
                                        </AppText>
                                        <ChevronRight size={17} color={colors.muted} strokeWidth={1.5}/>
                                    </View>
                                    <View style={styles.metaRow}>
                                        <MapPin size={12} color={colors.muted} strokeWidth={1.5}/>
                                        <AppText variant="caption" numberOfLines={1} style={styles.flex}>
                                            {project.province}
                                        </AppText>
                                    </View>
                                    <View style={styles.bottomRow}>
                                        <ScaledText style={styles.countsText} numberOfLines={1}>
                                            {subsText} · {ordersText}
                                        </ScaledText>
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel={`${t('mobile.shop.projectAddServiceCta')} ${cleanName}`}
                                            onPress={() => router.navigate('/customer/services')}
                                            style={({pressed}) => [styles.addPill, pressed && styles.pressed]}>
                                            <Plus size={12} color={colors.primary} strokeWidth={1.5}/>
                                            <ScaledText style={styles.addPillText} numberOfLines={1}>
                                                {t('mobile.shop.projectAddServiceCta')}
                                            </ScaledText>
                                        </Pressable>
                                    </View>
                                </View>
                            </View>
                        </Card>
                    );
                })
            )}

            {projects.length === 0 && recommended.length > 0 ? (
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
    summaryStrip: {
        backgroundColor: colors.surface,
        borderRadius: radius.control,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs6 + 2,
    },
    summaryText: {fontSize: 12.5, color: colors.textSecondary, fontWeight: '500'},
    summaryStrong: {fontWeight: '600', color: colors.text},
    summaryPrimary: {fontWeight: '600', color: colors.primary},
    controls: {gap: spacing.sm},
    projectCard: {padding: spacing.sm + 2, gap: 0},
    cardMain: {flexDirection: 'row', gap: spacing.md, alignItems: 'center'},
    thumbWrap: {width: 74, height: 74, borderRadius: radius.control, overflow: 'hidden', backgroundColor: colors.slateLight},
    thumb: {width: '100%', height: '100%'},
    zoneDot: {position: 'absolute', bottom: 4, right: 4, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center'},
    titleRow: {flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs},
    title: {flex: 1, fontSize: 15, lineHeight: 20},
    metaRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xxs},
    bottomRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.xs6},
    countsText: {flex: 1, minWidth: 0, fontSize: 12, fontWeight: '600', color: colors.slateDark},
    addPill: {flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.control, backgroundColor: colors.primaryLight},
    addPillText: {fontSize: 11.5, fontWeight: '600', color: colors.primary},
    recSection: {gap: spacing.sm, marginTop: spacing.xs},
    viewAll: {color: colors.primary, fontWeight: '600'},
    flex: {flex: 1, minWidth: 0},
    pressed: {opacity: 0.72},
});
