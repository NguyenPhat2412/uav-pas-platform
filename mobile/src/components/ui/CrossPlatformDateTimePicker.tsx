import React, {useState} from 'react';
import {Platform, Pressable, StyleSheet} from 'react-native';
import DateTimePicker, {type DateTimePickerEvent} from '@react-native-community/datetimepicker';
import {Calendar} from 'lucide-react-native';
import {ScaledText} from '@/components/ui';
import {colors, font, radius, spacing} from '@/styles/tokens';

function formatDateTime(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Cross-platform DateTime picker: renders inline compact datetime picker on iOS,
 * and a button that sequences Android's supported `date` -> `time` native dialogs
 * without crashing or looping on mount.
 */
export function CrossPlatformDateTimePicker({
    label,
    value,
    onChange,
    minuteInterval = 5,
}: {
    label: string;
    value: Date;
    onChange: (next: Date) => void;
    minuteInterval?: 1 | 2 | 3 | 4 | 5 | 6 | 10 | 12 | 15 | 20 | 30;
}) {
    const [androidStep, setAndroidStep] = useState<'date' | 'time' | null>(null);
    const [pendingDate, setPendingDate] = useState<Date>(value);

    if (Platform.OS !== 'android') {
        return (
            <DateTimePicker
                value={value}
                mode="datetime"
                display="compact"
                minuteInterval={minuteInterval}
                accentColor={colors.primary}
                onChange={(_event, selected) => {
                    if (selected) onChange(selected);
                }}
            />
        );
    }

    const handleAndroidChange = (event: DateTimePickerEvent, selected?: Date) => {
        if (event.type !== 'set' || !selected) {
            setAndroidStep(null);
            return;
        }
        if (androidStep === 'date') {
            const merged = new Date(value);
            merged.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
            setPendingDate(merged);
            setAndroidStep('time');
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
                    setPendingDate(value);
                    setAndroidStep('date');
                }}
                style={styles.androidBtn}
            >
                <Calendar size={14} color={colors.primary}/>
                <ScaledText style={styles.androidText}>{formatDateTime(value)}</ScaledText>
            </Pressable>
            {androidStep !== null && (
                <DateTimePicker
                    value={androidStep === 'date' ? value : pendingDate}
                    mode={androidStep}
                    display="default"
                    minuteInterval={minuteInterval}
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
