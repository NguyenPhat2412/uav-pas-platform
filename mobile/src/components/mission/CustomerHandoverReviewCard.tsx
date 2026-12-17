import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {CheckCircle2, CheckSquare, Square, Star} from 'lucide-react-native';
import {AppText, Badge, Button, Card, FieldLabel, LoadingState, SectionTitle, TextField} from '@/components/ui';
import {useBilling} from '@/hooks/useCustomerBilling';
import {useMissionActions, useMissionReview} from '@/hooks/useCustomerMissions';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {missionFormError} from '@/shared/forms/mission-form';
import {colors, radius, spacing} from '@/styles/tokens';

function StarRow({
    label,
    value,
    disabled,
    onChange,
}: {
    label: string;
    value: number;
    disabled?: boolean;
    onChange: (next: number) => void;
}) {
    return (
        <View style={styles.starGroup}>
            <FieldLabel label={label} required/>
            <View style={styles.starRow}>
                {[1, 2, 3, 4, 5].map(score => {
                    const active = score <= value;
                    return (
                        <Pressable
                            key={score}
                            disabled={disabled}
                            accessibilityRole="button"
                            accessibilityLabel={`${label} ${score}/5`}
                            onPress={() => onChange(score)}
                            style={({pressed}) => [styles.starBtn, pressed && styles.pressed]}>
                            <Star
                                size={18}
                                color={active ? colors.primary : colors.inputBorder}
                                fill={active ? colors.primary : 'transparent'}
                             strokeWidth={1.5}/>
                        </Pressable>
                    );
                })}
                <AppText variant="small" style={styles.stepDone}>{value}/5</AppText>
            </View>
        </View>
    );
}

