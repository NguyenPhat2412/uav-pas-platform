import React from 'react';
import {Image, Pressable, StyleSheet, View} from 'react-native';
import {ChevronRight, Edit3, Eye, Layers, Pause, Play, Trash2} from 'lucide-react-native';
import {resolveListingCoverSource} from '@/components/marketplace/catalog/listing-cover';
import {AppText, Badge, Button, Card} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {
    formatVndCompact,
    listingTypeLabel,
    moderationStatusLabel,
    pricingUnitLabel,
} from '@/shared/forms/marketplace-forms';
import type {MarketplaceListing} from '@/shared/types/marketplace.types';
import {cleanEntityName} from '@/utils/clean-text';
import {colors, radius, spacing} from '@/styles/tokens';

export function ProviderListingCard({
    item,
    providerVerified = true,
    togglingPause,
    deleting,
    onPreview,
    onEdit,
    onTogglePause,
    onDelete,
}: {
    item: MarketplaceListing;
    providerVerified?: boolean;
    togglingPause: boolean;
    deleting: boolean;
    onPreview: () => void;
    onEdit: () => void;
    onTogglePause: () => void;
    onDelete: () => void;
}) {
    const {t} = useI18n();
    const cover = resolveListingCoverSource(item);
    const cleanTitle = cleanEntityName(item.title);
    const canPreview = Boolean(item.slug && item.moderationStatus === 'PUBLISHED' && providerVerified);

    return (
        <Card style={styles.itemCard}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={cleanTitle}
                onPress={canPreview ? onPreview : onEdit}
                style={({pressed}) => [styles.itemTop, pressed && styles.pressed]}>
                {cover ? (
                    <Image source={cover} style={styles.thumb} resizeMode="cover" accessibilityLabel={cleanTitle}/>
                ) : (
                    <View style={styles.thumbFallback}>
                        <Layers size={22} color={colors.primary} strokeWidth={1.5}/>
                    </View>
                )}
                <View style={styles.flex}>
                    <View style={styles.badgeRow}>
                        <Badge label={listingTypeLabel(item.listingType)} background={colors.slateLight} color={colors.slateDark}/>
                        <Badge
                            label={moderationStatusLabel(item.moderationStatus)}
                            background={
                                item.moderationStatus === 'PUBLISHED'
                                    ? colors.primaryLight
                                    : item.moderationStatus === 'REJECTED'
                                      ? colors.dangerLight
                                      : colors.slateLight
                            }
                            color={
                                item.moderationStatus === 'PUBLISHED'
                                    ? colors.primary
                                    : item.moderationStatus === 'REJECTED'
                                      ? colors.danger
                                      : colors.textSecondary
                            }
                        />
                    </View>
                    <View style={styles.titleRow}>
                        <AppText variant="title" numberOfLines={2} style={[styles.itemTitle, styles.flex]}>
                            {cleanTitle}
                        </AppText>
                        <ChevronRight size={17} color={colors.muted} strokeWidth={1.5}/>
                    </View>
                    <AppText variant="title" style={styles.price} numberOfLines={1}>
                        {formatVndCompact(item.basePriceVnd)} / {pricingUnitLabel(item.pricingModel)}
                    </AppText>
                </View>
            </Pressable>

            {item.moderationNote ? (
                <AppText variant="caption" style={styles.danger}>
                    {item.moderationNote}
                </AppText>
            ) : null}

            <View style={styles.rowWrap}>
                {canPreview ? (
                    <Button size="sm" tone="secondary" icon={Eye} label={t('mobile.provider.previewListingBtn')} onPress={onPreview}/>
                ) : null}
                <Button size="sm" tone="secondary" icon={Edit3} label={t('mobile.provider.editListingBtn')} onPress={onEdit}/>
                {(item.moderationStatus === 'PUBLISHED' || item.moderationStatus === 'PAUSED') && (
                    <Button
                        size="sm"
                        tone="secondary"
                        style={styles.flex}
                        icon={item.moderationStatus === 'PAUSED' ? Play : Pause}
                        loading={togglingPause}
                        label={item.moderationStatus === 'PAUSED' ? t('mobile.provider.resumeListingBtn') : t('mobile.provider.pauseListingBtn')}
                        onPress={onTogglePause}
                    />
                )}
                <Button
                    size="sm"
                    tone="ghost"
                    icon={Trash2}
                    loading={deleting}
                    label={t('mobile.overnight.deleteListingBtn')}
                    onPress={onDelete}
                />
            </View>
        </Card>
    );
}

const styles = StyleSheet.create({
    itemCard: {padding: spacing.md, gap: spacing.sm},
    itemTop: {flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start'},
    thumb: {width: 72, height: 72, borderRadius: radius.control, backgroundColor: colors.slateLight},
    thumbFallback: {
        width: 72,
        height: 72,
        borderRadius: radius.control,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    itemTitle: {fontSize: 15, lineHeight: 20, marginTop: spacing.xs},
    titleRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    rowWrap: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm},
    flex: {flex: 1},
    badgeRow: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs},
    price: {color: colors.primary, fontWeight: '600', marginTop: spacing.xxs},
    danger: {color: colors.danger, fontWeight: '600'},
    pressed: {opacity: 0.75},
});
