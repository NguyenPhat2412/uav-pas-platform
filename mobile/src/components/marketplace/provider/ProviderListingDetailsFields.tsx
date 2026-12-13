import React from 'react';
import {StyleSheet, View} from 'react-native';
import {TextField} from '@/components/ui';
import {ProvinceSelectField} from '@/components/ui/ProvinceSelectField';
import {useI18n} from '@/providers/I18nContext';
import type {MarketplaceListingUpsertInput} from '@/shared/types/marketplace.types';
import {spacing} from '@/styles/tokens';

type SetField = <K extends keyof MarketplaceListingUpsertInput>(key: K, value: MarketplaceListingUpsertInput[K]) => void;

/** Empty input clears an optional whole number instead of sending 0. */
const optionalInt = (val: string) => (val.trim() ? Number(val.replace(/\D/g, '')) || undefined : undefined);

/** Validates listing fields against backend MarketplaceListingUpsertRequest bounds; returns i18n error key or null. */
export function validateListingFormInput(form: MarketplaceListingUpsertInput): string | null {
    if (!form.title.trim()) return 'mobile.provider.listingTitleRequired';
    if (!Number.isFinite(form.basePriceVnd) || form.basePriceVnd < 10_000) return 'mobile.sync.listingPriceMinError';
    const minUnits = Number(form.minBookingUnits ?? 1);
    const rad = form.serviceRadiusKm;
    const onSite = form.onSiteSlaHours;
    const delivery = form.deliverySlaHours;
    if (
        !Number.isFinite(minUnits) || minUnits < 0.5 ||
        (rad != null && (rad < 5 || rad > 2000)) ||
        (onSite != null && (onSite < 1 || onSite > 720)) ||
        (delivery != null && (delivery < 1 || delivery > 720))
    ) {
        return 'mobile.sync.listingBoundsError';
    }
    const coverImageUrl = form.coverImageUrl?.trim();
    if (coverImageUrl && !/^https?:\/\//i.test(coverImageUrl)) return 'mobile.provider.coverImageHttpsRequired';
    return null;
}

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
                    <ProvinceSelectField
                        label={t('mobile.provider.provinceLabel')}
                        required
                        value={form.province}
                        onChange={val => set('province', val)}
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
