import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Svg, {Circle, Line, Polyline} from 'react-native-svg';
import {AlertTriangle, Compass, Pause, Play, RotateCcw, ShieldCheck} from 'lucide-react-native';
import {AppText, Badge, Button, Card, ChipGroup, LoadingState, SectionTitle} from '@/components/ui';
import {MobileUav3DViewerCard} from '@/components/uav/MobileUav3DViewerCard';
import {useMissionTelemetryReplay} from '@/hooks/useCustomerMissions';
import {useOperationsMissionTelemetryReplay} from '@/hooks/useOperationsMissions';
import {useI18n} from '@/providers/I18nContext';
import {colors, radius, spacing} from '@/styles/tokens';

const safeNum = (v: unknown, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

interface Props {
    missionId: number;
    portal: 'customer' | 'operations';
}

type SpeedScale = '1' | '2' | '4';

export function MobileMission3DReplayCard({missionId, portal}: Props) {
    const {t} = useI18n();
    const customerReplay = useMissionTelemetryReplay(missionId, portal === 'customer');
    const opsReplay = useOperationsMissionTelemetryReplay(missionId, portal === 'operations');
    const query = portal === 'customer' ? customerReplay : opsReplay;

    const [frameIdx, setFrameIdx] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [speed, setSpeed] = useState<SpeedScale>('1');

    const replay = query.data;
    const samples = replay?.samples ?? [];
    const safeIdx = samples.length > 0 ? Math.min(frameIdx, samples.length - 1) : 0;
    const currentSample = samples[safeIdx];

    useEffect(() => {
        if (!playing || samples.length <= 1) return;
        const stepMs = Math.max(180, Math.round(700 / Number(speed)));
        const timer = setInterval(() => {
            setFrameIdx(prev => {
                if (prev + 1 >= samples.length) {
                    setPlaying(false);
                    return 0;
                }
                return prev + 1;
            });
        }, stepMs);
        return () => clearInterval(timer);
    }, [playing, speed, samples.length]);

    if (query.isPending) {
        return (
            <Card>
                <LoadingState label={t('mobile.sync.replayLoading')}/>
            </Card>
        );
    }
    if (!replay || samples.length === 0) return null;

    const chartW = 280;
    const chartH = 96;
    const maxAlt = Math.max(120, safeNum(replay.maxAltitudeMeters, 100) * 1.15);

    const flightPoints = samples
        .map((s, idx) => {
            const x = samples.length > 1 ? (idx / (samples.length - 1)) * (chartW - 16) + 8 : chartW / 2;
            const y = chartH - 8 - ((safeNum(s.terrainElevationMeters) + safeNum(s.altitudeAglMeters)) / maxAlt) * (chartH - 18);
            return `${x.toFixed(1)},${Math.max(6, Math.min(chartH - 6, y)).toFixed(1)}`;
        })
        .join(' ');

    const terrainPoints = samples
        .map((s, idx) => {
            const x = samples.length > 1 ? (idx / (samples.length - 1)) * (chartW - 16) + 8 : chartW / 2;
            const y = chartH - 8 - (safeNum(s.terrainElevationMeters) / maxAlt) * (chartH - 18);
            return `${x.toFixed(1)},${Math.max(8, Math.min(chartH - 6, y)).toFixed(1)}`;
        })
        .join(' ');

    const cursorX = samples.length > 1 ? (safeIdx / (samples.length - 1)) * (chartW - 16) + 8 : chartW / 2;
    const cursorY = currentSample
        ? chartH - 8 - ((safeNum(currentSample.terrainElevationMeters) + safeNum(currentSample.altitudeAglMeters)) / maxAlt) * (chartH - 18)
        : chartH / 2;

    return (
        <>
            <MobileUav3DViewerCard
                serialNumber={replay.uavSerialNumber}
                modelName={replay.uavModel}
                airframeClass={replay.airframeClass}
                pitchDeg={currentSample?.pitchDeg ?? 0}
                rollDeg={currentSample?.rollDeg ?? 0}
                yawDeg={currentSample?.headingDeg ?? 0}
                altitudeM={currentSample?.altitudeAglMeters ?? 0}
                speedMps={currentSample?.groundSpeedMs ?? 0}
                batteryPct={currentSample?.batteryPct ?? 100}
            />

            <Card>
                <SectionTitle
                    title={t('mobile.sync.replayTitle')}
                    action={
                        <Badge
                            icon={replay.terrainClearanceSafe ? ShieldCheck : AlertTriangle}
                            label={`${Math.round(safeNum(replay.minClearanceMeters))} m`}
                            background={replay.terrainClearanceSafe ? colors.slateLight : colors.warningLight}
                            color={replay.terrainClearanceSafe ? colors.slateDark : colors.warning}
                        />
                    }
                />

                <View style={styles.kpiRow}>
                    <View style={styles.kpiItem}>
                        <AppText variant="caption">{t('mobile.overnight.reportDistance')}</AppText>
                        <AppText variant="small" style={styles.bold}>
                            {(safeNum(replay.totalDistanceMeters) / 1000).toFixed(2)} km
                        </AppText>
                    </View>
                    <View style={styles.kpiItem}>
                        <AppText variant="caption">{t('mobile.overnight.reportMaxAlt')}</AppText>
                        <AppText variant="small" style={styles.bold}>
                            {Math.round(safeNum(replay.maxAltitudeMeters))} m
                        </AppText>
                    </View>
                    <View style={styles.kpiItem}>
                        <AppText variant="caption">Gimbal</AppText>
                        <AppText variant="small" style={styles.bold}>
                            {Math.round(safeNum(currentSample?.gimbalPitchDeg, -45))}°
                        </AppText>
                    </View>
                </View>

                <View style={styles.chartBox}>
                    <Svg width="100%" height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
                        <Line x1={8} y1={chartH - 8} x2={chartW - 8} y2={chartH - 8} stroke={colors.border} strokeWidth={1}/>
                        <Polyline points={terrainPoints} fill="none" stroke={colors.warning} strokeWidth={1.5}/>
                        <Polyline points={flightPoints} fill="none" stroke={colors.primary} strokeWidth={1.5}/>
                        <Line x1={cursorX} y1={6} x2={cursorX} y2={chartH - 8} stroke={colors.slateDark} strokeWidth={1} strokeDasharray="3,3"/>
                        <Circle cx={cursorX} cy={Math.max(6, Math.min(chartH - 6, cursorY))} r={5} fill={colors.primary} stroke={colors.white} strokeWidth={1.5}/>
                    </Svg>
                    <View style={styles.legendRow}>
                        <AppText variant="caption">Đỏ: Đường bay</AppText>
                        <AppText variant="caption">Cam: Mặt đất</AppText>
                    </View>
                </View>

                {/* Scrubber Step Dots */}
                <View style={styles.stepBar}>
                    {samples.map((s, idx) => {
                        const active = idx === safeIdx;
                        return (
                            <Pressable
                                key={s.index}
                                onPress={() => {
                                    setPlaying(false);
                                    setFrameIdx(idx);
                                }}
                                accessibilityRole="button"
                                style={[styles.stepTick, idx <= safeIdx && styles.stepTickDone, active && styles.stepTickActive]}
                            />
                        );
                    })}
                </View>

                <View style={styles.controlsRow}>
                    <Button
                        size="sm"
                        label={playing ? t('mobile.sync.replayPause') : t('mobile.sync.replayStart')}
                        icon={playing ? Pause : Play}
                        onPress={() => setPlaying(prev => !prev)}
                        style={styles.flex}
                    />
                    <Button
                        size="sm"
                        label={t('mobile.sync.replayReset')}
                        icon={RotateCcw}
                        tone="secondary"
                        onPress={() => {
                            setPlaying(false);
                            setFrameIdx(0);
                        }}
                    />
                </View>

                <View style={styles.speedRow}>
                    <View style={styles.speedLabel}>
                        <Compass size={14} color={colors.slate} strokeWidth={1.5}/>
                        <AppText variant="caption">
                            {safeIdx + 1}/{samples.length}
                        </AppText>
                    </View>
                    <ChipGroup<SpeedScale>
                        value={speed}
                        onChange={setSpeed}
                        options={[
                            {value: '1', label: '1x'},
                            {value: '2', label: '2x'},
                            {value: '4', label: '4x'},
                        ]}
                    />
                </View>
            </Card>
        </>
    );
}

const styles = StyleSheet.create({
    flex: {flex: 1},
    bold: {fontWeight: '600', color: colors.text},
    kpiRow: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs},
    kpiItem: {
        flex: 1,
        minWidth: 80,
        padding: spacing.sm,
        borderRadius: radius.control,
        backgroundColor: colors.slateLight,
        gap: spacing.xxs,
    },
    chartBox: {
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.slateLight,
        padding: spacing.xs,
        gap: spacing.xs,
    },
    legendRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.xs,
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xs,
    },
    stepBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        height: 18,
    },
    stepTick: {
        flex: 1,
        height: 6,
        borderRadius: 3,
        backgroundColor: colors.border,
    },
    stepTickDone: {
        backgroundColor: colors.primaryLight,
    },
    stepTickActive: {
        height: 12,
        backgroundColor: colors.primary,
    },
    controlsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
        alignItems: 'center',
    },
    speedRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.xs,
    },
    speedLabel: {
        flexShrink: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
    },
});
