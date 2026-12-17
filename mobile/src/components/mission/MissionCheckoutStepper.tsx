import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {ArrowRight, CalendarClock, Check, MapPin, ShieldCheck, Store} from 'lucide-react-native';
import {AppText, Badge, Card} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {
    estimateBookingSubtotal,
    formatVndCompact,
    pricingUnitLabel,
} from '@/shared/forms/marketplace-forms';
import {displayLabel} from '@/shared/lib/presentation';
import type {MarketplaceListing} from '@/shared/types/marketplace.types';
import type {MissionInput} from '@/shared/types/mission.types';
import {colors, font, radius, spacing} from '@/styles/tokens';

export type CheckoutStep = 1 | 2 | 3;

/**
 * Interactive 3-step progress header for the Flight Service booking wizard; `labels` reuses it for other 3-step flows.
 */
export function MissionCheckoutStepper({
    step,
    onSelectStep,
    labels,
}: {
    step: CheckoutStep;
    onSelectStep: (next: CheckoutStep) => void;
    labels?: [string, string, string];
}) {
    const {t} = useI18n();
    const [l1, l2, l3] = labels ?? [t('mobile.shop.step1Title'), t('mobile.shop.step2Title'), t('mobile.shop.step3Title')];
    const steps: { id: CheckoutStep; label: string }[] = [
        {id: 1, label: l1},
        {id: 2, label: l2},
        {id: 3, label: l3},
    ];

    return (
        <View style={styles.bar}>
            {steps.map((item, idx) => {
                const active = step === item.id;
                const done = step > item.id;
                return (
                    <React.Fragment key={item.id}>
                        <Pressable
                            accessibilityRole="tab"
                            accessibilityLabel={item.label}
                            accessibilityState={{selected: active}}
                            onPress={() => onSelectStep(item.id)}
                            style={({pressed}) => [
                                styles.stepPill,
                                active && styles.stepPillActive,
                                done && styles.stepPillDone,
                                pressed && styles.pressed,
                            ]}>
                            <View
                                style={[
                                    styles.dot,
                                    active && styles.dotActive,
                                    done && styles.dotDone,
                                ]}>
                                {done ? (
                                    <Check size={11} color={colors.white} strokeWidth={1.5}/>
                                ) : (
                                    <AppText
                                        variant="caption"
                                        style={[
                                            styles.dotNum,
                                            active && styles.dotNumActive,
                                        ]}>
                                        {item.id}
                                    </AppText>
                                )}
                            </View>
                            <AppText
                                variant="caption"
                                style={[
                                    styles.stepLabel,
                                    active && styles.stepLabelActive,
                                ]}
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                minimumFontScale={0.85}>
                                {item.label.replace(/^\d+\.\s*/, '')}
                            </AppText>
                        </Pressable>
                        {idx < steps.length - 1 ? (
                            <ArrowRight
                                size={12}
                                color={done ? colors.primary : colors.muted}
                                style={styles.arrow}
                             strokeWidth={1.5}/>
                        ) : null}
                    </React.Fragment>
                );
            })}
        </View>
    );
}

/**
 * Step 3 order review summary card displaying selected package/RFQ, location, schedule, and Escrow subtotal.
 */
export function MissionCheckoutSummaryCard({
    form,
    listing,
}: {
    form: MissionInput;
    listing?: MarketplaceListing | null;
}) {
    const {t, formatDate} = useI18n();
    const minUnits = Number(listing?.minBookingUnits || 1);
    const units = Math.max(Number(form.bookingUnits || minUnits), minUnits);
    const subtotal = listing
        ? estimateBookingSubtotal(Number(listing.basePriceVnd), units, minUnits)
        : null;
    const unitLabel = listing ? pricingUnitLabel(listing.pricingModel) : '';

    return (
        <Card style={styles.summaryCard}>
            <View style={styles.summaryHeader}>
                <AppText variant="title">{t('mobile.shop.summaryCardTitle')}</AppText>
                <Badge
                    icon={ShieldCheck}
                    label={t('mobile.shop.mallBadge')}
                    background={colors.primaryLight}
                    color={colors.primary}
                />
            </View>

            <AppText variant="body" style={styles.bold}>
                {form.title.trim() || displayLabel(form.missionType)}
            </AppText>

            {listing ? (
                <View style={styles.row}>
                    <Store size={15} color={colors.slateDark} strokeWidth={1.5}/>
                    <AppText variant="small" style={styles.flex} numberOfLines={1}>
                        {listing.title} · {units} {unitLabel}
                    </AppText>
                </View>
            ) : null}

            <View style={styles.row}>
                <MapPin size={15} color={colors.slateDark} strokeWidth={1.5}/>
                <AppText variant="small" style={styles.flex}>
                    {form.locationName.trim() || t('mobile.shop.summaryLocationUnset')}
                </AppText>
            </View>

            <View style={styles.row}>
                <CalendarClock size={15} color={colors.slateDark} strokeWidth={1.5}/>
                <AppText variant="small" style={styles.flex}>
                    {formatDate(form.startTime, {dateStyle: 'medium', timeStyle: 'short'})}
                </AppText>
            </View>

            {subtotal != null ? (
                <View style={styles.totalRow}>
                    <AppText variant="small">{t('mobile.marketplace.estimatedEscrow')}</AppText>
                    <AppText variant="title" style={styles.price}>
                        {formatVndCompact(subtotal)}
                    </AppText>
                </View>
            ) : null}
        </Card>
    );
}

const styles = StyleSheet.create({
    bar: {flexDirection: 'row', alignItems: 'center', gap: 4},
    arrow: {flexShrink: 0},
    stepPill: {
        flex: 1,
        height: 34,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xs,
        paddingHorizontal: spacing.xs6,
        borderRadius: radius.control,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
    },
    stepPillActive: {
        backgroundColor: colors.slate900,
        borderColor: colors.slate900,
    },
    stepPillDone: {
        backgroundColor: colors.primaryLight,
        borderColor: colors.primarySoftBorder,
    },
    dot: {
        width: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: colors.slateLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dotActive: {backgroundColor: colors.primary},
    dotDone: {backgroundColor: colors.primary},
    dotNum: {fontSize: 11, fontWeight: '600', color: colors.slateDark},
    dotNumActive: {color: colors.white},
    stepLabel: {fontSize: font.caption, fontWeight: '600', color: colors.slateDark, flexShrink: 1},
    stepLabelActive: {color: colors.white, fontWeight: '600'},
    summaryCard: {
        backgroundColor: colors.surface,
        borderColor: colors.primarySoftBorder,
        borderWidth: 1,
        gap: spacing.sm,
    },
    summaryHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.xs,
    },
    row: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    totalRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: spacing.sm,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    bold: {fontWeight: '600', color: colors.text},
    price: {color: colors.primary, fontWeight: '600'},
    flex: {flex: 1},
    pressed: {opacity: 0.75},
});
