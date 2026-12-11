import React, {useMemo, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {usePathname, useRouter} from 'expo-router';
import {
    CheckCircle2,
    ChevronRight,
    ClipboardList,
    Layers,
    Plane,
    ShieldCheck,
    XCircle,
} from 'lucide-react-native';
import {ProviderOrderAssignBox} from '@/components/marketplace/provider/ProviderOrderAssignBox';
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
import {GlassSelectField, type GlassOption} from '@/components/ui/GlassSelect';
import {
    useMyProviderFleet,
    useMyProviderPilots,
    useProviderOrders,
    useProviderStudioMutations,
} from '@/hooks/useProviderStudio';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {
    formatVndCompact,
    providerOrderStatusLabel,
} from '@/shared/forms/marketplace-forms';
import {
    cleanEntityName,
    formatProviderConflictError,
    isHttpConflict,
} from '@/utils/clean-text';
import {colors, radius, spacing} from '@/styles/tokens';

type SellerOrderFilter = 'ALL' | 'PENDING' | 'ACTIVE' | 'DONE';

/**
 * Partner Studio Assigned Orders Screen (`GET /api/v1/marketplace/provider/orders`)
 * with Shopee Seller status filter tabs and 409 conflict self-healing.
 */
export function ProviderOrdersScreen() {
    const {t, formatDate} = useI18n();
    const pathname = usePathname();
    const isOpsPortal = pathname.startsWith('/operations');
    const toast = useToast();
    const router = useRouter();
    const {requireEscrowBeforeStart} = useSiteInfo();
    const ordersQuery = useProviderOrders();
    const fleetQuery = useMyProviderFleet();
    const pilotsQuery = useMyProviderPilots();
    const mutations = useProviderStudioMutations();

    const [filter, setFilter] = useState<SellerOrderFilter>('ALL');
    const [pullRefreshing, setPullRefreshing] = useState(false);
    const [uavChoice, setUavChoice] = useState<Record<number, string>>({});
    const [notes, setNotes] = useState<Record<number, string>>({});

    const orders = useMemo(() => ordersQuery.data ?? [], [ordersQuery.data]);
    const uavs = fleetQuery.data?.uavs ?? [];
    const pilots = pilotsQuery.data ?? [];

    const visibleOrders = useMemo(() => {
        if (filter === 'PENDING') {
            return orders.filter(o => o.providerResponseStatus === 'PENDING_PROVIDER');
        }
        if (filter === 'ACTIVE') {
            return orders.filter(
                o =>
                    o.providerResponseStatus === 'ACCEPTED' &&
                    !['COMPLETED', 'DELIVERED', 'REVIEWED', 'CANCELLED', 'FAILED'].includes(o.status),
            );
        }
        if (filter === 'DONE') {
            return orders.filter(o =>
                ['COMPLETED', 'DELIVERED', 'REVIEWED', 'CANCELLED', 'FAILED'].includes(o.status),
            );
        }
        return orders;
    }, [filter, orders]);

    const uavOptions: GlassOption<string>[] = [
        {value: '', label: t('mobile.provider.autoUavOption'), icon: Plane},
        ...uavs.map(u => ({
            value: String(u.id),
            label: u.serialNumber,
            description: cleanEntityName(u.model),
            icon: Plane,
        })),
    ];

    const handleRefresh = async () => {
        setPullRefreshing(true);
        try {
            await Promise.all([ordersQuery.refetch(), fleetQuery.refetch(), pilotsQuery.refetch()]);
        } finally {
            setPullRefreshing(false);
        }
    };

    const showErr = (err: unknown) => {
        toast.show(formatProviderConflictError(err, t), 'error');
        if (isHttpConflict(err)) {
            void handleRefresh();
        }
    };

    return (
        <Screen onRefresh={() => void handleRefresh()} refreshing={pullRefreshing}>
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

            {requireEscrowBeforeStart && visibleOrders.length > 0 ? (
                <View style={styles.escrowHint}>
                    <ShieldCheck size={15} color={colors.primary}/>
                    <AppText variant="caption" style={styles.escrowText}>
                        {t('mobile.provider.escrowBeforeStartNotice')}
                    </AppText>
                </View>
            ) : null}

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
                        <Button
                            size="sm"
                            icon={Layers}
                            label={t('mobile.provider.menuListings')}
                            onPress={() => router.push('/customer/provider/listings')}
                        />
                    }
                />
            ) : (
                visibleOrders.map(order => {
                    const chosenUav = uavChoice[order.id] ?? '';
                    const note = notes[order.id] ?? '';
                    const pending = order.providerResponseStatus === 'PENDING_PROVIDER';
                    const canStart =
                        order.providerResponseStatus === 'ACCEPTED' &&
                        ['ACCEPTED', 'SCHEDULED', 'CONFIRMED', 'RESOURCE_RESERVED', 'READY'].includes(order.status);
                    const inProgress = order.status === 'IN_PROGRESS' || order.status === 'IN_FLIGHT';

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
                                    <AppText variant="caption" style={styles.bold}>
                                        {order.code}
                                    </AppText>
                                    <MissionStatusBadge status={order.status}/>
                                </View>
                                <View style={styles.rowBetween}>
                                    <AppText variant="title" numberOfLines={2} style={styles.flex}>
                                        {cleanEntityName(order.title)}
                                    </AppText>
                                    <ChevronRight size={18} color={colors.muted}/>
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
                                <View style={styles.actionStack}>
                                    <GlassSelectField<string>
                                        label={t('mobile.provider.assignUavLabel')} optional
                                        sheetTitle={t('mobile.provider.assignUavLabel')}
                                        value={chosenUav}
                                        options={uavOptions}
                                        onChange={val => setUavChoice(prev => ({...prev, [order.id]: val}))}
                                        showTriggerDescription
                                    />
                                    <TextField
                                        label={t('missionForm.notes')} optional
                                        placeholder={t('mobile.provider.orderNotePlaceholder')}
                                        value={note}
                                        onChangeText={val => setNotes(prev => ({...prev, [order.id]: val}))}
                                    />
                                    <View style={styles.row}>
                                        <Button
                                            size="sm"
                                            icon={CheckCircle2}
                                            style={styles.flex}
                                            loading={mutations.respondToOrder.isPending}
                                            label={t('mobile.provider.acceptOrderBtn')}
                                            onPress={() =>
                                                mutations.respondToOrder.mutate(
                                                    {
                                                        missionId: order.id,
                                                        payload: {
                                                            accept: true,
                                                            uavId: chosenUav ? Number(chosenUav) : undefined,
                                                            responseNote: note.trim() || undefined,
                                                        },
                                                    },
                                                    {
                                                        onSuccess: () => toast.show(t('mobile.provider.orderAcceptedToast'), 'success'),
                                                        onError: showErr,
                                                    },
                                                )
                                            }
                                        />
                                        <Button
                                            size="sm"
                                            tone="danger"
                                            icon={XCircle}
                                            style={styles.flex}
                                            label={t('mobile.provider.declineOrderBtn')}
                                            onPress={() =>
                                                mutations.respondToOrder.mutate(
                                                    {missionId: order.id, payload: {accept: false, responseNote: note.trim() || undefined}},
                                                    {onError: showErr},
                                                )
                                            }
                                        />
                                    </View>
                                </View>
                            ) : canStart ? (
                                <ProviderOrderAssignBox
                                    uavs={uavs}
                                    pilots={pilots}
                                    currentUavId={order.uavId}
                                    currentPilotUserId={order.operatorId}
                                    assigning={mutations.assignOrder.isPending}
                                    starting={mutations.startOrder.isPending}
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
                            ) : inProgress ? (
                                <View style={styles.actionStack}>
                                    <TextField
                                        label={t('mobile.provider.completionNoteLabel')} required
                                        value={note}
                                        onChangeText={val => setNotes(prev => ({...prev, [order.id]: val}))}
                                    />
                                    <Button
                                        size="sm"
                                        icon={CheckCircle2}
                                        loading={mutations.completeOrder.isPending}
                                        label={t('mobile.provider.completeOrderBtn')}
                                        onPress={() =>
                                            mutations.completeOrder.mutate(
                                                {
                                                    missionId: order.id,
                                                    payload: {completionNote: note.trim() || t('mobile.provider.defaultCompletionNote')},
                                                },
                                                {
                                                    onSuccess: () => toast.show(t('mobile.provider.orderCompletedToast'), 'success'),
                                                    onError: showErr,
                                                },
                                            )
                                        }
                                    />
                                </View>
                            ) : null}
                        </Card>
                    );
                })
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    escrowHint: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        backgroundColor: colors.primaryLight,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.primarySoftBorder,
        borderRadius: radius.control,
        padding: spacing.sm,
    },
    escrowText: {flex: 1, color: colors.slateDark, fontWeight: '600'},
    row: {flexDirection: 'row', gap: spacing.xs},
    rowBetween: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm},
    actionStack: {gap: spacing.xs, paddingTop: spacing.xs},
    bold: {fontWeight: '700', color: colors.text},
    price: {color: colors.primary, fontWeight: '800'},
    flex: {flex: 1},
    orderHeaderTap: {gap: spacing.xs},
    viewDetailHint: {color: colors.primary, fontWeight: '600'},
    pressed: {opacity: 0.75},
});
