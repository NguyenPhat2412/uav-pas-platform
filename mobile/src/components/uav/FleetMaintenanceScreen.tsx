import React, {useMemo, useState} from 'react';
import {Platform, RefreshControl, ScrollView, StyleSheet, View} from 'react-native';
import {Stack, useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Bell, Cpu, History, Radio, Wrench} from 'lucide-react-native';
import {AppText, Card, ChipGroup, CONTENT_WIDTH, EmptyState, ErrorState, LoadingState, SectionTitle} from '@/components/ui';
import {HeaderIconButton} from '@/components/layout/AppHeader';
import {AppBackground} from '@/components/layout/AppBackground';
import {FleetStationCard, FleetUavCard, RepairOrderCard} from '@/components/uav/FleetAssetCards';
import {SimulationRunLogCard, SimulationSessionCard} from '@/components/uav/FleetSimulationCards';
import {MobileUav3DViewerCard} from '@/components/uav/MobileUav3DViewerCard';
import {MobileUavHealthAnalyticsCard} from '@/components/uav/MobileUavHealthAnalyticsCard';
import {useNotifications} from '@/hooks/useNotifications';
import {useSimulationActions, useSimulationRuns, useSimulations} from '@/hooks/useSimulation';
import {useFleetOverview, useMaintenanceOrderActions, useMaintenanceOrders} from '@/hooks/useFleetAndMaintenance';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {buildMaintenanceCompletionPayload} from '@/forms/field-report-form';
import {missionFormError} from '@/shared/forms/mission-form';
import type {UavHealthProfile} from '@/shared/types/telemetry.types';
import {colors, radius, spacing} from '@/styles/tokens';

type FleetTab = 'uavs' | 'stations' | 'maintenance' | 'simulation';
type OrderFilter = '' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';

