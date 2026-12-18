import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useRouter} from 'expo-router';
import {
    AlertTriangle,
    CalendarClock,
    CheckCircle2,
    ChevronRight,
    Clock,
    FolderCheck,
    Gauge,
    Plane,
    Wallet,
} from 'lucide-react-native';
import {MobilePlanUpgradeGate} from '@/components/billing/MobilePlanUpgradeGate';
import {
    AppText,
    Badge,
    Button,
    Card,
    EmptyState,
    ErrorState,
    LoadingState,
    Screen,
    SectionTitle,
} from '@/components/ui';
import {useCustomerAnalytics} from '@/hooks/useCustomerAnalytics';
import {useI18n} from '@/providers/I18nContext';
import {cleanEntityName} from '@/utils/clean-text';
import {colors, radius, spacing} from '@/styles/tokens';

function CustomerAnalyticsBody() {
    const {t, formatCurrency, formatDate, formatNumber} = useI18n();
    const router = useRouter();
    const analyticsQuery = useCustomerAnalytics();
    const [refreshing, setRefreshing] = useState(false);

    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            await analyticsQuery.refetch();
        } finally {
            setRefreshing(false);
        }
    };

    if (analyticsQuery.isPending && !analyticsQuery.data) {
        return (
            <Screen>
                <LoadingState label={t('dashboard.analytics.loading')}/>
            </Screen>
        );
    }

    if (analyticsQuery.isError || !analyticsQuery.data) {
        return (
            <Screen>
                <ErrorState
                    message={t('dashboard.analytics.loadError')}
                    retryLabel={t('common.retry')}
                    onRetry={() => void analyticsQuery.refetch()}
                />
            </Screen>
        );
    }

    const data = analyticsQuery.data;
    const finishedCount =
        data.outcomes.completed +
        data.outcomes.failed +
        data.outcomes.cancelled +
        data.outcomes.rejected;
    const quotaPct =
        data.quota && data.quota.limit > 0
            ? Math.min(100, Math.round((data.quota.used / data.quota.limit) * 100))
            : 0;
    const maxMonthly = Math.max(
        1,
        ...data.missionsByMonth.map(item => item.completed + item.stopped),
    );

    return (
        <Screen refreshing={refreshing} onRefresh={() => void handleRefresh()}>
            {data.pendingInvoices.count > 0 ? (
                <Card style={styles.warningCard} onPress={() => router.push('/customer/billing')}>
                    <View style={styles.row}>
                        <AlertTriangle size={18} color={colors.primary} strokeWidth={1.5}/>
                        <AppText variant="small" style={styles.warningText}>
                            {t('dashboard.analytics.pendingInvoices', {
                                count: data.pendingInvoices.count,
                                amount: formatCurrency(data.pendingInvoices.amount),
                            })}
                        </AppText>
                        <ChevronRight size={16} color={colors.primary} strokeWidth={1.5}/>
                    </View>
                </Card>
            ) : null}

            <View style={styles.kpiGrid}>
                <Card style={styles.kpiCell}>
                    <View style={styles.rowBetween}>
                        <AppText variant="caption" style={styles.flex} numberOfLines={2}>
                            {t('dashboard.analytics.kpi.flightHours')}
                        </AppText>
                        <Clock size={16} color={colors.primary} strokeWidth={1.5}/>
                    </View>
                    <AppText variant="heading">
                        {t('dashboard.analytics.hours', {value: formatNumber(data.thisMonth.flightHours)})}
                    </AppText>
                    <AppText variant="caption">
                        {t('dashboard.analytics.vsLastMonth')}: {formatNumber(data.lastMonth.flightHours)}h
                    </AppText>
                </Card>

                <Card style={styles.kpiCell}>
                    <View style={styles.rowBetween}>
                        <AppText variant="caption" style={styles.flex} numberOfLines={2}>
                            {t('dashboard.analytics.kpi.spend')}
                        </AppText>
                        <Wallet size={16} color={colors.primary} strokeWidth={1.5}/>
                    </View>
                    <AppText variant="heading" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
                        {formatCurrency(data.thisMonth.spend)}
                    </AppText>
                    <AppText variant="caption" numberOfLines={1}>
                        {t('dashboard.analytics.vsLastMonth')}: {formatCurrency(data.lastMonth.spend)}
                    </AppText>
                </Card>

                <Card style={styles.kpiCell}>
                    <View style={styles.rowBetween}>
                        <AppText variant="caption" style={styles.flex} numberOfLines={2}>
                            {t('dashboard.analytics.kpi.successRate')}
                        </AppText>
                        <CheckCircle2 size={16} color={colors.primary} strokeWidth={1.5}/>
                    </View>
                    <AppText variant="heading">
                        {finishedCount > 0 ? `${formatNumber(data.outcomes.successRate)}%` : '—'}
                    </AppText>
                    <AppText variant="caption">
                        {t('dashboard.analytics.finishedCount', {count: finishedCount})}
                    </AppText>
                </Card>

                <Card style={styles.kpiCell}>
                    <View style={styles.rowBetween}>
                        <AppText variant="caption" style={styles.flex} numberOfLines={2}>
                            {t('dashboard.analytics.kpi.media')}
                        </AppText>
                        <FolderCheck size={16} color={colors.slateDark} strokeWidth={1.5}/>
                    </View>
                    <AppText variant="heading">{formatNumber(data.mediaFiles)}</AppText>
                    <AppText variant="caption" numberOfLines={1}>
                        {t('dashboard.analytics.mediaHint')}
                    </AppText>
                </Card>
            </View>

            <Card>
                <SectionTitle
                    title={t('dashboard.analytics.quotaTitle')}
                    action={
                        <Button
                            size="sm"
                            tone="ghost"
                            label={t('dashboard.analytics.managePlan')}
                            onPress={() => router.push('/customer/billing')}
                        />
                    }
                />
                {!data.quota ? (
                    <AppText variant="small">{t('dashboard.analytics.noQuota')}</AppText>
                ) : (
                    <>
                        <View style={styles.row}>
                            <Gauge size={16} color={colors.primary} strokeWidth={1.5}/>
                            <AppText variant="small" style={styles.bold}>
                                {t('dashboard.analytics.quotaUsed', {
                                    used: formatNumber(data.quota.used),
                                    limit: formatNumber(data.quota.limit),
                                })}
                            </AppText>
                        </View>
                        <View style={styles.barTrack}>
                            <View style={[styles.barFill, {width: `${quotaPct}%`}]}/>
                        </View>
                        {data.quota.cycleEnd ? (
                            <AppText variant="caption">
                                {t('dashboard.analytics.cycleLeft', {
                                    count: data.quota.daysLeftInCycle,
                                    date: formatDate(data.quota.cycleEnd, {dateStyle: 'medium'}),
                                })}
                            </AppText>
                        ) : null}
                    </>
                )}
            </Card>

            <Card>
                <SectionTitle
                    title={t('dashboard.analytics.pipelineTitle')}
                    action={
                        <Button
                            size="sm"
                            tone="ghost"
                            label={t('dashboard.analytics.viewMissions')}
                            onPress={() => router.push('/customer/orders')}
                        />
                    }
                />
                <View style={styles.pipelineGrid}>
                    {(['waiting', 'scheduled', 'active', 'draft'] as const).map(key => (
                        <View key={key} style={styles.pipelineCell}>
                            <AppText variant="title" style={styles.primaryVal}>
                                {formatNumber(data.pipeline[key] ?? 0)}
                            </AppText>
                            <AppText variant="caption" numberOfLines={1}>
                                {t(`dashboard.analytics.pipeline.${key}`)}
                            </AppText>
                        </View>
                    ))}
                </View>
            </Card>

            <Card>
                <SectionTitle title={t('dashboard.analytics.monthlyTitle')}/>
                {data.missionsByMonth.length === 0 ? (
                    <AppText variant="small">{t('dashboard.analytics.noMissions')}</AppText>
                ) : (
                    data.missionsByMonth.map(item => {
                        const total = item.completed + item.stopped;
                        const pct = Math.round((total / maxMonthly) * 100);
                        return (
                            <View key={item.month} style={styles.monthRow}>
                                <AppText variant="caption" style={styles.monthLabel}>{item.month}</AppText>
                                <View style={styles.monthBarWrap}>
                                    <View style={[styles.barFill, {width: `${pct}%`}]}/>
                                </View>
                                <AppText variant="caption" style={styles.monthCount}>
                                    {item.completed}/{total}
                                </AppText>
                            </View>
                        );
                    })
                )}
            </Card>

            <Card>
                <SectionTitle title={t('dashboard.analytics.servicesTitle')}/>
                {data.topServices.length === 0 ? (
                    <AppText variant="small">{t('dashboard.analytics.noServices')}</AppText>
                ) : (
                    data.topServices.slice(0, 5).map(service => (
                        <View key={service.name} style={styles.rowBetween}>
                            <AppText variant="small" style={styles.flex} numberOfLines={1}>
                                {cleanEntityName(service.name)}
                            </AppText>
                            <Badge label={String(service.count)} background={colors.primaryLight} color={colors.primary}/>
                        </View>
                    ))
                )}
            </Card>

            <SectionTitle title={t('dashboard.analytics.upcomingTitle')}/>
            {data.upcoming.length === 0 ? (
                <EmptyState icon={Plane} message={t('dashboard.analytics.noUpcoming')}/>
            ) : (
                data.upcoming.slice(0, 6).map(item => (
                    <Card
                        key={item.id}
                        onPress={() =>
                            router.push({pathname: '/customer/mission/[id]', params: {id: String(item.id)}})
                        }>
                        <View style={styles.rowBetween}>
                            <AppText variant="caption" style={styles.bold}>{item.code}</AppText>
                            <ChevronRight size={16} color={colors.muted} strokeWidth={1.5}/>
                        </View>
                        <AppText variant="title" numberOfLines={1}>{cleanEntityName(item.title)}</AppText>
                        <View style={styles.row}>
                            <CalendarClock size={13} color={colors.slate} strokeWidth={1.5}/>
                            <AppText variant="caption" numberOfLines={1} style={styles.flex}>
                                {formatDate(item.startTime, {dateStyle: 'medium', timeStyle: 'short'})}
                                {item.location ? ` · ${cleanEntityName(item.location)}` : ''}
                            </AppText>
                        </View>
                    </Card>
                ))
            )}
        </Screen>
    );
}

