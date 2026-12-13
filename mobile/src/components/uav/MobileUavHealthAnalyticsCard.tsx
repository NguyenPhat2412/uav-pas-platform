import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Activity, AlertTriangle, BatteryCharging, CheckCircle2, Cpu, Wrench} from 'lucide-react-native';
import {AppText, Badge, Card, EmptyState, ErrorState, LoadingState, SectionTitle} from '@/components/ui';
import {useUavHealthAnalytics} from '@/hooks/useFleetAndMaintenance';
import {useI18n} from '@/providers/I18nContext';
import type {UavHealthProfile} from '@/shared/types/telemetry.types';
import {colors, radius, spacing} from '@/styles/tokens';

interface Props {
    selectedUavId?: number | null;
    onSelectUav?: (profile: UavHealthProfile) => void;
}

const AIRFRAME_LABELS: Record<UavHealthProfile['airframeClass'], string> = {
    QUADCOPTER_RTK: 'Quadcopter GNSS',
    HEXACOPTER_SAR: 'Hexacopter SAR',
    VTOL_FIXED_WING: 'VTOL Fixed-Wing',
};

const safeNum = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

export function MobileUavHealthAnalyticsCard({selectedUavId, onSelectUav}: Props) {
    const {t} = useI18n();
    const query = useUavHealthAnalytics();
    if (query.isPending) {
        return (
            <Card>
                <LoadingState label={t('mobile.sync.healthLoading')}/>
            </Card>
        );
    }
    if (query.isError) {
        return (
            <Card>
                <ErrorState message={t('mobile.sync.healthEmpty')} retryLabel={t('common.retry')} onRetry={() => void query.refetch()}/>
            </Card>
        );
    }
    if (!query.data) return <Card><EmptyState icon={Activity} message={t('mobile.sync.healthEmpty')}/></Card>;

    const {totalFleetCount, optimalCount, attentionCount, criticalCount, averageHealthScore, profiles} = query.data;

    return (
        <Card>
            <SectionTitle
                title={t('mobile.sync.healthTitle')}
                action={
                    <Badge
                        icon={Activity}
                        label={`${Math.round(safeNum(averageHealthScore))}%`}
                        background={colors.primaryLight}
                        color={colors.primary}
                    />
                }
            />

            <View style={styles.kpiRow}>
                <View style={styles.kpiBox}>
                    <AppText variant="caption">{t('mobile.ops.fleet.tabs.uavs')}</AppText>
                    <AppText variant="title">{safeNum(totalFleetCount)}</AppText>
                </View>
                <View style={styles.kpiBox}>
                    <AppText variant="caption">{t('mobile.overnight.uavStatusAvailable')}</AppText>
                    <AppText variant="title">{safeNum(optimalCount)}</AppText>
                </View>
                <View style={styles.kpiBox}>
                    <AppText variant="caption">{t('mobile.sync.healthRisk')}</AppText>
                    <AppText variant="title">{safeNum(attentionCount)} / {safeNum(criticalCount)}</AppText>
                </View>
            </View>

            {profiles.map(profile => {
                const isCritical = profile.healthTier === 'CRITICAL';
                const isWarn = profile.healthTier === 'ATTENTION';
                const isSelected = selectedUavId === profile.uavId;
                return (
                    <Pressable
                        key={profile.uavId}
                        onPress={() => onSelectUav?.(profile)}
                        accessibilityRole="button"
                        style={[styles.profileCard, isSelected && styles.profileCardSelected]}>
                        <View style={styles.rowBetween}>
                            <View style={styles.flex}>
                                <AppText variant="small" style={styles.bold}>
                                    {profile.serialNumber} · {profile.model}
                                </AppText>
                                <AppText variant="caption">
                                    {AIRFRAME_LABELS[profile.airframeClass] ?? profile.airframeClass} · {safeNum(profile.rotorCount)} · {safeNum(profile.maxPayloadKg)} kg
                                </AppText>
                            </View>
                            <Badge
                                icon={isCritical || isWarn ? AlertTriangle : CheckCircle2}
                                label={`SOH ${Math.round(safeNum(profile.healthScore))}%`}
                                background={isCritical ? colors.dangerLight : isWarn ? colors.warningLight : colors.slateLight}
                                color={isCritical ? colors.danger : isWarn ? colors.warning : colors.slateDark}
                            />
                        </View>

                        <View style={styles.metricsRow}>
                            <Badge
                                icon={BatteryCharging}
                                label={`${t('mobile.sync.healthBattery')} ${Math.round(safeNum(profile.batteryStateOfHealthPct))}% (${safeNum(profile.estimatedBatteryCycles)})`}
                            />
                            <Badge
                                icon={Cpu}
                                label={`${Math.round(safeNum(profile.motorHealthPct))}%`}
                            />
                            <Badge
                                icon={Wrench}
                                label={`${t('mobile.sync.healthHours')} ~${safeNum(profile.predictedRemainingHours).toFixed(0)}h`}
                            />
                        </View>

                        <AppText variant="caption">{profile.recommendation}</AppText>
                    </Pressable>
                );
            })}
        </Card>
    );
}

const styles = StyleSheet.create({
    flex: {flex: 1},
    bold: {fontWeight: '700', color: colors.text},
    rowBetween: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm},
    kpiRow: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm},
    kpiBox: {
        flexBasis: '46%',
        minWidth: 136,
        flexGrow: 1,
        padding: spacing.md,
        borderRadius: radius.control,
        backgroundColor: colors.slateLight,
        borderWidth: 1,
        borderColor: colors.border,
        gap: spacing.xs,
    },
    profileCard: {
        padding: spacing.sm,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        gap: spacing.xs,
    },
    profileCardSelected: {
        borderColor: colors.primary,
        backgroundColor: colors.primaryLight,
    },
    metricsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.xs,
    },
});
