import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {CalendarClock, ChevronRight, MapPin} from 'lucide-react-native';
import {resolveProjectCoverSource} from '@/components/marketplace/catalog/listing-cover';
import {AppText, Badge, Card} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {displayLabel} from '@/shared/lib/presentation';
import type {Mission, MissionStatus} from '@/shared/types/mission.types';
import {cleanEntityName} from '@/utils/clean-text';
import {statusTone, type StatusTone} from '@/utils/status';
import {colors, radius, spacing} from '@/styles/tokens';

const TONE: Record<StatusTone, { background: string; color: string }> = {
    neutral: {background: colors.slateLight, color: colors.textSecondary},
    progress: {background: colors.primaryLight, color: colors.primary},
    success: {background: colors.slateDark, color: colors.white},
    warning: {background: colors.primaryLight, color: colors.primary},
    danger: {background: colors.dangerLight, color: colors.danger},
};

export function MissionStatusBadge({status}: { status: MissionStatus }) {
    const tone = TONE[statusTone(status)];
    return <Badge label={displayLabel(status)} background={tone.background} color={tone.color}/>;
}

/** Shopee-style order row: status header, service thumbnail + title/schedule/location, and tap affordance. */
export function MissionRow({mission, onPress}: { mission: Pick<Mission, 'code' | 'title' | 'status' | 'startTime' | 'locationName'>; onPress: () => void }) {
    const {formatDate} = useI18n();
    const cleanTitle = cleanEntityName(mission.title);
    const cleanLoc = cleanEntityName(mission.locationName);
    const thumb = resolveProjectCoverSource(cleanTitle, cleanLoc);

    return (
        <Card style={styles.card} onPress={onPress} accessibilityLabel={`${mission.code} ${cleanTitle}`}>
            <View style={styles.top}>
                <AppText variant="caption" style={styles.code}>{mission.code}</AppText>
                <MissionStatusBadge status={mission.status}/>
            </View>
            <View style={styles.mainRow}>
                <Image source={thumb} style={styles.thumb} resizeMode="cover" accessibilityLabel={cleanTitle}/>
                <View style={styles.flex}>
                    <AppText variant="title" numberOfLines={2} style={styles.title}>{cleanTitle}</AppText>
                    <View style={styles.meta}>
                        <CalendarClock size={13} color={colors.muted} strokeWidth={1.5}/>
                        <AppText variant="caption" numberOfLines={1}>
                            {formatDate(mission.startTime, {hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric'})}
                        </AppText>
                    </View>
                    {cleanLoc ? (
                        <View style={styles.meta}>
                            <MapPin size={13} color={colors.muted} strokeWidth={1.5}/>
                            <AppText variant="caption" numberOfLines={1} style={styles.flex}>{cleanLoc}</AppText>
                        </View>
                    ) : null}
                </View>
                <ChevronRight size={18} color={colors.muted} strokeWidth={1.5}/>
            </View>
        </Card>
    );
}

const styles = StyleSheet.create({
    card: {padding: spacing.md, gap: spacing.sm},
    top: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingBottom: spacing.xs,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
    },
    code: {fontWeight: '600', letterSpacing: 0.4, color: colors.slateDark},
    mainRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
    thumb: {width: 64, height: 64, borderRadius: radius.control, backgroundColor: colors.slateLight},
    title: {fontSize: 15, lineHeight: 20},
    meta: {flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3},
    flex: {flex: 1},
});