export function CustomerHandoverReviewCard({
    missionId,
    isMarketplace = false,
}: {
    missionId: number;
    isMarketplace?: boolean;
}) {
    const {t} = useI18n();
    const toast = useToast();
    const query = useMissionReview(missionId, true);
    const actions = useMissionActions();
    const {invoices} = useBilling();
    const [serverLocked, setServerLocked] = useState(false);
    const review = query.data;
    // shortcut: only the first invoice page is searched (same as MobileMissionMarketplaceCard); paginate if old orders lose the lock.
    const escrowReleased =
        invoices.data?.content.find(inv => inv.missionId === missionId)?.escrowStatus === 'RELEASED';
    // Backend: once escrow is released an existing review is immutable (409 REVIEW_LOCKED / ESCROW_ALREADY_RELEASED).
    const reviewLocked = serverLocked || (escrowReleased && Boolean(review?.reviewed));
    const lockedAccepted = serverLocked || escrowReleased || Boolean(review?.reviewed && review.deliverablesAccepted);
    const readOnly = reviewLocked || actions.upsertReview.isPending;

    const [overrides, setOverrides] = useState<{
        overall?: number;
        dataQuality?: number;
        timeliness?: number;
        accepted?: boolean;
        comment?: string;
    }>({});

    if (query.isPending && !review) {
        return <Card><LoadingState/></Card>;
    }

    const overall = overrides.overall ?? (review?.reviewed ? (review.overallRating ?? 5) : 5);
    const dataQuality =
        overrides.dataQuality ?? (review?.reviewed ? (review.dataQualityRating ?? review.overallRating ?? 5) : 5);
    const timeliness =
        overrides.timeliness ?? (review?.reviewed ? (review.timelinessRating ?? review.overallRating ?? 5) : 5);
    const accepted = lockedAccepted || (overrides.accepted ?? (review?.reviewed ? review.deliverablesAccepted === true : true));
    const comment = overrides.comment ?? (review?.reviewed ? (review.comment ?? '') : '');
    const AcceptIcon = accepted ? CheckSquare : Square;

    const saveReview = () => {
        actions.upsertReview.mutate(
            {
                id: missionId,
                data: {
                    overallRating: overall,
                    dataQualityRating: dataQuality,
                    timelinessRating: timeliness,
                    deliverablesAccepted: accepted,
                    comment: comment.trim() || undefined,
                },
            },
            {
                onSuccess: () => toast.show(t('capabilities.review.savedToast'), 'success'),
                onError: error => {
                    const code = (error as { code?: unknown } | null)?.code;
                    if (code === 'REVIEW_LOCKED' || code === 'ESCROW_ALREADY_RELEASED') {
                        setServerLocked(true);
                        toast.show(
                            code === 'ESCROW_ALREADY_RELEASED'
                                ? t('mobile.sync.escrowReleasedLock')
                                : t('mobile.escrow.reviewLockedHint'),
                            'error',
                        );
                        void invoices.refetch();
                        void query.refetch();
                        return;
                    }
                    toast.show(missionFormError(error, t), 'error');
                },
            },
        );
    };

    return (
        <Card>
            <SectionTitle
                title={t('capabilities.review.title')}
                action={
                    <Badge
                        icon={review?.reviewed && review.deliverablesAccepted ? CheckCircle2 : undefined}
                        label={
                            review?.reviewed && review.deliverablesAccepted
                                ? t('capabilities.review.acceptedBadge')
                                : t('capabilities.review.pendingBadge')
                        }
                        background={
                            review?.reviewed && review.deliverablesAccepted ? colors.slateDark : colors.primaryLight
                        }
                        color={review?.reviewed && review.deliverablesAccepted ? colors.white : colors.primary}
                    />
                }
            />

            <StarRow
                label={t('capabilities.review.overallRating')}
                value={overall}
                disabled={readOnly}
                onChange={val => setOverrides(prev => ({...prev, overall: val}))}
            />
            <StarRow
                label={t('capabilities.review.dataQuality')}
                value={dataQuality}
                disabled={readOnly}
                onChange={val => setOverrides(prev => ({...prev, dataQuality: val}))}
            />
            <StarRow
                label={t('capabilities.review.timeliness')}
                value={timeliness}
                disabled={readOnly}
                onChange={val => setOverrides(prev => ({...prev, timeliness: val}))}
            />

            <Pressable
                disabled={lockedAccepted}
                accessibilityRole="checkbox"
                accessibilityLabel={t('capabilities.review.acceptDeliverables')}
                accessibilityState={{checked: accepted, disabled: lockedAccepted}}
                onPress={() => setOverrides(prev => ({...prev, accepted: !accepted}))}
                style={({pressed}) => [styles.acceptRow, pressed && !lockedAccepted && styles.pressed]}>
                <AcceptIcon size={20} color={accepted ? colors.primary : colors.slate}/>
                <AppText variant="small" style={styles.flex}>{t('capabilities.review.acceptDeliverables')}</AppText>
            </Pressable>
            {isMarketplace || reviewLocked ? (
                <AppText variant="caption">
                    {reviewLocked
                        ? t('mobile.escrow.reviewLockedHint')
                        : lockedAccepted
                        ? t('mobile.escrow.acceptedLockedHint')
                        : accepted
                          ? t('mobile.escrow.acceptReleaseHint')
                          : t('mobile.escrow.rejectDisputeHint')}
                </AppText>
            ) : null}

            <TextField
                label={t('capabilities.review.commentLabel')} optional
                placeholder={t('capabilities.review.commentPlaceholder')}
                value={comment}
                onChangeText={val => setOverrides(prev => ({...prev, comment: val}))}
                editable={!readOnly}
                multiline
                maxLength={1500}
            />

            {reviewLocked ? null : (
                <Button
                    label={review?.reviewed ? t('capabilities.review.update') : t('capabilities.review.submit')}
                    icon={CheckCircle2}
                    loading={actions.upsertReview.isPending}
                    onPress={saveReview}
                />
            )}
        </Card>
    );
}

const styles = StyleSheet.create({
    flex: {flex: 1},
    stepDone: {color: colors.text, fontWeight: '600'},
    starGroup: {gap: spacing.xs},
    starRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    starBtn: {
        width: 34,
        height: 34,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: colors.inputBorder,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
    },
    acceptRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs},
    pressed: {opacity: 0.75},
});
