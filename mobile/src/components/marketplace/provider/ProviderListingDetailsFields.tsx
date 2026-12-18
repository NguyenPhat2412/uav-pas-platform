import React, {useState} from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {ImagePlus, Trash2} from 'lucide-react-native';
import {resolveListingCoverSource} from '@/components/marketplace/catalog/listing-cover';
import {pickKycPhoto, type PickedKycFile} from '@/components/marketplace/provider/kycFilePicker';
import {Button, FieldLabel, TextField} from '@/components/ui';
import {ProvinceSelectField} from '@/components/ui/ProvinceSelectField';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {extractActionableError} from '@/shared/forms/marketplace-forms';
import type {MarketplaceListingUpsertInput} from '@/shared/types/marketplace.types';
import {colors, radius, spacing} from '@/styles/tokens';

type SetField = <K extends keyof MarketplaceListingUpsertInput>(key: K, value: MarketplaceListingUpsertInput[K]) => void;

const MAX_COVER_BYTES = 5_000_000;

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
    if (
        coverImageUrl &&
        !/^https?:\/\//i.test(coverImageUrl) &&
        !coverImageUrl.startsWith('/api/v1/public/marketplace/covers/')
    ) {
        return 'mobile.provider.coverImageHttpsRequired';
    }
    return null;
}

/** Description, service area, cover image upload, SLA and specs of a listing (same fields as the web form). */
export function ProviderListingDetailsFields({
    form,
    set,
    onUploadCover,
}: {
    form: MarketplaceListingUpsertInput;
    set: SetField;
    onUploadCover?: (asset: PickedKycFile) => Promise<{mediaId: number; url: string}>;
}) {
    const {t} = useI18n();
    const toast = useToast();
    const [uploadingCover, setUploadingCover] = useState(false);
    const coverSource = resolveListingCoverSource({coverImageUrl: form.coverImageUrl, missionType: form.missionType});

    const handlePickCover = async () => {
        if (!onUploadCover || uploadingCover) return;
        let picked: PickedKycFile | null;
        try {
            picked = await pickKycPhoto();
        } catch (err) {
            toast.show(extractActionableError(err, t('mobile.provider.coverUploadError')), 'error');
            return;
        }
        if (!picked) return;
        if (picked.fileSize != null && picked.fileSize > MAX_COVER_BYTES) {
            toast.show(t('mobile.provider.coverTooLargeError'), 'error');
            return;
        }
        setUploadingCover(true);
        try {
            const uploaded = await onUploadCover(picked);
            set('coverImageUrl', uploaded.url);
            toast.show(t('mobile.provider.coverUploadedToast'), 'success');
        } catch (err) {
            toast.show(extractActionableError(err, t('mobile.provider.coverUploadError')), 'error');
        } finally {
            setUploadingCover(false);
        }
    };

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
            <View style={styles.coverField}>
                <FieldLabel label={t('mobile.provider.coverImageLabel')} optional/>
                {coverSource ? (
                    <Image
                        source={coverSource}
                        style={styles.coverPreview}
                        resizeMode="cover"
                        accessibilityIgnoresInvertColors
                    />
                ) : null}
                <View style={styles.coverActions}>
                    <Button
                        size="sm"
                        tone="secondary"
                        icon={ImagePlus}
                        loading={uploadingCover}
                        style={styles.flex}
                        label={t(coverSource ? 'mobile.provider.changeCoverBtn' : 'mobile.provider.pickCoverBtn')}
                        onPress={() => void handlePickCover()}
                    />
                    {coverSource ? (
                        <Button
                            size="sm"
                            tone="secondary"
                            icon={Trash2}
                            disabled={uploadingCover}
                            label={t('mobile.provider.removeCoverBtn')}
                            onPress={() => set('coverImageUrl', undefined)}
                        />
                    ) : null}
                </View>
            </View>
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
    coverField: {gap: spacing.xs},
    coverPreview: {
        width: '100%',
        height: 140,
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
    },
    coverActions: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
});
