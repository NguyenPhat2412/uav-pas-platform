import React, {useMemo, useState} from 'react';
import {Alert, Image, Pressable, StyleSheet, View} from 'react-native';
import {Stack, useLocalSearchParams, useRouter} from 'expo-router';
import {Polygon} from 'react-native-maps';
import {SafeMapView} from '@/components/map/SafeMapView';
import {
    CalendarClock, ChevronRight, Compass, Edit3, Layers, MapPin, Pause, Play, Plus, Radar, Trash2, XCircle,
} from 'lucide-react-native';
import {HeaderIconButton} from '@/components/layout/AppHeader';
import {resolveProjectCoverSource} from '@/components/marketplace/catalog/listing-cover';
import {MissionRow} from '@/components/mission/MissionBits';
import {
    AppText, Badge, Button, Card, EmptyState, ErrorState, LoadingState, Screen, SectionTitle,
} from '@/components/ui';
import {useMissionList} from '@/hooks/useCustomerMissions';
import {useProjectDetail, useProjectMutations, useProjectSubscriptions} from '@/hooks/useProjects';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {extractActionableError, formatVndCompact} from '@/shared/forms/marketplace-forms';
import type {ProjectScheduleType, ProjectSubscriptionStatus} from '@/shared/types/project.types';
import {cleanEntityName} from '@/utils/clean-text';
import {parseGeoJsonPolygonCoordinates} from '@/utils/map-shapes';
import {airspaceMapTone, colors, radius, spacing} from '@/styles/tokens';

function scheduleLabel(type: ProjectScheduleType, t: (key: string) => string): string {
    if (type === 'WEEKLY') return t('mobile.overnight.scheduleWeekly');
    if (type === 'MONTHLY') return t('mobile.overnight.scheduleMonthly');
    return t('mobile.overnight.scheduleOnce');
}

function statusBadgeTone(status: ProjectSubscriptionStatus, t: (key: string) => string) {
    if (status === 'PAUSED') {
        return {label: t('mobile.overnight.subPaused'), bg: colors.slateLight, fg: colors.textSecondary};
    }
    if (status === 'ENDED') {
        return {label: t('mobile.overnight.subEnded'), bg: colors.slateLight, fg: colors.slateDark};
    }
    return {label: t('mobile.overnight.subActive'), bg: colors.primaryLight, fg: colors.primary};
}

/**
 * Rich Visual Project Detail Screen (`GET /api/v1/projects/{id}` + subscriptions + orders):
 * displays live MapView polygon or editorial hero cover, subscription thumbnails, and safe delete footer.
 */
