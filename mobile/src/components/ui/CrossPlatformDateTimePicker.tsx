import React, {useState} from 'react';
import {Platform, Pressable, StyleSheet} from 'react-native';
import DateTimePicker, {type DateTimePickerEvent} from '@react-native-community/datetimepicker';
import {Calendar} from 'lucide-react-native';
import {ScaledText} from '@/components/ui';
import {colors, font, radius, spacing} from '@/styles/tokens';

function safeDate(date: Date): Date {
    return date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
}

function formatDateTime(date: Date, mode: 'datetime' | 'date'): string {
    const valid = safeDate(date);
    const pad = (n: number) => String(n).padStart(2, '0');
    const day = `${pad(valid.getDate())}/${pad(valid.getMonth() + 1)}/${valid.getFullYear()}`;
    return mode === 'date' ? day : `${day} ${pad(valid.getHours())}:${pad(valid.getMinutes())}`;
}

/**
 * Cross-platform DateTime picker: renders inline compact datetime/date picker on iOS,
 * and a button that sequences Android's supported `date` -> `time` native dialogs
 * with distinct keys so Android remounts cleanly between steps.
 */
export function CrossPlatformDateTimePicker({
    label,
    value,
    onChange,
    mode = 'datetime',
    minuteInterval = 5,
    minimumDate,
    maximumDate,
}: {
    label: string;
    value: Date;
    onChange: (next: Date) => void;
    mode?: 'datetime' | 'date';
    minuteInterval?: 1 | 2 | 3 | 4 | 5 | 6 | 10 | 12 | 15 | 20 | 30;
    minimumDate?: Date;
    maximumDate?: Date;
}) {
    const validValue = safeDate(value);
    const [androidStep, setAndroidStep] = useState<'date' | 'time' | null>(null);
    const [pendingDate, setPendingDate] = useState<Date>(validValue);

    if (Platform.OS !== 'android') {
        return (
            <DateTimePicker
                value={validValue}
                mode={mode}
                display="compact"
                minuteInterval={minuteInterval}
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                accentColor={colors.primary}
                accessibilityLabel={label}
                onChange={(_event, selected) => {
                    if (selected && !Number.isNaN(selected.getTime())) onChange(selected);
                }}
            />
        );
    }

    const handleAndroidChange = (event: DateTimePickerEvent, selected?: Date) => {
        if (event.type !== 'set' || !selected || Number.isNaN(selected.getTime())) {
            setAndroidStep(null);
            return;
        }
        if (androidStep === 'date') {
            const merged = new Date(validValue);
            merged.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
            if (mode === 'date') {
                setAndroidStep(null);
                onChange(merged);
            } else {
                setPendingDate(merged);
                setAndroidStep('time');
            }
        } else {
            const merged = new Date(pendingDate);
            merged.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
            setAndroidStep(null);
            onChange(merged);
        }
    };

    return (
        <>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => {
                    setPendingDate(validValue);
                    setAndroidStep('date');
                }}
                style={styles.androidBtn}
            >
                <Calendar size={14} color={colors.primary} strokeWidth={1.5}/>
                <ScaledText style={styles.androidText}>{formatDateTime(validValue, mode)}</ScaledText>
            </Pressable>
            {androidStep !== null && (
                <DateTimePicker
                    key={androidStep}
                    value={androidStep === 'date' ? validValue : pendingDate}
                    mode={androidStep}
                    display="default"
                    is24Hour
                    minuteInterval={minuteInterval}
                    minimumDate={androidStep === 'date' ? minimumDate : undefined}
                    maximumDate={androidStep === 'date' ? maximumDate : undefined}
                    onChange={handleAndroidChange}
                />
            )}
        </>
    );
}

const styles = StyleSheet.create({
    androidBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        minHeight: 36,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: colors.inputBorder,
        backgroundColor: colors.surface,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
    },
    androidText: {
        fontSize: font.caption,
        fontWeight: '600',
        color: colors.text,
    },
});
