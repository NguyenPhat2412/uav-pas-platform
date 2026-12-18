import React, {useMemo, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {usePathname, useRouter} from 'expo-router';
import {CheckCircle2, ChevronRight, ClipboardList, Layers} from 'lucide-react-native';
import {ProviderOrderAssignBox} from '@/components/marketplace/provider/ProviderOrderAssignBox';
import {ProviderOrderRespondBox} from '@/components/marketplace/provider/ProviderOrderRespondBox';
import {ProviderRfqBiddingList} from '@/components/marketplace/provider/ProviderRfqBiddingList';
import {MissionStatusBadge} from '@/components/mission/MissionBits';
import {
    AppText,
    Badge,
    Button,
    Card,
    ChipGroup,
    EmptyState,
    ErrorState,
    LoadingState,
    Screen,
    TextField,
} from '@/components/ui';
import {
    useMyProviderBids,
    useMyProviderFleet,
    useMyProviderPilots,
    useOpenRfqs,
    useProviderOrders,
    useProviderStudioMutations,
} from '@/hooks/useProviderStudio';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {
    extractActionableError,
    formatVndCompact,
    providerOrderStatusLabel,
} from '@/shared/forms/marketplace-forms';
import {cleanEntityName, formatProviderConflictError, isHttpConflict} from '@/utils/clean-text';
import {colors, spacing} from '@/styles/tokens';

type SellerOrderTab = 'DIRECT' | 'RFQ';
type SellerOrderFilter = 'ALL' | 'PENDING' | 'ACTIVE' | 'DONE';
const TERMINAL_STATUSES = ['COMPLETED', 'DELIVERED', 'REVIEWED', 'CANCELLED', 'FAILED', 'REJECTED'];
const STARTABLE_STATUSES = ['CONFIRMED', 'RESOURCE_RESERVED', 'READY'];

/**
 * Partner Studio Assigned Orders + Open RFQ Bidding Screen with Shopee Seller status filters
 * and 409 conflict self-healing.
 */
export function ProviderOrdersScreen() {
    const {t, formatDate} = useI18n();
    const pathname = usePathname();
    const isOpsPortal = pathname.startsWith('/operations');
    const toast = useToast();
    const router = useRouter();
    const {rfqEnabled, requireEscrowBeforeStart} = useSiteInfo();
    const ordersQuery = useProviderOrders();
    const fleetQuery = useMyProviderFleet();
    const pilotsQuery = useMyProviderPilots();
    const rfqsQuery = useOpenRfqs();
    const myBidsQuery = useMyProviderBids();
    const mutations = useProviderStudioMutations();

    const [mode, setMode] = useState<SellerOrderTab>('DIRECT');
    const [filter, setFilter] = useState<SellerOrderFilter>('ALL');
    const [pullRefreshing, setPullRefreshing] = useState(false);
    const [notes, setNotes] = useState<Record<number, string>>({});
    const [noteErrors, setNoteErrors] = useState<Record<number, string>>({});

    const orders = useMemo(() => ordersQuery.data ?? [], [ordersQuery.data]);
    const uavs = fleetQuery.data?.uavs ?? [];
    const pilots = pilotsQuery.data ?? [];

    const visibleOrders = useMemo(() => {
        if (filter === 'PENDING') {
            return orders.filter(
                o =>
                    o.providerResponseStatus === 'PENDING_PROVIDER' &&
                    o.status !== 'DRAFT' &&
                    !TERMINAL_STATUSES.includes(o.status),
            );
        }
        if (filter === 'ACTIVE') {
            return orders.filter(
                o => o.providerResponseStatus === 'ACCEPTED' && !TERMINAL_STATUSES.includes(o.status),
            );
        }
        if (filter === 'DONE') {
            return orders.filter(o => TERMINAL_STATUSES.includes(o.status));
        }
        return orders;
    }, [filter, orders]);

    const handleRefresh = async () => {
        setPullRefreshing(true);
        try {
            await Promise.all([ordersQuery.refetch(), fleetQuery.refetch(), pilotsQuery.refetch(), rfqsQuery.refetch(), myBidsQuery.refetch()]);
        } finally {
            setPullRefreshing(false);
        }
    };

    const showErr = (err: unknown) => {
        toast.show(formatProviderConflictError(err, t), 'error');
        if (isHttpConflict(err)) void handleRefresh();
    };

    const showRespondErr = (err: unknown) => {
        toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error');
        if (isHttpConflict(err)) void handleRefresh();
    };

    const handleComplete = (orderId: number, note: string) => {
        const trimmed = note.trim();
        if (!trimmed) {
            const msg = t('mobile.sync.completionNoteRequired');
            setNoteErrors(prev => ({...prev, [orderId]: msg}));
            toast.show(msg, 'error');
            return;
        }
        setNoteErrors(prev => ({...prev, [orderId]: ''}));
        mutations.completeOrder.mutate(
            {missionId: orderId, payload: {completionNote: trimmed}},
            {
                onSuccess: () => toast.show(t('mobile.provider.orderCompletedToast'), 'success'),
                onError: showErr,
            },
        );
    };

    return (
        <Screen onRefresh={() => void handleRefresh()} refreshing={pullRefreshing}>
            {rfqEnabled ? (
                <ChipGroup<SellerOrderTab> value={mode} onChange={setMode} options={[
                    {value: 'DIRECT', label: t('mobile.sync.ordersTabDirect')},
                    {value: 'RFQ', label: t('mobile.sync.ordersTabRfq')},
                ]}/>
            ) : null}

            {rfqEnabled && mode === 'RFQ' ? (
                <ProviderRfqBiddingList
                    rfqs={rfqsQuery.data ?? []}
                    myBids={myBidsQuery.data ?? []}
                    isPending={rfqsQuery.isPending && !rfqsQuery.data}
                    submitting={mutations.submitBid.isPending}
                    rfqEnabled={rfqEnabled}
                    onSubmitBid={(missionId, payload, onDone) =>
                        mutations.submitBid.mutate(
                            {missionId, payload},
                            {
                                onSuccess: () => {
                                    toast.show(t('mobile.provider.bidSentToast'), 'success');
                                    onDone();
                                },
                                onError: err => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
                            },
                        )
                    }
                />
            ) : (
                <>
                    <ChipGroup<SellerOrderFilter>
                        value={filter}
                        onChange={setFilter}
                        options={[
                            {value: 'ALL', label: t('mobile.shop.providerOrderFilterAll')},
                            {value: 'PENDING', label: t('mobile.shop.providerOrderFilterPending')},
                            {value: 'ACTIVE', label: t('mobile.shop.providerOrderFilterActive')},
                            {value: 'DONE', label: t('mobile.shop.providerOrderFilterDone')},
                        ]}
                    />

                    {ordersQuery.isPending && !orders.length ? (
                        <LoadingState/>
                    ) : ordersQuery.isError && !orders.length ? (
                        <ErrorState
                            message={t('missions.loadError')}
                            retryLabel={t('common.retry')}
                            onRetry={() => void ordersQuery.refetch()}
                        />
                    ) : visibleOrders.length === 0 ? (
                        <EmptyState
                            icon={ClipboardList}
                            message={t('mobile.provider.noOrders')}
                            action={
                                !isOpsPortal ? (
                                    <Button
                                        size="sm"
                                        icon={Layers}
                                        label={t('mobile.provider.menuListings')}
                                        onPress={() => router.push('/customer/provider/listings')}
                                    />
                                ) : undefined
                            }
                        />
                    ) : (
                        visibleOrders.map(order => {
                            const note = notes[order.id] ?? '';
                            const pending =
                                order.providerResponseStatus === 'PENDING_PROVIDER' &&
                                order.status !== 'DRAFT' &&
                                !TERMINAL_STATUSES.includes(order.status);
                            const canStart =
                                order.providerResponseStatus === 'ACCEPTED' &&
                                STARTABLE_STATUSES.includes(order.status);
                            const inProgress = order.status === 'IN_PROGRESS';

                            const openOrderDetail = () =>
                                router.push({
                                    pathname: isOpsPortal ? '/operations/mission/[id]' : '/customer/mission/[id]',
                                    params: {id: String(order.id)},
                                });

                            return (
                                <Card key={order.id}>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel={`${order.code} ${cleanEntityName(order.title)}`}
                                        onPress={openOrderDetail}
                                        style={({pressed}) => [styles.orderHeaderTap, pressed && styles.pressed]}>
                                        <View style={styles.rowBetween}>
                                            <AppText variant="caption" style={styles.bold}>{order.code}</AppText>
                                            <MissionStatusBadge status={order.status}/>
                                        </View>
                                        <View style={styles.rowBetween}>
                                            <AppText variant="title" numberOfLines={2} style={styles.flex}>
                                                {cleanEntityName(order.title)}
                                            </AppText>
                                            <ChevronRight size={18} color={colors.muted} strokeWidth={1.5}/>
                                        </View>
                                        <AppText variant="caption" numberOfLines={1}>
                                            {cleanEntityName(order.locationName)} ·{' '}
                                            {formatDate(order.startTime, {dateStyle: 'medium', timeStyle: 'short'})}
                                        </AppText>
                                        <View style={styles.rowBetween}>
                                            <Badge
                                                label={providerOrderStatusLabel(order.providerResponseStatus)}
                                                background={colors.primaryLight}
                                                color={colors.primary}
                                            />
                                            {order.quotedSubtotalVnd != null ? (
                                                <AppText variant="title" style={styles.price} numberOfLines={1}>
                                                    {formatVndCompact(order.quotedSubtotalVnd)}
                                                </AppText>
                                            ) : null}
                                        </View>
                                        <AppText variant="caption" style={styles.viewDetailHint}>
                                            {t('mobile.provider.viewOrderDetailBtn')}
                                        </AppText>
                                    </Pressable>

                                    {pending ? (
                                        <ProviderOrderRespondBox
                                            uavs={uavs}
                                            pilots={pilots}
                                            responding={
                                                mutations.respondToOrder.isPending &&
                                                mutations.respondToOrder.variables?.missionId === order.id
                                            }
                                            onRespond={payload =>
                                                mutations.respondToOrder.mutate(
                                                    {missionId: order.id, payload},
                                                    {
                                                        onSuccess: () =>
                                                            toast.show(
                                                                payload.accept
                                                                    ? t('mobile.provider.orderAcceptedToast')
                                                                    : t('mobile.sync.orderDeclinedToast'),
                                                                payload.accept ? 'success' : 'info',
                                                            ),
                                                        onError: showRespondErr,
                                                    },
                                                )
                                            }
                                        />
                                    ) : canStart ? (
                                        <View style={styles.actionStack}>
                                            {requireEscrowBeforeStart && order.billingStatus !== 'PAID' ? (
                                                <AppText variant="caption" style={styles.escrowHint}>
                                                    {t('mobile.sync.escrowRequiredHint')}
                                                </AppText>
                                            ) : null}
                                            <ProviderOrderAssignBox
                                                uavs={uavs}
                                                pilots={pilots}
                                                currentUavId={order.uavId}
                                                currentPilotUserId={order.operatorId}
                                                assigning={
                                                    mutations.assignOrder.isPending &&
                                                    mutations.assignOrder.variables?.missionId === order.id
                                                }
                                                starting={
                                                    mutations.startOrder.isPending &&
                                                    mutations.startOrder.variables === order.id
                                                }
                                                onAssign={({pilotId, uavId}) =>
                                                    mutations.assignOrder.mutate(
                                                        {missionId: order.id, payload: {pilotId, uavId}},
                                                        {
                                                            onSuccess: () => toast.show(t('mobile.overnight.orderAssignedToast'), 'success'),
                                                            onError: showErr,
                                                        },
                                                    )
                                                }
                                                onStart={() =>
                                                    mutations.startOrder.mutate(order.id, {
                                                        onSuccess: () => toast.show(t('mobile.provider.flightStartedToast'), 'success'),
                                                        onError: showErr,
                                                    })
                                                }
                                            />
                                        </View>
                                    ) : inProgress ? (
                                        <View style={styles.actionStack}>
                                            <TextField
                                                label={t('mobile.provider.completionNoteLabel')} required
                                                value={note}
                                                error={noteErrors[order.id]}
                                                onChangeText={val => {
                                                    setNotes(prev => ({...prev, [order.id]: val}));
                                                    if (noteErrors[order.id]) {
                                                        setNoteErrors(prev => ({...prev, [order.id]: ''}));
                                                    }
                                                }}
                                            />
                                            <Button
                                                size="sm"
                                                icon={CheckCircle2}
                                                loading={
                                                    mutations.completeOrder.isPending &&
                                                    mutations.completeOrder.variables?.missionId === order.id
                                                }
                                                label={t('mobile.provider.completeOrderBtn')}
                                                onPress={() => handleComplete(order.id, note)}
                                            />
                                        </View>
                                    ) : null}
                                </Card>
                            );
                        })
                    )}
                </>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    rowBetween: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm},
    actionStack: {gap: spacing.xs, paddingTop: spacing.xs},
    bold: {fontWeight: '600', color: colors.text},
    price: {color: colors.primary, fontWeight: '600'},
    flex: {flex: 1},
    orderHeaderTap: {gap: spacing.xs},
    viewDetailHint: {color: colors.primary, fontWeight: '600'},
    escrowHint: {color: colors.warning, fontWeight: '600'},
    pressed: {opacity: 0.75},
});
