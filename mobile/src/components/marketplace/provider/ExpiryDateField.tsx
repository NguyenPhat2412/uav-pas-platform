import React from 'react';
import {StyleSheet, View} from 'react-native';
import {FieldLabel} from '@/components/ui';
import {CrossPlatformDateTimePicker} from '@/components/ui/CrossPlatformDateTimePicker';
import {fromLocalIso} from '@/forms/mission-draft';
import {localIsoDate} from '@/shared/lib/credential-expiry';
import {spacing} from '@/styles/tokens';

/** Expiry date as YYYY-MM-DD; '' until the user picks one (the picker then shows today). */
export function ExpiryDateField({label, value, onChange}: {
    label: string;
    value: string;
    onChange: (isoDate: string) => void;
}) {
    return (
        <View style={styles.row}>
            <FieldLabel label={label} required/>
            <CrossPlatformDateTimePicker
                label={label}
                mode="date"
                value={fromLocalIso(`${value}T00:00`) ?? new Date()}
                minimumDate={new Date()}
                onChange={date => onChange(localIsoDate(date))}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
});
