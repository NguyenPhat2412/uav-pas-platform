import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Megaphone, Send, X} from 'lucide-react-native';
import {AppText, Badge, Button, Card, EmptyState, LoadingState, SectionTitle, TextField} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {bidStatusLabel, formatVndCompact, initialBidForm} from '@/shared/forms/marketplace-forms';
import type {MissionBid, MissionBidCreateInput} from '@/shared/types/marketplace.types';
import type {Mission} from '@/shared/types/mission.types';
import {colors, spacing} from '@/styles/tokens';

export function ProviderRfqBiddingList({
    rfqs,
    myBids,
    isPending,
    submitting,
    rfqEnabled = true,
    onSubmitBid,
}: {
    rfqs: Mission[];
    myBids: MissionBid[];
    isPending: boolean;
    submitting: boolean;
    rfqEnabled?: boolean;
    onSubmitBid: (missionId: number, payload: MissionBidCreateInput, onDone: () => void) => void;
}) {
    const {t} = useI18n();
    const toast = useToast();
    const [activeRfqId, setActiveRfqId] = useState<number | null>(null);
    const [bidForm, setBidForm] = useState<MissionBidCreateInput>(initialBidForm);

    if (!rfqEnabled) {
        return <EmptyState icon={Megaphone} message={t('mobile.sync.rfqDisabledNotice')}/>;
    }
    if (isPending) return <LoadingState/>;

    const openForm = (rfqId: number) => {
        setBidForm(initialBidForm());
        setActiveRfqId(rfqId);
    };

    const submit = (rfqId: number) => {
        const price = Math.round(Number(bidForm.proposedPriceVnd));
        if (!Number.isFinite(price) || price < 50_000) {
            toast.show(t('mobile.sync.bidPriceMinError'), 'error');
            return;
        }
        if (!bidForm.proposalNote.trim()) {
            toast.show(t('mobile.sync.bidNoteRequired'), 'error');
            return;
        }
        const hours = Math.min(720, Math.max(1, Math.round(Number(bidForm.estimatedDeliveryHours ?? 24) || 24)));
        onSubmitBid(
            rfqId,
            {
                ...bidForm,
                proposedPriceVnd: price,
                estimatedDeliveryHours: hours,
                proposalNote: bidForm.proposalNote.trim(),
                proposedUavModel: bidForm.proposedUavModel?.trim() || undefined,
            },
            () => {
                setActiveRfqId(null);
                setBidForm(initialBidForm());
            },
        );
    };

    const closedBids = myBids.filter(b => !rfqs.some(r => r.id === b.missionId));

    return (
        <>
            {rfqs.length === 0 ? (
                <EmptyState icon={Megaphone} message={t('mobile.provider.noOpenRfqs')}/>
            ) : (
                rfqs.map(rfq => {
                    const existingBid = myBids.find(b => b.missionId === rfq.id);
                    const bidding = activeRfqId === rfq.id;
                    return (
                        <Card key={rfq.id}>
                            <AppText variant="caption" style={styles.bold}>
                                {rfq.code}
                            </AppText>
                            <AppText variant="title">{rfq.title}</AppText>
                            <AppText variant="caption">{rfq.locationName}</AppText>
                            {rfq.description ? <AppText variant="small">{rfq.description}</AppText> : null}
                            {existingBid ? (
                                <Badge
                                    label={`${formatVndCompact(existingBid.proposedPriceVnd)} · ${bidStatusLabel(existingBid.status)}`}
                                    background={colors.primaryLight}
                                    color={colors.primary}
                                />
                            ) : bidding ? (
                                <View style={styles.stack}>
                                    <TextField
                                        label={t('mobile.provider.bidPriceLabel')} required
                                        keyboardType="number-pad"
                                        value={bidForm.proposedPriceVnd ? String(bidForm.proposedPriceVnd) : ''}
                                        onChangeText={val =>
                                            setBidForm(prev => ({
                                                ...prev,
                                                proposedPriceVnd: Number(val.replace(/\D/g, '')) || 0,
                                            }))
                                        }
                                    />
                                    <TextField
                                        label={t('mobile.sync.bidDeliveryHoursLabel')} optional
                                        keyboardType="number-pad"
                                        value={bidForm.estimatedDeliveryHours ? String(bidForm.estimatedDeliveryHours) : ''}
                                        onChangeText={val =>
                                            setBidForm(prev => ({
                                                ...prev,
                                                estimatedDeliveryHours: Number(val.replace(/\D/g, '')) || 0,
                                            }))
                                        }
                                    />
                                    <TextField
                                        label={t('mobile.provider.bidUavModelLabel')} optional
                                        value={bidForm.proposedUavModel ?? ''}
                                        onChangeText={val =>
                                            setBidForm(prev => ({...prev, proposedUavModel: val}))
                                        }
                                    />
                                    <TextField
                                        label={t('mobile.provider.bidNoteLabel')} required
                                        multiline
                                        value={bidForm.proposalNote}
                                        onChangeText={val =>
                                            setBidForm(prev => ({...prev, proposalNote: val}))
                                        }
                                    />
                                    <View style={styles.row}>
                                        <Button
                                            size="sm"
                                            tone="secondary"
                                            icon={X}
                                            disabled={submitting}
                                            label={t('common.cancel')}
                                            onPress={() => setActiveRfqId(null)}
                                        />
                                        <Button
                                            size="sm"
                                            icon={Send}
                                            style={styles.flex}
                                            loading={submitting}
                                            label={t('mobile.provider.sendBidBtn')}
                                            onPress={() => submit(rfq.id)}
                                        />
                                    </View>
                                </View>
                            ) : (
                                <Button
                                    size="sm"
                                    tone="secondary"
                                    icon={Megaphone}
                                    label={t('mobile.provider.openBidFormBtn')}
                                    onPress={() => openForm(rfq.id)}
                                />
                            )}
                        </Card>
                    );
                })
            )}
            {closedBids.length > 0 ? (
                <>
                    <SectionTitle title={t('mobile.sync.mySubmittedBidsTitle')}/>
                    {closedBids.map(bid => (
                        <Card key={bid.id}>
                            <View style={styles.rowBetween}>
                                <AppText variant="small" style={styles.bold}>
                                    #{bid.missionId}
                                </AppText>
                                <Badge
                                    label={bidStatusLabel(bid.status)}
                                    background={bid.status === 'REJECTED' ? colors.dangerLight : colors.primaryLight}
                                    color={bid.status === 'REJECTED' ? colors.danger : colors.primary}
                                />
                            </View>
                            <AppText variant="title" style={styles.price}>
                                {formatVndCompact(bid.proposedPriceVnd)}
                            </AppText>
                            {bid.proposalNote ? <AppText variant="caption">{bid.proposalNote}</AppText> : null}
                        </Card>
                    ))}
                </>
            ) : null}
        </>
    );
}

const styles = StyleSheet.create({
    stack: {gap: spacing.xs, paddingTop: spacing.xs},
    row: {flexDirection: 'row', gap: spacing.xs},
    rowBetween: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm},
    flex: {flex: 1},
    bold: {fontWeight: '600', color: colors.text},
    price: {color: colors.primary, fontWeight: '600'},
});
