import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Building2, CheckCircle2, Layers, Wallet, XCircle} from 'lucide-react-native';
import {
    AppText,
    Badge,
    Button,
    Card,
    EmptyState,
    ErrorState,
    LoadingState,
    SectionTitle,
    TextField,
} from '@/components/ui';
import {GlassSelectCards, type GlassOption} from '@/components/ui/GlassSelect';
import {
    useAdminMarketplaceListings,
    useAdminMarketplaceMutations,
    useAdminMarketplacePayouts,
    useAdminMarketplaceProviders,
} from '@/hooks/useAdminMarketplaceMobile';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {
    extractActionableError,
    formatVndCompact,
    listingTypeLabel,
} from '@/shared/forms/marketplace-forms';
import {colors, spacing} from '@/styles/tokens';

type ModQueue = 'PROVIDERS' | 'LISTINGS' | 'PAYOUTS';

export function AdminMarketplaceTabContent() {
    const {t} = useI18n();
    const {user: currentUser, can} = useAuth();
    const toast = useToast();
    const canMod = can('MARKETPLACE_MODERATE');
    const canPayout = can('PAYOUT_MANAGE');
    const [queue, setQueue] = useState<ModQueue>(canMod ? 'PROVIDERS' : 'PAYOUTS');
    const [notes, setNotes] = useState<Record<string, string>>({});
    const [refs, setRefs] = useState<Record<number, string>>({});

    const providersQuery = useAdminMarketplaceProviders('PENDING_REVIEW');
    const listingsQuery = useAdminMarketplaceListings('PENDING_REVIEW');
    const payoutsQuery = useAdminMarketplacePayouts('PENDING');
    const mutations = useAdminMarketplaceMutations();

    const providers = providersQuery.data?.content ?? [];
    const listings = listingsQuery.data?.content ?? [];
    const payouts = payoutsQuery.data?.content ?? [];

    const queueOptions: GlassOption<ModQueue>[] = [
        ...(canMod
            ? [
                  {value: 'PROVIDERS' as const, label: t('mobile.adminQuick.marketplace.kycTab'), badge: `${providers.length}`, icon: Building2},
                  {value: 'LISTINGS' as const, label: t('mobile.adminQuick.marketplace.listingsTab'), badge: `${listings.length}`, icon: Layers},
              ]
            : []),
        ...(canPayout
            ? [{value: 'PAYOUTS' as const, label: t('mobile.adminQuick.marketplace.payoutsTab'), badge: `${payouts.length}`, icon: Wallet}]
            : []),
    ];

    if (queueOptions.length === 0) return null;
    const effectiveQueue: ModQueue = queueOptions.some(option => option.value === queue) ? queue : queueOptions[0].value;
    const showErr = (err: unknown) => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error');
    const okToast = () => toast.show(t('mobile.adminQuick.marketplace.moderatedToast'), 'success');
    const clearNote = (key: string) => setNotes(prev => ({...prev, [key]: ''}));

    return (
        <>
            <GlassSelectCards<ModQueue> columns={1} value={effectiveQueue} options={queueOptions} onChange={setQueue}/>

            {effectiveQueue === 'PROVIDERS' ? (
                providersQuery.isLoading ? (
                    <LoadingState/>
                ) : providersQuery.isError ? (
                    <ErrorState message={extractActionableError(providersQuery.error, t('mobile.provider.saveError'))} retryLabel={t('common.retry')} onRetry={() => void providersQuery.refetch()}/>
                ) : providers.length === 0 ? (
                    <EmptyState icon={Building2} message={t('mobile.adminQuick.marketplace.emptyKyc')}/>
                ) : (
                    providers.map(prov => {
                        const key = `p-${prov.id}`;
                        const note = notes[key] ?? '';
                        const isSelf = currentUser?.id != null && prov.userId === currentUser.id;
                        const busyRow = mutations.moderateProvider.isPending && mutations.moderateProvider.variables?.id === prov.id;
                        return (
                            <Card key={prov.id}>
                                <AppText variant="title">{prov.displayName}</AppText>
                                <AppText variant="caption">
                                    {prov.providerType === 'COMPANY' ? t('mobile.provider.typeCompany') : t('mobile.provider.typeIndividual')} · {prov.province} · {prov.taxOrIdNumber ?? '—'}
                                </AppText>
                                {isSelf ? (
                                    <AppText variant="caption" style={styles.danger}>{t('mobile.sync.adminSelfModerationNotice')}</AppText>
                                ) : null}
                                <TextField
                                    label={t('missionForm.notes')} optional
                                    placeholder={t('mobile.adminQuick.marketplace.notePlaceholder')}
                                    value={note}
                                    onChangeText={val => setNotes(prev => ({...prev, [key]: val}))}
                                />
                                <View style={styles.row}>
                                    <Button
                                        size="sm"
                                        icon={CheckCircle2}
                                        style={styles.flex}
                                        disabled={isSelf || busyRow}
                                        loading={busyRow && mutations.moderateProvider.variables?.payload.status === 'VERIFIED'}
                                        label={t('mobile.adminQuick.marketplace.approveBtn')}
                                        onPress={() => mutations.moderateProvider.mutate(
                                            {id: prov.id, payload: {status: 'VERIFIED', reviewNote: note.trim() || undefined}},
                                            {onSuccess: () => { clearNote(key); okToast(); }, onError: showErr},
                                        )}
                                    />
                                    <Button
                                        size="sm"
                                        tone="danger"
                                        icon={XCircle}
                                        style={styles.flex}
                                        disabled={isSelf || !note.trim() || busyRow}
                                        loading={busyRow && mutations.moderateProvider.variables?.payload.status === 'REJECTED'}
                                        label={t('mobile.adminQuick.marketplace.rejectBtn')}
                                        onPress={() => {
                                            if (!note.trim()) { toast.show(t('mobile.sync.adminRejectReasonRequired'), 'error'); return; }
                                            mutations.moderateProvider.mutate(
                                                {id: prov.id, payload: {status: 'REJECTED', reviewNote: note.trim()}},
                                                {onSuccess: () => { clearNote(key); toast.show(t('mobile.sync.adminRejectedToast'), 'info'); }, onError: showErr},
                                            );
                                        }}
                                    />
                                </View>
                            </Card>
                        );
                    })
                )
            ) : effectiveQueue === 'LISTINGS' ? (
                listingsQuery.isLoading ? (
                    <LoadingState/>
                ) : listingsQuery.isError ? (
                    <ErrorState message={extractActionableError(listingsQuery.error, t('mobile.provider.saveError'))} retryLabel={t('common.retry')} onRetry={() => void listingsQuery.refetch()}/>
                ) : listings.length === 0 ? (
                    <EmptyState icon={Layers} message={t('mobile.adminQuick.marketplace.emptyListings')}/>
                ) : (
                    listings.map(item => {
                        const key = `l-${item.id}`;
                        const note = notes[key] ?? '';
                        const busyRow = mutations.moderateListing.isPending && mutations.moderateListing.variables?.id === item.id;
                        return (
                            <Card key={item.id}>
                                <Badge label={listingTypeLabel(item.listingType)} background={colors.slateLight} color={colors.slateDark}/>
                                <AppText variant="title">{item.title}</AppText>
                                <AppText variant="caption">
                                    {item.providerDisplayName} · {formatVndCompact(item.basePriceVnd)}
                                </AppText>
                                <TextField
                                    label={t('missionForm.notes')} optional
                                    placeholder={t('mobile.adminQuick.marketplace.notePlaceholder')}
                                    value={note}
                                    onChangeText={val => setNotes(prev => ({...prev, [key]: val}))}
                                />
                                <View style={styles.row}>
                                    <Button
                                        size="sm"
                                        icon={CheckCircle2}
                                        style={styles.flex}
                                        disabled={busyRow}
                                        loading={busyRow && mutations.moderateListing.variables?.payload.status === 'PUBLISHED'}
                                        label={t('mobile.adminQuick.marketplace.publishBtn')}
                                        onPress={() => mutations.moderateListing.mutate(
                                            {id: item.id, payload: {status: 'PUBLISHED', moderationNote: note.trim() || undefined}},
                                            {onSuccess: () => { clearNote(key); okToast(); }, onError: showErr},
                                        )}
                                    />
                                    <Button
                                        size="sm"
                                        tone="danger"
                                        icon={XCircle}
                                        style={styles.flex}
                                        disabled={!note.trim() || busyRow}
                                        loading={busyRow && mutations.moderateListing.variables?.payload.status === 'REJECTED'}
                                        label={t('mobile.adminQuick.marketplace.rejectBtn')}
                                        onPress={() => {
                                            if (!note.trim()) { toast.show(t('mobile.sync.adminRejectReasonRequired'), 'error'); return; }
                                            mutations.moderateListing.mutate(
                                                {id: item.id, payload: {status: 'REJECTED', moderationNote: note.trim()}},
                                                {onSuccess: () => { clearNote(key); toast.show(t('mobile.sync.adminRejectedToast'), 'info'); }, onError: showErr},
                                            );
                                        }}
                                    />
                                </View>
                            </Card>
                        );
                    })
                )
            ) : payoutsQuery.isLoading ? (
                <LoadingState/>
            ) : payoutsQuery.isError ? (
                <ErrorState message={extractActionableError(payoutsQuery.error, t('mobile.provider.saveError'))} retryLabel={t('common.retry')} onRetry={() => void payoutsQuery.refetch()}/>
            ) : payouts.length === 0 ? (
                <EmptyState icon={Wallet} message={t('mobile.adminQuick.marketplace.emptyPayouts')}/>
            ) : (
                payouts.map(payout => {
                    const ref = refs[payout.id] ?? '';
                    const key = `w-${payout.id}`;
                    const note = notes[key] ?? '';
                    const busyRow = mutations.processPayout.isPending && mutations.processPayout.variables?.id === payout.id;
                    return (
                        <Card key={payout.id}>
                            <SectionTitle
                                title={payout.code}
                                action={<Badge label={formatVndCompact(payout.amountVnd)} background={colors.primaryLight} color={colors.primary}/>}
                            />
                            <AppText variant="small">
                                {payout.providerDisplayName} · {payout.bankName} ({payout.bankAccountNumber})
                            </AppText>
                            <TextField
                                label={t('mobile.adminQuick.invoices.refLabel')} required
                                value={ref}
                                autoCapitalize="characters"
                                onChangeText={val => setRefs(prev => ({...prev, [payout.id]: val}))}
                            />
                            <TextField
                                label={t('missionForm.notes')} optional
                                placeholder={t('mobile.adminQuick.marketplace.notePlaceholder')}
                                value={note}
                                onChangeText={val => setNotes(prev => ({...prev, [key]: val}))}
                            />
                            <View style={styles.row}>
                                <Button
                                    size="sm"
                                    icon={CheckCircle2}
                                    style={styles.flex}
                                    disabled={!ref.trim() || busyRow}
                                    loading={busyRow && mutations.processPayout.variables?.payload.approve === true}
                                    label={t('mobile.adminQuick.marketplace.approveBtn')}
                                    onPress={() => mutations.processPayout.mutate(
                                        {id: payout.id, payload: {approve: true, bankTransferRef: ref.trim(), adminNote: note.trim() || undefined}},
                                        {
                                            onSuccess: () => {
                                                setRefs(prev => ({...prev, [payout.id]: ''}));
                                                clearNote(key);
                                                okToast();
                                            },
                                            onError: showErr,
                                        },
                                    )}
                                />
                                <Button
                                    size="sm"
                                    tone="danger"
                                    icon={XCircle}
                                    style={styles.flex}
                                    disabled={!note.trim() || busyRow}
                                    loading={busyRow && mutations.processPayout.variables?.payload.approve === false}
                                    label={t('mobile.adminQuick.marketplace.rejectBtn')}
                                    onPress={() => mutations.processPayout.mutate(
                                        {id: payout.id, payload: {approve: false, adminNote: note.trim()}},
                                        {
                                            onSuccess: () => {
                                                clearNote(key);
                                                toast.show(t('mobile.sync.adminPayoutRejectedToast'), 'info');
                                            },
                                            onError: showErr,
                                        },
                                    )}
                                />
                            </View>
                        </Card>
                    );
                })
            )}
        </>
    );
}

const styles = StyleSheet.create({
    row: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    flex: {flex: 1},
    danger: {color: colors.danger, fontWeight: '600'},
});