export function ProjectDetailScreen() {
    const {t, formatDate} = useI18n();
    const toast = useToast();
    const router = useRouter();
    const {id} = useLocalSearchParams<{ id: string }>();
    const projectId = Number(id);
    const validProjectId = Number.isSafeInteger(projectId) && projectId > 0;

    const detail = useProjectDetail(validProjectId ? projectId : 0);
    const subsQuery = useProjectSubscriptions(validProjectId ? projectId : 0);
    const ordersQuery = useMissionList(undefined, '', {projectId: validProjectId ? projectId : undefined});
    const mutations = useProjectMutations();
    const [pullRefreshing, setPullRefreshing] = useState(false);

    const orders = useMemo(() => {
        const all = ordersQuery.data?.pages.flatMap(page => page.content) ?? [];
        return all.filter(m => m.projectId == null || m.projectId === projectId);
    }, [ordersQuery.data, projectId]);

    const polygon = useMemo(
        () => parseGeoJsonPolygonCoordinates(detail.data?.areaGeoJson),
        [detail.data?.areaGeoJson],
    );

    const handleRefresh = async () => {
        setPullRefreshing(true);
        try {
            await Promise.all([detail.refetch(), subsQuery.refetch(), ordersQuery.refetch()]);
        } finally {
            setPullRefreshing(false);
        }
    };

    const confirmDelete = () => {
        Alert.alert(t('mobile.overnight.deleteProjectAction'), t('mobile.overnight.deleteProjectConfirm'), [
            {text: t('common.cancel'), style: 'cancel'},
            {
                text: t('mobile.overnight.deleteProjectAction'),
                style: 'destructive',
                onPress: () => {
                    mutations.deleteProject.mutate(projectId, {
                        onSuccess: () => {
                            toast.show(t('mobile.overnight.projectDeletedToast'), 'info');
                            router.back();
                        },
                        onError: err =>
                            toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
                    });
                },
            },
        ]);
    };

    if (!validProjectId) {
        return <Screen><ErrorState message={t('mobile.sync.invalidLinkError')} retryLabel={t('mobile.sync.goBackBtn')} onRetry={() => router.back()}/></Screen>;
    }
    if (detail.isLoading) {
        return <Screen><LoadingState label={t('mobile.overnight.projectsLoading')}/></Screen>;
    }
    if (detail.isError || !detail.data) {
        return <Screen><ErrorState message={t('mobile.overnight.projectDetailLoadError')} retryLabel={t('common.retry')} onRetry={() => void detail.refetch()}/></Screen>;
    }

    const project = detail.data;
    const subs = subsQuery.data ?? [];
    const cleanName = cleanEntityName(project.name);
    const heroCover = resolveProjectCoverSource(cleanName, project.province);

    return (
        <Screen
            onRefresh={() => void handleRefresh()}
            refreshing={pullRefreshing}>
            <Stack.Screen
                options={{
                    title: cleanName,
                    headerRight: () => (
                        <HeaderIconButton
                            icon={Edit3}
                            label={t('mobile.overnight.editProjectAction')}
                            onPress={() =>
                                router.push({
                                    pathname: '/customer/projects/[id]/edit',
                                    params: {id: String(project.id)},
                                })
                            }
                        />
                    ),
                }}
            />

            <Card style={styles.heroCard}>
                {polygon.length >= 3 ? (
                    <View style={styles.mapFrame}>
                        <SafeMapView
                            style={StyleSheet.absoluteFill}
                            pointerEvents="none"
                            scrollEnabled={false}
                            zoomEnabled={false}
                            initialRegion={{
                                latitude: polygon[0].latitude,
                                longitude: polygon[0].longitude,
                                latitudeDelta: 0.032,
                                longitudeDelta: 0.032,
                            }}>
                            <Polygon
                                coordinates={polygon}
                                strokeColor={airspaceMapTone.CORRIDOR.stroke}
                                fillColor={airspaceMapTone.CORRIDOR.fill}
                                strokeWidth={1.5}
                            />
                        </SafeMapView>
                        <View style={styles.zonePill}>
                            <Radar size={12} color={colors.white} strokeWidth={1.5}/>
                            <AppText variant="caption" style={styles.zonePillText}>
                                {t('mobile.shop.projectZoneBadge')}
                            </AppText>
                        </View>
                    </View>
                ) : (
                    <Image source={heroCover} style={styles.heroImg} resizeMode="cover" accessibilityLabel={cleanName}/>
                )}

                <View style={styles.heroBody}>
                    <AppText variant="heading" numberOfLines={2}>
                        {cleanName}
                    </AppText>
                    <View style={styles.metaRow}>
                        <MapPin size={14} color={colors.primary} strokeWidth={1.5}/>
                        <AppText variant="caption" numberOfLines={1}>
                            {project.province}
                        </AppText>
                    </View>
                    {project.note ? <AppText variant="small">{project.note}</AppText> : null}
                    <Button
                        size="sm"
                        icon={Plus}
                        label={t('mobile.overnight.subscribeForProjectBtn')}
                        onPress={() => router.navigate('/customer/services')}
                    />
                </View>
            </Card>

            <SectionTitle title={t('mobile.overnight.subscriptionsTitle')}/>
            {subsQuery.isLoading ? (
                <LoadingState/>
            ) : subsQuery.isError ? (
                <ErrorState
                    message={t('services.loadError')}
                    retryLabel={t('common.retry')}
                    onRetry={() => void subsQuery.refetch()}
                />
            ) : subs.length === 0 ? (
                <EmptyState
                    icon={Layers}
                    message={t('mobile.overnight.subscriptionsEmpty')}
                    action={
                        <Button
                            size="sm"
                            icon={Compass}
                            label={t('mobile.overnight.orderExploreCta')}
                            onPress={() => router.navigate('/customer/services')}
                        />
                    }
                />
            ) : (
                subs.map(sub => {
                    const tone = statusBadgeTone(sub.status, t);
                    const isPaused = sub.status === 'PAUSED';
                    const subTitle = cleanEntityName(sub.listingTitle) || `#${sub.listingId}`;
                    const openSubListing = sub.listingSlug
                        ? () => router.push({pathname: '/customer/marketplace/[slug]', params: {slug: sub.listingSlug!}})
                        : undefined;
                    return (
                        <Card key={sub.id} style={styles.subCard}>
                            <Pressable
                                disabled={!openSubListing}
                                accessibilityRole={openSubListing ? 'button' : undefined}
                                accessibilityLabel={subTitle}
                                onPress={openSubListing}
                                style={({pressed}) => [styles.subTop, openSubListing && pressed && styles.pressed]}>
                                <Image source={resolveProjectCoverSource(subTitle, project.province)} style={styles.subThumb} resizeMode="cover" accessibilityLabel={subTitle}/>
                                <View style={styles.flex}>
                                    <View style={styles.rowBetween}>
                                        <Badge label={scheduleLabel(sub.scheduleType, t)} background={colors.slateLight} color={colors.slateDark}/>
                                        <Badge label={tone.label} background={tone.bg} color={tone.fg}/>
                                    </View>
                                    <View style={styles.subTitleRow}>
                                        <AppText variant="title" numberOfLines={2} style={[styles.subTitle, styles.flex]}>{subTitle}</AppText>
                                        {openSubListing ? <ChevronRight size={17} color={colors.muted} strokeWidth={1.5}/> : null}
                                    </View>
                                    <View style={styles.metaRow}>
                                        <CalendarClock size={12} color={colors.slate} strokeWidth={1.5}/>
                                        <AppText variant="caption" numberOfLines={1}>{formatDate(sub.startDate, {dateStyle: 'medium'})}</AppText>
                                    </View>
                                    {sub.estimatedTotalVnd != null ? (
                                        <AppText variant="title" style={styles.price} numberOfLines={1}>{formatVndCompact(sub.estimatedTotalVnd)}</AppText>
                                    ) : null}
                                </View>
                            </Pressable>
                            {sub.status !== 'ENDED' ? (
                                <View style={styles.actionRow}>
                                    <Button
                                        size="sm"
                                        tone="secondary"
                                        icon={isPaused ? Play : Pause}
                                        loading={mutations.updateSubscription.isPending && mutations.updateSubscription.variables?.subId === sub.id}
                                        label={isPaused ? t('mobile.overnight.resumeSubBtn') : t('mobile.overnight.pauseSubBtn')}
                                        onPress={() => mutations.updateSubscription.mutate({projectId, subId: sub.id, payload: {status: isPaused ? 'ACTIVE' : 'PAUSED'}}, {
                                            onSuccess: () => toast.show(t('mobile.overnight.subUpdatedToast'), 'success'),
                                            onError: err => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
                                        })}
                                        style={styles.flex}
                                    />
                                    <Button
                                        size="sm"
                                        tone="ghost"
                                        icon={XCircle}
                                        loading={mutations.cancelSubscription.isPending && mutations.cancelSubscription.variables?.subId === sub.id}
                                        label={t('mobile.overnight.cancelSubBtn')}
                                        onPress={() => Alert.alert(t('mobile.sync.cancelSubConfirmTitle'), t('mobile.sync.cancelSubConfirmBody'), [
                                            {text: t('common.cancel'), style: 'cancel'},
                                            {text: t('mobile.overnight.cancelSubBtn'), style: 'destructive', onPress: () => mutations.cancelSubscription.mutate({projectId, subId: sub.id}, {
                                                onSuccess: () => toast.show(t('mobile.overnight.subCancelledToast'), 'info'),
                                                onError: err => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
                                            })},
                                        ])}
                                    />
                                </View>
                            ) : null}
                        </Card>
                    );
                })
            )}

            <SectionTitle title={t('mobile.overnight.navOrders')}/>
            {ordersQuery.isLoading ? (
                <LoadingState/>
            ) : orders.length === 0 ? (
                <EmptyState
                    icon={Compass}
                    message={t('mobile.overnight.orderEmpty')}
                    action={
                        <Button
                            size="sm"
                            icon={Compass}
                            label={t('mobile.overnight.orderExploreCta')}
                            onPress={() => router.navigate('/customer/services')}
                        />
                    }
                />
            ) : (
                orders.map(order => (
                    <MissionRow
                        key={order.id}
                        mission={order}
                        onPress={() =>
                            router.push({
                                pathname: '/customer/mission/[id]',
                                params: {id: String(order.id)},
                            })
                        }
                    />
                ))
            )}

            <Button
                size="sm"
                tone="ghost"
                icon={Trash2}
                loading={mutations.deleteProject.isPending}
                label={t('mobile.overnight.deleteProjectAction')}
                onPress={confirmDelete}
            />
        </Screen>
    );
}

const styles = StyleSheet.create({
    heroCard: {padding: 0, overflow: 'hidden', gap: 0},
    mapFrame: {height: 170, backgroundColor: colors.slateLight},
    heroImg: {width: '100%', height: 164, backgroundColor: colors.slateLight},
    zonePill: {position: 'absolute', right: spacing.sm, top: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.control, backgroundColor: colors.overlayPill},
    zonePillText: {color: colors.white, fontWeight: '600', fontSize: 11},
    heroBody: {padding: spacing.lg, gap: spacing.sm},
    metaRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    subCard: {padding: spacing.md, gap: spacing.sm},
    subTop: {flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start'},
    subThumb: {width: 72, height: 72, borderRadius: radius.control, backgroundColor: colors.slateLight},
    subTitle: {marginTop: spacing.xs, fontSize: 15, lineHeight: 20},
    subTitleRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    rowBetween: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs},
    price: {color: colors.primary, fontWeight: '600', marginTop: spacing.xxs},
    actionRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    flex: {flex: 1},
    pressed: {opacity: 0.75},
});
