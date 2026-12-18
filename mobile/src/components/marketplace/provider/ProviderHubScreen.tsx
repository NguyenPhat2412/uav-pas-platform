import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useRouter} from 'expo-router';
import {
    Building2,
    CheckCircle2,
    ChevronRight,
    ClipboardList,
    Cpu,
    FileCheck2,
    Layers,
    ShieldCheck,
    UserCheck,
    Wallet,
    type LucideIcon,
} from 'lucide-react-native';
import {
    AppText,
    Badge,
    Card,
    ErrorState,
    GlassSurface,
    LoadingState,
    Screen,
    SectionTitle,
} from '@/components/ui';
import {ProviderOnboardingWelcome} from '@/components/marketplace/provider/ProviderOnboardingWelcome';
import {
    useMyProviderFleet,
    useMyProviderListings,
    useMyProviderPilots,
    useMyProviderProfile,
    useMyProviderWallet,
    useProviderOrders,
} from '@/hooks/useProviderStudio';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {useI18n} from '@/providers/I18nContext';
import {
    extractActionableError,
    formatVndCompact,
    verificationStatusLabel,
} from '@/shared/forms/marketplace-forms';
import {cleanEntityName} from '@/utils/clean-text';
import {colors, radius, spacing} from '@/styles/tokens';

function StudioMenuRow({
    icon: Icon,
    title,
    badge,
    isLast,
    onPress,
}: {
    icon: LucideIcon;
    title: string;
    badge?: string;
    isLast?: boolean;
    onPress: () => void;
}) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={badge ? `${title} (${badge})` : title}
            style={({pressed}) => [
                styles.menuRow,
                !isLast && styles.menuRowDivider,
                pressed && styles.pressed,
            ]}>
            <View style={styles.iconWrap}>
                <Icon size={18} color={colors.primary}/>
            </View>
            <AppText variant="body" style={styles.menuTitle} numberOfLines={1}>
                {title}
            </AppText>
            {badge ? (
                <Badge label={badge} background={colors.primaryLight} color={colors.primary}/>
            ) : null}
            <ChevronRight size={17} color={colors.muted} strokeWidth={1.5}/>
        </Pressable>
    );
}

