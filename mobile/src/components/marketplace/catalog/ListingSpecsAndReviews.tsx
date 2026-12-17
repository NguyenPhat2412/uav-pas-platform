import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {CheckCircle2, ChevronDown, ChevronUp, Star} from 'lucide-react-native';
import {AppText, Badge, Card, EmptyState, SectionTitle} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {formatVndCompact, pricingUnitLabel} from '@/shared/forms/marketplace-forms';
import type {MarketplaceListing, MarketplaceReview} from '@/shared/types/marketplace.types';
import {cleanDescriptionText, cleanEntityName} from '@/utils/clean-text';
import {colors, radius, spacing} from '@/styles/tokens';

/**
 * Deliverables checklist + technical specs (expanded by default for rentals/detailed packages) + customer reviews.
 */
export function ListingSpecsAndReviews({
    listing,
    reviews,
}: {
    listing: MarketplaceListing;
    reviews: MarketplaceReview[];
}) {
    const {t, formatDate} = useI18n();
    const isRental = listing.listingType === 'WET_LEASE' || listing.listingType === 'DRY_LEASE';
    const [specsOpen, setSpecsOpen] = useState(
        () => isRental || Boolean(listing.description || listing.equipmentSpecs),
    );
    const unitLabel = pricingUnitLabel(listing.pricingModel);
    const deposit = Number(listing.securityDepositVnd ?? 0);
    const checklistItems = [
        cleanDescriptionText(listing.deliverablesSummary) || t('mobile.overnight.deliverableItem1'),
        t('mobile.overnight.deliverableItem2'),
        t('mobile.overnight.deliverableItem3'),
    ];
    const SpecsIcon = specsOpen ? ChevronUp : ChevronDown;

    return (
        <>
            <Card>
                <SectionTitle title={t('mobile.overnight.whatYouGetTitle')}/>
                {checklistItems.map((item, idx) => (
                    <View key={idx} style={styles.checkRow}>
                        <CheckCircle2 size={15} color={colors.primary} strokeWidth={1.5}/>
                        <AppText variant="caption" style={styles.checkText} numberOfLines={2}>
                            {item}
                        </AppText>
                    </View>
                ))}
            </Card>

            <Card>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mobile.marketplace.specsAndDeliverables')}
                    accessibilityState={{expanded: specsOpen}}
                    onPress={() => setSpecsOpen(prev => !prev)}
                    style={({pressed}) => [styles.accordionHead, pressed && styles.pressed]}>
                    <AppText variant="title" style={styles.flex}>
                        {isRental
                            ? t('mobile.marketplace.rentalTermsTitle')
                            : t('mobile.marketplace.specsAndDeliverables')}
                    </AppText>
                    <SpecsIcon size={18} color={colors.muted}/>
                </Pressable>
                {specsOpen ? (
                    <View style={styles.specsBody}>
                        {isRental ? (
                            <View style={styles.rentalMetaGrid}>
                                <View style={styles.rentalMetaRow}>
                                    <AppText variant="caption">{t('mobile.marketplace.minDurationLabel')}</AppText>
                                    <AppText variant="small" style={styles.bold}>
                                        {listing.minBookingUnits || 1} {unitLabel}
                                    </AppText>
                                </View>
                                {deposit > 0 ? (
                                    <View style={styles.rentalMetaRow}>
                                        <AppText variant="caption">{t('mobile.marketplace.securityDepositLabel')}</AppText>
                                        <AppText variant="small" style={styles.depositVal}>
                                            {formatVndCompact(deposit)}
                                        </AppText>
                                    </View>
                                ) : null}
                            </View>
                        ) : null}
                        {listing.description ? (
                            <View style={styles.sectionBlock}>
                                <AppText variant="caption" style={styles.bold}>
                                    {t('mobile.marketplace.scopeTitle')}
                                </AppText>
                                <AppText variant="small">{cleanDescriptionText(listing.description)}</AppText>
                            </View>
                        ) : null}
                        <AppText variant="caption" style={styles.bold}>
                            {t('mobile.marketplace.equipmentLabel')}
                        </AppText>
                        <AppText variant="small">
                            {cleanDescriptionText(listing.equipmentSpecs) || t('mobile.marketplace.defaultEquipment')}
                        </AppText>
                    </View>
                ) : null}
            </Card>

            <SectionTitle title={t('mobile.marketplace.reviewsTitle', {count: reviews.length})}/>
            {reviews.length === 0 ? (
                <EmptyState icon={Star} message={t('mobile.marketplace.noReviews')}/>
            ) : (
                reviews.map(rev => (
                    <Card key={rev.id}>
                        <View style={styles.badgeRow}>
                            <AppText variant="small" style={[styles.bold, styles.flex]} numberOfLines={1}>
                                {cleanEntityName(rev.customerName)} · {cleanEntityName(rev.missionTitle)}
                            </AppText>
                            <Badge
                                icon={Star}
                                label={`${rev.overallRating ?? 5}/5`}
                                background={colors.primaryLight}
                                color={colors.primary}
                            />
                        </View>
                        {rev.comment ? <AppText variant="small">{rev.comment}</AppText> : null}
                        {rev.updatedAt ? (
                            <AppText variant="caption">
                                {formatDate(rev.updatedAt, {dateStyle: 'medium'})}
                            </AppText>
                        ) : null}
                    </Card>
                ))
            )}
        </>
    );
}

const styles = StyleSheet.create({
    checkRow: {flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs},
    checkText: {flex: 1, color: colors.slateDark, lineHeight: 17},
    accordionHead: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
    specsBody: {gap: spacing.xs, paddingTop: spacing.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border},
    badgeRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs},
    sectionBlock: {gap: spacing.xs, paddingBottom: spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border},
    bold: {fontWeight: '600', color: colors.text},
    depositVal: {fontWeight: '600', color: colors.primary},
    rentalMetaGrid: {
        backgroundColor: colors.slateLight,
        borderRadius: radius.control,
        padding: spacing.sm,
        gap: spacing.xs,
    },
    rentalMetaRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
    flex: {flex: 1},
    pressed: {opacity: 0.72},
});
