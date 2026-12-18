import React from 'react';
import {ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {Stack, useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import {ArrowRightLeft, Camera, ChevronRight, Languages, MessageCircle, Settings, Store, UserRound, type LucideIcon} from 'lucide-react-native';
import {GuestPromptCard} from '@/components/auth/GuestPromptCard';
import {OrderStatusBarCard} from '@/components/home/OrderStatusBarCard';
import {AppBackground} from '@/components/layout/AppBackground';
import {AccountQuickGrid} from '@/components/profile/AccountQuickGrid';
import {AccountSkeleton} from '@/components/profile/AccountSkeleton';
import {UserAvatar} from '@/components/profile/UserAvatar';
import {OfflineBanner} from '@/components/shared/OfflineBanner';
import {AppText, Badge, Card, CONTENT_WIDTH, ScaledText, Screen} from '@/components/ui';
import {useAvatarMutations} from '@/hooks/useProfile';
import {usePublicSupportSession} from '@/hooks/usePublicSupportMobile';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {displayLabel} from '@/shared/lib/presentation';
import {canUsePortal} from '@/shared/utils/portal';
import {cleanEntityName} from '@/utils/clean-text';
import {colors, font, iconStroke, radius, spacing} from '@/styles/tokens';

export function AccountRow({icon: Icon, label, onPress, danger = false, right}: {
    icon: LucideIcon;
    label: string;
    onPress: () => void;
    danger?: boolean;
    right?: React.ReactNode;
}) {
    return (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({pressed}) => [styles.row, pressed && styles.pressed]}>
            <View style={[styles.rowIcon, danger && styles.rowIconDanger]}>
                <Icon size={18} color={danger ? colors.danger : colors.slateDark}/>
            </View>
            <AppText style={[styles.flex, danger ? styles.danger : undefined]}>{label}</AppText>
            {right}
            {!danger && <ChevronRight size={18} color={colors.muted} strokeWidth={1.5}/>}
        </Pressable>
    );
}

const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const AVATAR_MAX_BYTES = 5_000_000;

export function AvatarButton() {
    const {t} = useI18n();
    const {user} = useAuth();
    const toast = useToast();
    const {upload, remove} = useAvatarMutations();
    const busy = upload.isPending || remove.isPending;

    const pick = async (source: 'camera' | 'library') => {
        const permission = source === 'camera'
            ? await ImagePicker.requestCameraPermissionsAsync()
            : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
            toast.show(t('mobile.files.permissionDenied'), 'error');
            return;
        }
        const options: ImagePicker.ImagePickerOptions = {mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8};
        const result = source === 'camera'
            ? await ImagePicker.launchCameraAsync(options)
            : await ImagePicker.launchImageLibraryAsync(options);
        const asset = result.canceled ? null : result.assets[0];
        if (!asset) return;
        const contentType = asset.mimeType ?? 'image/jpeg';
        if (!AVATAR_TYPES.includes(contentType)) return toast.show(t('avatar.wrongType'), 'error');
        if ((asset.fileSize ?? 0) > AVATAR_MAX_BYTES) return toast.show(t('avatar.tooLarge'), 'error');
        upload.mutate(
            {uri: asset.uri, name: asset.fileName ?? `avatar-${Date.now()}.${contentType.split('/')[1] ?? 'jpg'}`, contentType, size: asset.fileSize ?? 0},
            {
                onSuccess: () => toast.show(t('avatar.saved'), 'success'),
                onError: () => toast.show(t('avatar.uploadFailed'), 'error'),
            },
        );
    };

    const choose = () =>
        Alert.alert(t('avatar.title'), undefined, [
            {text: t('mobile.files.camera'), onPress: () => void pick('camera')},
            {text: t('mobile.files.library'), onPress: () => void pick('library')},
            ...(user?.avatarUrl
                ? [{
                    text: t('avatar.remove'),
                    style: 'destructive' as const,
                    onPress: () => remove.mutate(undefined, {
                        onSuccess: () => toast.show(t('avatar.removed'), 'success'),
                        onError: () => toast.show(t('avatar.removeFailed'), 'error'),
                    }),
                }]
                : []),
            {text: t('common.cancel'), style: 'cancel'},
        ]);

    return (
        <Pressable
            onPress={choose}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={user?.avatarUrl ? t('avatar.change') : t('avatar.upload')}
            style={({pressed}) => pressed && styles.pressed}>
            <View style={styles.avatarRing}>
                <UserAvatar size={62}/>
                {busy && (
                    <View style={styles.avatarBusy}>
                        <ActivityIndicator color={colors.white}/>
                    </View>
                )}
            </View>
            <View style={styles.cameraBadge}>
                <Camera size={13} color={colors.primary} strokeWidth={1.5}/>
            </View>
        </Pressable>
    );
}