export function ProviderHubScreen() {
    const {t} = useI18n();
    const router = useRouter();
    const {platformFeeRate} = useSiteInfo();
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;
    const hasProfile = Boolean(profile?.displayName);
    const listingsQuery = useMyProviderListings(hasProfile);
    const fleetQuery = useMyProviderFleet(hasProfile);
    const pilotsQuery = useMyProviderPilots(hasProfile);
    const ordersQuery = useProviderOrders(hasProfile);
    const walletQuery = useMyProviderWallet(hasProfile);
    const [pullRefreshing, setPullRefreshing] = useState(false);

    const listings = listingsQuery.data ?? [];
    const uavCount = (fleetQuery.data?.uavs.length ?? 0) + (fleetQuery.data?.equipment.length ?? 0);
    const pilotCount = pilotsQuery.data?.length ?? 0;
    const orders = ordersQuery.data ?? [];
    const wallet = walletQuery.data;

    const pendingOrders = orders.filter(
        o => o.providerResponseStatus === 'PENDING_PROVIDER' || o.status === 'IN_PROGRESS',
    ).length;

    const step1Done = hasProfile;
    const step2Done = uavCount > 0;
    const step3Done = listings.length > 0;
    const completedSteps = [step1Done, step2Done, step3Done].filter(Boolean).length;

    const handleRefresh = async () => {
        setPullRefreshing(true);
        try {
            await Promise.all([
                profileQuery.refetch(),
                listingsQuery.refetch(),
                fleetQuery.refetch(),
                pilotsQuery.refetch(),
                ordersQuery.refetch(),
                walletQuery.refetch(),
            ]);
        } finally {
            setPullRefreshing(false);
        }
    };

    if (profileQuery.isPending && !profile) {
        return (
            <Screen>
                <LoadingState/>
            </Screen>
        );
    }

    if (profileQuery.isError && !profile) {
        return (
            <Screen>
                <ErrorState
                    message={extractActionableError(profileQuery.error, t('mobile.provider.saveError'))}
                    retryLabel={t('common.retry')}
                    onRetry={() => void profileQuery.refetch()}
                />
            </Screen>
        );
    }

    const feePercent = Math.round((wallet?.platformFeeRate ?? platformFeeRate) * 100);
    const statusTone =
        profile?.verificationStatus === 'VERIFIED'
            ? {bg: colors.primaryLight, fg: colors.primary}
            : profile?.verificationStatus === 'REJECTED'
              ? {bg: colors.dangerLight, fg: colors.danger}
              : {bg: colors.slateLight, fg: colors.textSecondary};

    if (!hasProfile) {
        return (
            <Screen onRefresh={() => void handleRefresh()} refreshing={pullRefreshing}>
                <ProviderOnboardingWelcome
                    onStart={() => router.push('/customer/provider/onboarding?start=1')}
                />
            </Screen>
        );
    }

    return (
        <Screen onRefresh={() => void handleRefresh()} refreshing={pullRefreshing}>
            <GlassSurface style={styles.heroGlass} fallback={styles.heroFallback}>
                <View style={styles.topRow}>
                    <View style={styles.heroIcon}>
                        <Building2 size={22} color={colors.primary} strokeWidth={1.5}/>
                    </View>
                    <View style={styles.flex}>
                        <AppText variant="heading" numberOfLines={1}>
                            {cleanEntityName(profile?.displayName)}
                        </AppText>
                        <View style={styles.metaRow}>
                            <Badge
                                icon={profile?.verificationStatus === 'VERIFIED' ? CheckCircle2 : ShieldCheck}
                                label={verificationStatusLabel(profile?.verificationStatus)}
                                background={statusTone.bg}
                                color={statusTone.fg}
                            />
                            <AppText variant="caption">
                                {t('mobile.sync.platformFeeLabel')} {feePercent}%
                            </AppText>
                        </View>
                    </View>
                </View>

                {completedSteps < 3 ? (
                    <>
                        <View style={styles.goalBarRow}>
                            {[step1Done, step2Done, step3Done].map((done, idx) => (
                                <View
                                    key={idx}
                                    style={[styles.goalSegment, done && styles.goalSegmentDone]}
                                />
                            ))}
                        </View>
                        <AppText variant="caption">
                            {t('mobile.provider.goalProgress', {done: completedSteps})}
                        </AppText>
                    </>
                ) : null}

                {profile?.reviewNote ? (
                    <View style={styles.noteBox}>
                        <AppText variant="caption" style={styles.dangerText}>
                            {profile.reviewNote}
                        </AppText>
                    </View>
                ) : null}
            </GlassSurface>

            <View style={styles.kpiGrid}>
                <View style={styles.kpiRow}>
                    <Card style={styles.kpiCard} onPress={() => router.push('/customer/provider/wallet')}>
                        <AppText variant="caption" numberOfLines={1}>
                            {t('mobile.provider.availableBalance')}
                        </AppText>
                        <AppText variant="title" style={styles.price} numberOfLines={1}>
                            {formatVndCompact(wallet?.availableBalanceVnd ?? 0)}
                        </AppText>
                    </Card>
                    <Card style={styles.kpiCard} onPress={() => router.push('/customer/provider/wallet')}>
                        <AppText variant="caption" numberOfLines={1}>
                            {t('mobile.provider.escrowHeld')}
                        </AppText>
                        <AppText variant="title" numberOfLines={1}>
                            {formatVndCompact(wallet?.escrowHeldVnd ?? 0)}
                        </AppText>
                    </Card>
                </View>
                <View style={styles.kpiRow}>
                    <Card style={styles.kpiCard} onPress={() => router.push('/customer/provider/wallet')}>
                        <AppText variant="caption" numberOfLines={1}>
                            {t('mobile.provider.pendingPayout')}
                        </AppText>
                        <AppText variant="title" numberOfLines={1}>
                            {formatVndCompact(wallet?.pendingPayoutVnd ?? 0)}
                        </AppText>
                    </Card>
                    <Card style={styles.kpiCard} onPress={() => router.push('/customer/provider/wallet')}>
                        <AppText variant="caption" numberOfLines={1}>
                            {t('mobile.sync.totalEarnedLabel')}
                        </AppText>
                        <AppText variant="title" numberOfLines={1}>
                            {formatVndCompact(wallet?.totalEarnedVnd ?? 0)}
                        </AppText>
                    </Card>
                </View>
            </View>

            <SectionTitle title={t('mobile.provider.studioMenuTitle')}/>
            <GlassSurface style={styles.menuCard} fallback={styles.menuCardFallback}>
                <StudioMenuRow
                    icon={FileCheck2}
                    title={t('mobile.provider.menuOnboarding')}
                    onPress={() => router.push('/customer/provider/onboarding')}
                />
                <StudioMenuRow
                    icon={ClipboardList}
                    title={t('mobile.provider.menuOrders')}
                    badge={pendingOrders > 0 ? `${pendingOrders}` : undefined}
                    onPress={() => router.push('/customer/provider/orders')}
                />
                <StudioMenuRow
                    icon={Layers}
                    title={t('mobile.provider.menuListings')}
                    badge={listings.length > 0 ? `${listings.length}` : undefined}
                    onPress={() => router.push('/customer/provider/listings')}
                />
                <StudioMenuRow
                    icon={Cpu}
                    title={t('mobile.provider.menuFleet')}
                    badge={uavCount > 0 ? `${uavCount}` : undefined}
                    onPress={() => router.push('/customer/provider/fleet')}
                />
                <StudioMenuRow
                    icon={UserCheck}
                    title={t('mobile.overnight.pilotsMenuTitle')}
                    badge={pilotCount > 0 ? `${pilotCount}` : undefined}
                    onPress={() => router.push('/customer/provider/pilots')}
                />
                <StudioMenuRow
                    icon={Wallet}
                    title={t('mobile.provider.menuWallet')}
                    isLast
                    onPress={() => router.push('/customer/provider/wallet')}
                />
            </GlassSurface>
        </Screen>
    );
}

