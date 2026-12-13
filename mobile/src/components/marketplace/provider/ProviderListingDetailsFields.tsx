import React from 'react';
import {StyleSheet, View} from 'react-native';
import {TextField} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import type {MarketplaceListingUpsertInput} from '@/shared/types/marketplace.types';
import {spacing} from '@/styles/tokens';

type SetField = <K extends keyof MarketplaceListingUpsertInput>(key: K, value: MarketplaceListingUpsertInput[K]) => void;

/** Empty input clears an optional whole number instead of sending 0. */
const optionalInt = (val: string) => (val.trim() ? Number(val.replace(/\D/g, '')) || undefined : undefined);

/** Description, service area, cover image, SLA and specs of a listing (same fields as the web form). */
export function ProviderListingDetailsFields({form, set}: {form: MarketplaceListingUpsertInput; set: SetField}) {
    const {t} = useI18n();
    return (
        <>
            <TextField
                label={t('mobile.provider.listingDescriptionLabel')} optional
                multiline
                value={form.description ?? ''}
                onChangeText={val => set('description', val)}
                maxLength={4000}
            />
            <View style={styles.row}>
                <View style={styles.flex}>
                    <TextField
                        label={t('mobile.provider.provinceLabel')} required
                        value={form.province}
                        onChangeText={val => set('province', val)}
                        maxLength={80}
                    />
                </View>
                <View style={styles.flex}>
                    <TextField
                        label={t('mobile.provider.radiusKmLabel')} optional
                        keyboardType="number-pad"
                        value={form.serviceRadiusKm != null ? String(form.serviceRadiusKm) : ''}
                        onChangeText={val => set('serviceRadiusKm', optionalInt(val))}
                    />
                </View>
            </View>
            <TextField
                label={t('mobile.provider.coverImageUrlLabel')} optional
                placeholder="https://..."
                autoCapitalize="none"
                keyboardType="url"
                value={form.coverImageUrl ?? ''}
                onChangeText={val => set('coverImageUrl', val || undefined)}
                maxLength={500}
            />
            <View style={styles.row}>
                <View style={styles.flex}>
                    <TextField
                        label={t('mobile.provider.onSiteSlaLabel')} optional
                        keyboardType="number-pad"
                        value={form.onSiteSlaHours != null ? String(form.onSiteSlaHours) : ''}
                        onChangeText={val => set('onSiteSlaHours', optionalInt(val))}
                    />
                </View>
                <View style={styles.flex}>
                    <TextField
                        label={t('mobile.provider.deliverySlaLabel')} optional
                        keyboardType="number-pad"
                        value={form.deliverySlaHours != null ? String(form.deliverySlaHours) : ''}
                        onChangeText={val => set('deliverySlaHours', optionalInt(val))}
                    />
                </View>
            </View>
            <TextField
                label={t('mobile.marketplace.equipmentLabel')} optional
                value={form.equipmentSpecs ?? ''}
                onChangeText={val => set('equipmentSpecs', val)}
            />
            <TextField
                label={t('mobile.marketplace.deliverablesLabel')} optional
                value={form.deliverablesSummary ?? ''}
                onChangeText={val => set('deliverablesSummary', val)}
            />
        </>
    );
}

const styles = StyleSheet.create({
    row: {flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm},
    flex: {flex: 1},
});