/**
 * Shopee-style "Tôi" (Me) hub in strict 60-30-10 palette:
 * Crimson header (with Support Chat & Settings) -> 5-icon Order Bar ->
 * Account Quick Grid -> Compact Seller Center strip -> Push & Footer actions.
 */
export function AccountScreen() {
    const {t} = useI18n();
    const {status, user, switchPortal} = useAuth();
    const {unreadCount} = usePublicSupportSession(false);
    const insets = useSafeAreaInsets();
    const router = useRouter();

    if (status === 'loading') {
        return <AccountSkeleton/>;
    }

    if (status !== 'signed-in') {
        return (
            <Screen>
                <Stack.Screen options={{headerShown: true}}/>
                <GuestPromptCard
                    icon={UserRound}
                    title={t('mobile.shop.guestAccountTitle')}
                    description={t('mobile.shop.guestAccountDesc')}
                    showSellerTeaser
                />
                <Card>
                    <AccountRow icon={MessageCircle} label={t('mobile.nav.support')} onPress={() => router.push('/customer/support')}/>
                    <AccountRow icon={Languages} label={t('mobile.account.moreTitle')} onPress={() => router.push('/customer/account-more')}/>
                </Card>
                <AppText variant="caption" style={styles.version}>
                    NguyenPhat2412 · UAV PAS
                </AppText>
            </Screen>
        );
    }

    const name = cleanEntityName(user?.fullName || user?.username || '');
    const canSwitchToOps = canUsePortal(user?.role, 'operations');

    const enterOperationsPortal = async () => {
        await switchPortal('operations');
        router.replace('/operations/missions');
    };

    return (
        <View style={styles.root}>
            <Stack.Screen options={{headerShown: false}}/>
            <AppBackground/>
            <ScrollView
                bounces={false}
                alwaysBounceVertical={false}
                overScrollMode="never"
                contentInsetAdjustmentBehavior="never"
                automaticallyAdjustsScrollIndicatorInsets={false}
                directionalLockEnabled
                alwaysBounceHorizontal={false}
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[styles.scrollContent, {paddingBottom: insets.bottom + 68}]}>
                <View style={[styles.heroHeader, {paddingTop: insets.top + spacing.sm}]}>
                    <View style={styles.topActionsRow}>
                        <AppText variant="heading" style={styles.pageTitle}>{t('mobile.nav.me')}</AppText>
                        <View style={styles.headerIcons}>
                            {canSwitchToOps ? (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={t('mobile.workspace.switchToOperations')}
                                    onPress={() => void enterOperationsPortal()}
                                    style={({pressed}) => [styles.iconBtn, pressed && styles.pressed]}>
                                    <ArrowRightLeft size={18} color={colors.textSecondary} strokeWidth={iconStroke}/>
                                </Pressable>
                            ) : null}
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={t('mobile.nav.support')}
                                onPress={() => router.push('/customer/support')}
                                style={({pressed}) => [styles.iconBtn, pressed && styles.pressed]}>
                                <MessageCircle size={18} color={colors.textSecondary} strokeWidth={iconStroke}/>
                                {unreadCount > 0 ? (
                                    <View style={styles.badgeDot}>
                                        <ScaledText style={styles.badgeDotText}>
                                            {unreadCount > 99 ? '99+' : unreadCount}
                                        </ScaledText>
                                    </View>
                                ) : null}
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={t('mobile.account.moreTitle')}
                                onPress={() => router.push('/customer/account-more')}
                                style={({pressed}) => [styles.iconBtn, pressed && styles.pressed]}>
                                <Settings size={18} color={colors.textSecondary} strokeWidth={iconStroke}/>
                            </Pressable>
                        </View>
                    </View>

                    <View style={styles.identity}>
                        <AvatarButton/>
                        <View style={styles.flex}>
                            <AppText variant="title" style={styles.userName} numberOfLines={1}>{name}</AppText>
                            <AppText variant="caption" style={styles.userEmail} numberOfLines={1}>{user?.email}</AppText>
                            {user?.role ? (
                                <View style={styles.roleWrap}>
                                    <Badge label={displayLabel(user.role)} background={colors.surfaceSubtle} color={colors.textSecondary}/>
                                </View>
                            ) : null}
                        </View>
                    </View>
                </View>

                <View style={styles.bodyColumn}>
                    <OrderStatusBarCard/>

                    <OfflineBanner/>

                    <AccountQuickGrid/>

                    <Card
                        style={styles.sellerCenterCard}
                        onPress={() => router.push('/customer/provider')}
                        accessibilityLabel={t('mobile.shop.sellerOpenBtn')}>
                        <View style={styles.sellerTopRow}>
                            <View style={styles.sellerBadgeBox}>
                                <Store size={18} color={colors.primary} strokeWidth={iconStroke}/>
                            </View>
                            <View style={styles.flex}>
                                <AppText variant="title" style={styles.sellerTitle} numberOfLines={1}>
                                    {t('mobile.provider.hubEntry')}
                                </AppText>
                            </View>
                            <ChevronRight size={17} color={colors.muted} strokeWidth={iconStroke}/>
                        </View>
                    </Card>

                    <AppText variant="caption" style={styles.version}>
                        NguyenPhat2412 · UAV PAS
                    </AppText>
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {flex: 1, backgroundColor: colors.canvas},
    scrollContent: {flexGrow: 1},
    bodyColumn: {
        width: '100%',
        maxWidth: CONTENT_WIDTH,
        alignSelf: 'center',
        paddingHorizontal: spacing.lg,
        gap: spacing.md,
    },
    flex: {flex: 1},
    rowDivider: {height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 48},
    heroHeader: {paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.md, backgroundColor: colors.canvas},
    topActionsRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
    pageTitle: {color: colors.text, fontWeight: '600'},
    headerIcons: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    iconBtn: {width: 34, height: 34, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center'},
    badgeDot: {position: 'absolute', top: 1, right: 1, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center'},
    badgeDotText: {fontSize: 9.5, fontWeight: '600', color: colors.white},
    identity: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
    avatarRing: {borderRadius: 34},
    userName: {color: colors.text, fontSize: font.title, fontWeight: '600'},
    userEmail: {color: colors.muted, marginTop: spacing.xxs},
    roleWrap: {marginTop: spacing.xs6},
    avatarBusy: {...StyleSheet.absoluteFill, borderRadius: 32, backgroundColor: colors.overlayDark, alignItems: 'center', justifyContent: 'center'},
    cameraBadge: {position: 'absolute', right: -1, bottom: -1, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, alignItems: 'center', justifyContent: 'center'},
    row: {flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs},
    rowIcon: {width: 34, height: 34, borderRadius: radius.control, backgroundColor: colors.surfaceSubtle, alignItems: 'center', justifyContent: 'center'},
    rowIconDanger: {backgroundColor: colors.dangerLight},
    danger: {color: colors.danger, fontWeight: '500'},
    sellerCenterCard: {backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.md},
    sellerTopRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
    sellerBadgeBox: {width: 36, height: 36, borderRadius: radius.control, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center'},
    sellerTitle: {color: colors.text, fontSize: font.body, fontWeight: '600'},
    sellerDesc: {color: colors.border, marginTop: 1},
    supportCard: {paddingVertical: spacing.xs, paddingHorizontal: spacing.md},
    pressed: {opacity: 0.72},
    version: {textAlign: 'center'},
});
