import React, {useState} from 'react';
import {FlatList, Platform, Pressable, RefreshControl, StyleSheet, View} from 'react-native';
import {Stack, useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AlertTriangle, Bell, CheckCheck, ChevronRight, Info} from 'lucide-react-native';
import {AppText, Button, ChipGroup, CONTENT_WIDTH, EmptyState, ErrorState, LoadingState, ScaledText, Screen, styles as ui} from '@/components/ui';
import {GuestPromptCard} from '@/components/auth/GuestPromptCard';
import {useNotifications} from '@/hooks/useNotifications';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {canUsePortal} from '@/shared/utils/portal';
import type {NotificationRecord} from '@/shared/types/notification.types';
import {resolveNotificationTarget, type MobilePortal} from '@/utils/portal-routing';
import {AppBackground} from '@/components/layout/AppBackground';
import {colors, radius, spacing} from '@/styles/tokens';

type Filter = 'all' | 'unread';

function isAlert(item: NotificationRecord) {
    return item.type === 'SAR_TARGET_FOUND' || item.type === 'QUOTA_WARNING';
}

export function NotificationsScreen({portal = 'customer'}: { portal?: MobilePortal }) {
    const {t, formatDate} = useI18n();
    const toast = useToast();
    const {status, user, permissions, switchPortal} = useAuth();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const {list, unread, unreadCount, markOne, markAll} = useNotifications();
    const [filter, setFilter] = useState<Filter>('all');
    const [pulling, setPulling] = useState(false);
    const bottomClearance = insets.bottom + (portal === 'customer' && Platform.OS === 'android' ? 88 : spacing.xl);

    if (portal === 'customer' && status !== 'signed-in') {
        return (
            <Screen>
                <GuestPromptCard
                    icon={Bell}
                    title={t('nav.notifications')}
                    description={t('mobile.shop.guestOrdersDesc')}
                />
            </Screen>
        );
    }

    const pull = () => {
        setPulling(true);
        void Promise.all([list.refetch(), unread?.refetch?.() ?? Promise.resolve()]).finally(() => setPulling(false));
    };
    const items = (list.data ?? []).filter(item => filter === 'all' || !item.isRead);

    const open = async (item: NotificationRecord) => {
        if (!item.isRead) markOne.mutate(item.id, {onError: () => toast.show(t('notificationsShared.loadError'), 'error')});
        const target = resolveNotificationTarget(item, portal, user?.role, permissions);
        if (!target) return;
        const isOpsTarget = target.pathname.startsWith('/operations');
        if (isOpsTarget) {
            if (portal !== 'operations' && !canUsePortal(user?.role, 'operations')) return;
            if (portal !== 'operations') await switchPortal('operations');
        } else if (portal !== 'customer') {
            await switchPortal('customer');
        }
        if ('params' in target && target.params) {
            router.push({pathname: target.pathname, params: target.params} as never);
        } else {
            router.push(target.pathname as never);
        }
    };

    return (
        <View style={styles.screen}>
            <AppBackground/>
            <Stack.Screen options={{
                headerRight: unreadCount > 0 ? () => (
                    portal === 'customer' ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('mobile.notifications.markAll')}
                            disabled={markAll.isPending}
                            onPress={() => markAll.mutate(undefined, {onError: () => toast.show(t('notificationsShared.loadError'), 'error')})}
                            style={({pressed}) => [styles.markAllBrand, pressed && styles.pressed]}>
                            <CheckCheck size={15} color={colors.primary} strokeWidth={1.5}/>
                            <ScaledText style={styles.markAllBrandText} numberOfLines={1}>
                                {t('mobile.notifications.markAll')}
                            </ScaledText>
                        </Pressable>
                    ) : (
                        <Button label={t('mobile.notifications.markAll')} icon={CheckCheck} tone="ghost" loading={markAll.isPending} onPress={() => markAll.mutate(undefined, {onError: () => toast.show(t('notificationsShared.loadError'), 'error')})}/>
                    )
                ) : undefined,
            }}/>
            {list.isPending ? <View style={styles.centerState}><LoadingState label={t('notificationsPage.loading')}/></View>
                : list.isError ? <View style={styles.centerState}><ErrorState message={t('notificationsShared.loadError')} retryLabel={t('common.retry')} onRetry={() => void list.refetch()}/></View>
                    : (
                        <FlatList
                            data={items}
                            keyExtractor={item => String(item.id)}
                            contentInsetAdjustmentBehavior={portal === 'customer' ? 'automatic' : 'never'}
                            automaticallyAdjustsScrollIndicatorInsets={portal === 'customer'}
                            directionalLockEnabled
                            alwaysBounceHorizontal={false}
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={[styles.list, {paddingBottom: bottomClearance}]}
                            ListHeaderComponent={
                                <ChipGroup value={filter} onChange={setFilter} options={[
                                    {value: 'all', label: t('notificationsPage.all', {count: list.data?.length ?? 0})},
                                    {value: 'unread', label: t('notificationsPage.unread', {count: unreadCount})},
                                ]}/>
                            }
                            refreshControl={<RefreshControl refreshing={pulling} onRefresh={pull} tintColor={colors.primary}/>}
                            ListEmptyComponent={<EmptyState icon={Bell} message={t('notificationsPage.empty')}/>}
                            renderItem={({item}) => {
                                const Icon = isAlert(item) ? AlertTriangle : Info;
                                const target = resolveNotificationTarget(item, portal, user?.role, permissions);
                                return (
                                    <Pressable onPress={() => void open(item)} accessibilityRole="button"
                                               accessibilityLabel={`${item.isRead ? '' : t('notificationsPage.unreadDot') + '. '}${item.title}`}
                                               style={({pressed}) => [ui.card, styles.item, !item.isRead && styles.unread, pressed && styles.pressed]}>
                                        <View style={[styles.icon, isAlert(item) && styles.iconAlert]}>
                                            <Icon size={18} color={isAlert(item) ? colors.danger : colors.slateDark}/>
                                        </View>
                                        <View style={styles.body}>
                                            <AppText variant="title" numberOfLines={2} style={styles.title}>{item.title}</AppText>
                                            <AppText variant="small" numberOfLines={3}>{item.content}</AppText>
                                            <AppText variant="caption">{formatDate(item.createdAt)}</AppText>
                                        </View>
                                        <View style={styles.end}>
                                            {!item.isRead && <View style={styles.dot}/>}
                                            {target && <ChevronRight size={16} color={colors.muted} strokeWidth={1.5}/>}
                                        </View>
                                    </Pressable>
                                );
                            }}
                        />
                    )}
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {flex: 1, backgroundColor: colors.canvas},
    centerState: {flex: 1, justifyContent: 'center'},
    list: {padding: spacing.lg, gap: spacing.sm, flexGrow: 1, width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center'},
    // The white frame is the shared card (ui.card); a row is a little tighter.
    item: {flexDirection: 'row', gap: spacing.md, padding: spacing.md},
    unread: {borderColor: colors.primary, backgroundColor: colors.primaryLight},
    pressed: {opacity: 0.75},
    icon: {width: 36, height: 36, borderRadius: radius.control, backgroundColor: colors.slateLight, alignItems: 'center', justifyContent: 'center'},
    iconAlert: {backgroundColor: colors.dangerLight},
    body: {flex: 1, gap: spacing.xxs},
    title: {fontSize: 15},
    end: {alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.xs},
    dot: {width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary},
    markAllBrand: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingHorizontal: 10,
        paddingVertical: spacing.xs6,
        borderRadius: radius.control,
        backgroundColor: colors.primaryLight,
    },
    markAllBrandText: {color: colors.primary, fontSize: 12, fontWeight: '500'},
});
