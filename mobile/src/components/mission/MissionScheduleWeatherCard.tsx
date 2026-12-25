import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {CloudSun} from 'lucide-react-native';
import {AppText, Badge, Card, FieldLabel, ScaledText} from '@/components/ui';
import {CrossPlatformDateTimePicker} from '@/components/ui/CrossPlatformDateTimePicker';
import {fromLocalIso} from '@/forms/mission-draft';
import {useI18n} from '@/providers/I18nContext';
import {permitFilingDeadline} from '@/shared/lib/credential-expiry';
import type {FlightClearanceLevel} from '@/shared/types/weather.types';
import {colors, font, radius, spacing} from '@/styles/tokens';

export interface RecommendedFlightWindow {
    startTime: string;
    safetyScore: number;
}

function DateField({
    label,
    value,
    onChange,
    minimumDate,
    error,
}: {
    label: string;
    value: string;
    onChange: (date: Date) => void;
    minimumDate?: Date;
    error?: string;
}) {
    const date = fromLocalIso(value) ?? new Date();
    return (
        <View style={styles.dateField}>
            <View style={styles.dateRow}>
                <FieldLabel label={label} required/>
                <View style={styles.pickerAlign}>
                    <CrossPlatformDateTimePicker label={label} value={date} minimumDate={minimumDate} onChange={onChange}/>
                </View>
            </View>
            {error ? <AppText variant="caption" style={styles.error}>{error}</AppText> : null}
        </View>
    );
}

/**
 * Flight schedule pickers + weather-recommended safe flight window chips for Step 2 of booking.
 */
export function MissionScheduleWeatherCard({
    startTime,
    expectedEndTime,
    startError,
    endError,
    minimumDate,
    clearance,
    recommendedWindows,
    onChangeStart,
    onChangeEnd,
    onSelectWindow,
}: {
    startTime: string;
    expectedEndTime: string;
    startError?: string;
    endError?: string;
    minimumDate?: Date;
    clearance?: FlightClearanceLevel;
    recommendedWindows: RecommendedFlightWindow[];
    onChangeStart: (date: Date) => void;
    onChangeEnd: (date: Date) => void;
    onSelectWindow: (windowStartIso: string) => void;
}) {
    const {t, formatDate} = useI18n();
    const deadline = permitFilingDeadline(startTime);

    return (
        <Card>
            <DateField
                label={t('missionForm.start')}
                value={startTime}
                minimumDate={minimumDate}
                onChange={onChangeStart}
                error={startError}
            />
            <DateField
                label={t('missionForm.expectedEnd')}
                value={expectedEndTime}
                minimumDate={fromLocalIso(startTime) ?? minimumDate}
                onChange={onChangeEnd}
                error={endError}
            />
            <AppText variant="caption">{t('missionForm.timeHint')}</AppText>
            <AppText variant="caption" style={deadline?.late ? styles.error : undefined}>
                {t('permit.filing.rule')}
                {deadline
                    ? ` ${t(deadline.late ? 'permit.filing.late' : 'permit.filing.due', {date: formatDate(deadline.date, {dateStyle: 'medium'})})}`
                    : ''}
            </AppText>

            {clearance === 'NO_GO' || clearance === 'CAUTION' ? (
                <View style={styles.windowsHeader}>
                    <Badge
                        label={t(`weather.clearance.${clearance}`)}
                        background={clearance === 'NO_GO' ? colors.dangerLight : colors.warningLight}
                        color={clearance === 'NO_GO' ? colors.danger : colors.warning}
                    />
                </View>
            ) : null}

            {recommendedWindows.length > 0 && (
                <View style={styles.windowsSection}>
                    <View style={styles.windowsHeader}>
                        <CloudSun size={15} color={colors.slateDark} strokeWidth={1.5}/>
                        <AppText variant="small" style={styles.dateLabel}>
                            {t('mobile.missions.safeWindowsTitle')}
                        </AppText>
                    </View>
                    <View style={styles.windowsRow}>
                        {recommendedWindows.map(win => {
                            const selected = startTime.slice(0, 16) === win.startTime.slice(0, 16);
                            return (
                                <Pressable
                                    key={win.startTime}
                                    accessibilityRole="button"
                                    accessibilityState={{selected}}
                                    onPress={() => onSelectWindow(win.startTime)}
                                    style={({pressed}) => [
                                        styles.windowChip,
                                        selected && styles.windowChipActive,
                                        pressed && styles.pressed,
                                    ]}>
                                    <ScaledText
                                        style={[
                                            styles.windowChipText,
                                            selected && styles.windowChipTextActive,
                                        ]}>
                                        {formatDate(win.startTime, {dateStyle: 'short', timeStyle: 'short'})} · {win.safetyScore}%
                                    </ScaledText>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
            )}
        </Card>
    );
}

const styles = StyleSheet.create({
    error: {color: colors.danger},
    dateField: {gap: spacing.xs},
    dateRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm},
    dateLabel: {fontWeight: '600', color: colors.text},
    pickerAlign: {marginLeft: 'auto'},
    windowsSection: {gap: spacing.xs, paddingTop: spacing.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border},
    windowsHeader: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    windowsRow: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs},
    windowChip: {minHeight: 36, justifyContent: 'center', borderRadius: radius.control, borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: spacing.sm},
    windowChipActive: {backgroundColor: colors.slateDark, borderColor: colors.slateDark},
    windowChipText: {fontSize: font.caption, fontWeight: '600', color: colors.text},
    windowChipTextActive: {color: colors.white},
    pressed: {opacity: 0.75},
});