/**
 * Customer Advanced Analytics screen (PRO+ gated, matching web `/customer/dashboard/analytics`).
 */
export function CustomerAnalyticsScreen() {
    return (
        <MobilePlanUpgradeGate requiredPlan="PRO" featureKey="featureAnalytics">
            <CustomerAnalyticsBody/>
        </MobilePlanUpgradeGate>
    );
}

const styles = StyleSheet.create({
    flex: {flex: 1},
    row: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    rowBetween: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
    bold: {fontWeight: '600', color: colors.text},
    primaryVal: {color: colors.primary},
    warningCard: {backgroundColor: colors.primaryLight, borderColor: colors.primarySoftBorder, borderWidth: 1},
    warningText: {flex: 1, color: colors.primary, fontWeight: '600'},
    kpiGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm},
    kpiCell: {flexBasis: '47%', minWidth: 145, flexGrow: 1, padding: spacing.md, gap: spacing.xs},
    barTrack: {height: 8, borderRadius: 4, backgroundColor: colors.slateLight, overflow: 'hidden'},
    barFill: {height: 8, borderRadius: 4, backgroundColor: colors.primary},
    pipelineGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm},
    pipelineCell: {
        flexBasis: '46%',
        flexGrow: 1,
        backgroundColor: colors.slateLight,
        borderRadius: radius.control,
        padding: spacing.sm,
        gap: spacing.xxs,
    },
    monthRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    monthLabel: {width: 58},
    monthBarWrap: {flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.slateLight, overflow: 'hidden'},
    monthCount: {width: 36, textAlign: 'right', fontWeight: '600'},
});