const styles = StyleSheet.create({
    heroGlass: {
        borderRadius: radius.card,
        padding: spacing.md,
        gap: spacing.md,
        borderWidth: 1,
        borderColor: colors.glassBorderSelected,
    },
    heroFallback: {backgroundColor: colors.white},
    topRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    metaRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    heroIcon: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    goalBarRow: {flexDirection: 'row', gap: spacing.xs},
    goalSegment: {flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.border},
    goalSegmentDone: {backgroundColor: colors.primary},
    noteBox: {
        backgroundColor: colors.dangerLight,
        borderRadius: radius.control,
        padding: spacing.sm,
    },
    dangerText: {color: colors.danger, fontWeight: '600'},
    kpiGrid: {gap: spacing.sm},
    kpiRow: {flexDirection: 'row', gap: spacing.sm},
    kpiCard: {flex: 1, gap: spacing.xxs},
    price: {color: colors.primary, fontWeight: '600'},
    menuCard: {
        borderRadius: radius.card,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.glassBorder,
        overflow: 'hidden',
    },
    menuCardFallback: {backgroundColor: colors.white},
    menuRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: 13,
        minHeight: 52,
    },
    menuRowDivider: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
    },
    menuTitle: {flex: 1, fontWeight: '600', color: colors.text},
    iconWrap: {
        width: 34,
        height: 34,
        borderRadius: radius.control,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    flex: {flex: 1, gap: spacing.xxs},
    pressed: {opacity: 0.72},
});