export function FleetMaintenanceScreen() {
    const {t} = useI18n();
    const {can} = useAuth();
    const toast = useToast();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const {unreadCount} = useNotifications();

    const [tab, setTab] = useState<FleetTab>('uavs');
    const [orderFilter, setOrderFilter] = useState<OrderFilter>('');
    const [selectedProfile, setSelectedProfile] = useState<UavHealthProfile | null>(null);
    const [selectedUavId, setSelectedUavId] = useState<number | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    const {overview, telemetry, telemetryByUavId} = useFleetOverview();
    const ordersQuery = useMaintenanceOrders(orderFilter);
    const orderActions = useMaintenanceOrderActions();
    const simulationsQuery = useSimulations(tab === 'simulation');
    const simulationRunsQuery = useSimulationRuns(undefined, tab === 'simulation');
    const simulationActions = useSimulationActions();
    const canFlySim = can('UAV_UPDATE');
    const simBusy =
        simulationActions.command.isPending ||
        simulationActions.stop.isPending ||
        simulationActions.rehearseMission.isPending;

    const uavs = useMemo(() => overview.data?.uavs ?? [], [overview.data?.uavs]);
    const stations = overview.data?.stations ?? [];
    const orders = ordersQuery.data?.content ?? [];
    const activeSimulations = simulationsQuery.data ?? [];
    const simulationRuns = simulationRunsQuery.data ?? [];

    const fleetStats = useMemo(() => {
        let available = 0;
        let active = 0;
        let maintenance = 0;
        for (const uav of uavs) {
            if (uav.status === 'AVAILABLE') available += 1;
            else if (uav.status === 'IN_USE' || uav.status === 'ASSIGNED') active += 1;
            else if (uav.status === 'MAINTENANCE') maintenance += 1;
        }
        return {total: uavs.length, available, active, maintenance};
    }, [uavs]);

    const showError = (error: unknown) => toast.show(missionFormError(error, t), 'error');

    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            if (tab === 'maintenance') {
                await ordersQuery.refetch();
            } else if (tab === 'simulation') {
                await Promise.all([simulationsQuery.refetch(), simulationRunsQuery.refetch()]);
            } else {
                await Promise.all([overview.refetch(), telemetry.refetch()]);
            }
        } finally {
            setRefreshing(false);
        }
    };

    const selectedUav = useMemo(
        () => uavs.find(item => item.id === (selectedUavId ?? selectedProfile?.uavId)) ?? uavs[0],
        [selectedProfile?.uavId, selectedUavId, uavs],
    );
    const activeUavId = selectedUavId ?? selectedProfile?.uavId ?? selectedUav?.id;
    const activeSample = activeUavId != null ? telemetryByUavId.get(activeUavId) : undefined;
    const viewerTarget = selectedUavId != null ? selectedUav : (selectedProfile ?? uavs[0]);
    const viewerCard = viewerTarget ? (
        <MobileUav3DViewerCard
            key={`uav-3d-${activeUavId ?? 'default'}`}
            serialNumber={viewerTarget.serialNumber}
            modelName={viewerTarget.model}
            airframeClass={selectedProfile?.uavId === activeUavId ? selectedProfile.airframeClass : 'QUADCOPTER_RTK'}
            altitudeM={activeSample?.altitudeAglMeters ?? 0}
            speedMps={activeSample?.groundSpeedMs ?? 0}
            batteryPct={activeSample?.batteryPct ?? (selectedProfile?.uavId === activeUavId ? selectedProfile.batteryStateOfHealthPct : 0) ?? 0}
            yawDeg={activeSample?.headingDeg ?? 0}
        />
    ) : null;

    return (
        <View style={styles.screen}>
            <AppBackground/>
            <Stack.Screen
                options={{
                    headerRight: () => (
                        <HeaderIconButton
                            icon={Bell}
                            label={t('nav.notifications')}
                            count={unreadCount}
                            onPress={() => router.push('/operations/notifications')}
                        />
                    ),
                }}
            />

            <ScrollView
                contentInsetAdjustmentBehavior="automatic"
                automaticallyAdjustsScrollIndicatorInsets
                directionalLockEnabled
                alwaysBounceHorizontal={false}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[styles.content, {paddingBottom: insets.bottom + (Platform.OS === 'android' ? 140 : 88)}]}
                keyboardShouldPersistTaps="handled"
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void handleRefresh()} tintColor={colors.primary}/>}>
                <ChipGroup<FleetTab>
                    value={tab}
                    onChange={setTab}
                    options={[
                        {value: 'uavs', label: t('mobile.ops.fleet.tabs.uavs')},
                        {value: 'stations', label: t('mobile.ops.fleet.tabs.stations')},
                        {value: 'maintenance', label: t('mobile.ops.fleet.tabs.maintenance')},
                        ...(can('UAV_VIEW') ? [{value: 'simulation' as const, label: t('operationsNav.simulation')}] : []),
                    ]}
                />

                {tab === 'uavs' && (
                    <>
                        <Card style={styles.summaryCard}>
                            <SectionTitle title={t('mobile.ops.fleet.summaryTitle')}/>
                            <View style={styles.summaryGrid}>
                                {([
                                    ['total', fleetStats.total],
                                    ['available', fleetStats.available],
                                    ['active', fleetStats.active],
                                    ['maintenance', fleetStats.maintenance],
                                ] as const).map(([key, count]) => (
                                    <View key={key} style={styles.summaryCell}>
                                        <AppText variant="title" style={styles.summaryValue}>{count}</AppText>
                                        <AppText variant="caption">{t(`mobile.ops.fleet.stats.${key}`)}</AppText>
                                    </View>
                                ))}
                            </View>
                        </Card>

                        {uavs.length > 0 ? <AppText variant="caption" style={styles.tapHint}>{t('mobile.ops.fleet.tapUavHint')}</AppText> : null}
                        {selectedUavId != null ? viewerCard : null}

                        {overview.isPending ? (
                            <LoadingState label={t('mobile.ops.fleet.loading')}/>
                        ) : overview.isError ? (
                            <ErrorState message={t('mobile.ops.fleet.loadError')} retryLabel={t('common.retry')} onRetry={() => void overview.refetch()}/>
                        ) : uavs.length === 0 ? (
                            <EmptyState icon={Cpu} message={t('mobile.ops.fleet.emptyUavs')}/>
                        ) : (
                            uavs.map(uav => (
                                <FleetUavCard
                                    key={uav.id}
                                    uav={uav}
                                    sample={telemetryByUavId.get(uav.id)}
                                    selected={activeUavId === uav.id}
                                    onSelect={() => setSelectedUavId(prev => (prev === uav.id ? null : uav.id))}
                                    onOpenMission={missionId => router.push({pathname: '/operations/mission/[id]', params: {id: String(missionId)}})}
                                />
                            ))
                        )}

                        {can('UAV_VIEW') && (
                            <MobileUavHealthAnalyticsCard
                                selectedUavId={activeUavId}
                                onSelectUav={profile => {
                                    setSelectedProfile(profile);
                                    setSelectedUavId(profile.uavId);
                                }}
                            />
                        )}

                        {selectedUavId == null ? viewerCard : null}
                    </>
                )}

                {tab === 'stations' && (
                    <>
                        {overview.isPending ? (
                            <LoadingState label={t('mobile.ops.fleet.loading')}/>
                        ) : overview.isError ? (
                            <ErrorState
                                message={t('mobile.ops.fleet.loadError')}
                                retryLabel={t('common.retry')}
                                onRetry={() => void overview.refetch()}
                            />
                        ) : stations.length === 0 ? (
                            <EmptyState icon={Radio} message={t('mobile.ops.fleet.emptyStations')}/>
                        ) : (
                            stations.map(station => <FleetStationCard key={station.id} station={station}/>)
                        )}
                    </>
                )}

                {tab === 'maintenance' && (
                    <>
                        {!can('UAV_MAINTENANCE_VIEW') ? (
                            <EmptyState icon={Wrench} message={t('mobile.ops.maintenance.noPermission')}/>
                        ) : (
                            <>
                                <ChipGroup<OrderFilter>
                                    value={orderFilter}
                                    onChange={setOrderFilter}
                                    options={[
                                        {value: '', label: t('mobile.ops.maintenance.filters.all')},
                                        {value: 'OPEN', label: t('mobile.ops.maintenance.status.OPEN')},
                                        {value: 'IN_PROGRESS', label: t('mobile.ops.maintenance.status.IN_PROGRESS')},
                                        {value: 'COMPLETED', label: t('mobile.ops.maintenance.status.COMPLETED')},
                                    ]}
                                />
                                {ordersQuery.isPending ? (
                                    <LoadingState label={t('mobile.ops.maintenance.loading')}/>
                                ) : ordersQuery.isError ? (
                                    <ErrorState
                                        message={t('mobile.ops.maintenance.loadError')}
                                        retryLabel={t('common.retry')}
                                        onRetry={() => void ordersQuery.refetch()}
                                    />
                                ) : orders.length === 0 ? (
                                    <EmptyState icon={Wrench} message={t('mobile.ops.maintenance.empty')}/>
                                ) : (
                                    orders.map(order => (
                                        <RepairOrderCard
                                            key={order.id}
                                            order={order}
                                            canUpdate={can('UAV_MAINTENANCE_UPDATE')}
                                            startLoading={orderActions.startOrder.isPending && orderActions.startOrder.variables?.orderId === order.id}
                                            completeLoading={orderActions.completeOrder.isPending && orderActions.completeOrder.variables?.orderId === order.id}
                                            onStart={() =>
                                                orderActions.startOrder.mutate(
                                                    {orderId: order.id, expectedVersion: order.version},
                                                    {
                                                        onSuccess: () =>
                                                            toast.show(t('mobile.ops.maintenance.startedToast'), 'success'),
                                                        onError: showError,
                                                    },
                                                )
                                            }
                                            onComplete={(notes, passed, onDone) => {
                                                const payload = buildMaintenanceCompletionPayload(order.version, notes, passed);
                                                orderActions.completeOrder.mutate(
                                                    {orderId: order.id, ...payload},
                                                    {
                                                        onSuccess: () => {
                                                            onDone();
                                                            toast.show(t('mobile.ops.maintenance.completedToast'), 'success');
                                                        },
                                                        onError: showError,
                                                    },
                                                );
                                            }}
                                        />
                                    ))
                                )}
                            </>
                        )}
                    </>
                )}

                {tab === 'simulation' && (
                    <>
                        <Card>
                            <SectionTitle title={t('simulation.running')}/>
                            <AppText variant="small">{t('simulation.subtitle')}</AppText>
                        </Card>

                        {simulationsQuery.isPending ? (
                            <LoadingState label={t('mobile.ops.fleet.loading')}/>
                        ) : simulationsQuery.isError ? (
                            <ErrorState message={missionFormError(simulationsQuery.error, t)} retryLabel={t('common.retry')} onRetry={() => void simulationsQuery.refetch()}/>
                        ) : activeSimulations.length > 0 ? (
                            activeSimulations.map(sim => (
                                <SimulationSessionCard
                                    key={sim.uavId}
                                    state={sim}
                                    canFly={canFlySim}
                                    busy={simBusy}
                                    onCommand={cmd =>
                                        simulationActions.command.mutate(
                                            {uavId: sim.uavId, command: cmd},
                                            {onError: showError},
                                        )
                                    }
                                    onStop={() =>
                                        simulationActions.stop.mutate(sim.uavId, {onError: showError})
                                    }
                                    onOpenMission={missionId =>
                                        router.push({pathname: '/operations/mission/[id]', params: {id: String(missionId)}})
                                    }
                                />
                            ))
                        ) : null}

                        <Card>
                            <SectionTitle title={t('simulation.history.title')}/>
                            {simulationRunsQuery.isPending ? (
                                <LoadingState label={t('mobile.ops.fleet.loading')}/>
                            ) : simulationRunsQuery.isError ? (
                                <ErrorState message={missionFormError(simulationRunsQuery.error, t)} retryLabel={t('common.retry')} onRetry={() => void simulationRunsQuery.refetch()}/>
                            ) : simulationRuns.length === 0 ? (
                                <EmptyState icon={History} message={t('simulation.history.empty')}/>
                            ) : null}
                        </Card>

                        {simulationRuns.slice(0, 10).map(run => (
                            <SimulationRunLogCard
                                key={run.id}
                                run={run}
                                onOpenMission={missionId =>
                                    router.push({pathname: '/operations/mission/[id]', params: {id: String(missionId)}})
                                }
                            />
                        ))}
                    </>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {flex: 1, backgroundColor: colors.canvas},
    content: {padding: spacing.lg, gap: spacing.md, flexGrow: 1, width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center'},
    summaryCard: {padding: spacing.lg, gap: spacing.sm},
    summaryGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm},
    summaryCell: {
        flexBasis: '46%', minWidth: 140, flexGrow: 1,
        backgroundColor: colors.slateLight, borderWidth: 1, borderColor: colors.border,
        borderRadius: radius.control, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, gap: spacing.xxs,
    },
    summaryValue: {color: colors.primary},
    tapHint: {color: colors.muted, paddingHorizontal: spacing.xxs},
});
