import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useRouter} from 'expo-router';
import {Award, Layers, Package, Plane, Plus, Save, Send, Tag, X} from 'lucide-react-native';
import {ProviderListingCard} from '@/components/marketplace/provider/ProviderListingCard';
import {ProviderListingDetailsFields, validateListingFormInput} from '@/components/marketplace/provider/ProviderListingDetailsFields';
import {ProviderTemplateQuickCard} from '@/components/marketplace/provider/ProviderTemplateQuickCard';
import {
    Button,
    Card,
    ChipGroup,
    EmptyState,
    ErrorState,
    LoadingState,
    Screen,
    SectionTitle,
    TextField,
    useConfirmDestructive,
} from '@/components/ui';
import {GlassSelectCards, GlassSelectField, type GlassOption} from '@/components/ui/GlassSelect';
import {
    useMyProviderListings,
    useMyProviderProfile,
    useProviderStudioMutations,
} from '@/hooks/useProviderStudio';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {
    extractActionableError,
    initialListingForm,
    LISTING_TYPE_OPTIONS,
    PRICING_MODEL_OPTIONS,
} from '@/shared/forms/marketplace-forms';
import {missionTypes} from '@/shared/forms/mission-form';
import {displayLabel} from '@/shared/lib/presentation';
import type {
    ListingType,
    MarketplaceListing,
    MarketplaceListingUpsertInput,
    PricingModel,
} from '@/shared/types/marketplace.types';
import type {MissionType} from '@/shared/types/mission.types';
import {spacing} from '@/styles/tokens';

type CreateMode = 'TEMPLATE' | 'CUSTOM';

export function ProviderListingsScreen() {
    const {t} = useI18n();
    const toast = useToast();
    const router = useRouter();
    const {defaultServiceRadiusKm} = useSiteInfo();
    const profileQuery = useMyProviderProfile();
    const listingsQuery = useMyProviderListings();
    const mutations = useProviderStudioMutations();
    const confirmDestructive = useConfirmDestructive();

    const [showCreate, setShowCreate] = useState(false);
    const [pullRefreshing, setPullRefreshing] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingStatus, setEditingStatus] = useState<string | null>(null);
    const [createMode, setCreateMode] = useState<CreateMode>('TEMPLATE');
    const [form, setForm] = useState<MarketplaceListingUpsertInput>(() =>
        initialListingForm(profileQuery.data?.province ?? 'Hà Nội', defaultServiceRadiusKm),
    );

    const resetForm = () => {
        setEditingId(null);
        setEditingStatus(null);
        setShowCreate(false);
        setCreateMode('TEMPLATE');
        setForm(initialListingForm(profileQuery.data?.province ?? 'Hà Nội', defaultServiceRadiusKm));
    };

    const openCreate = () => {
        setEditingId(null);
        setEditingStatus(null);
        setCreateMode('TEMPLATE');
        setForm(initialListingForm(profileQuery.data?.province ?? 'Hà Nội', defaultServiceRadiusKm));
        setShowCreate(true);
    };

    const startEditing = (item: MarketplaceListing) => {
        setEditingId(item.id);
        setEditingStatus(item.moderationStatus);
        setCreateMode('CUSTOM');
        setForm({
            categoryServiceId: item.categoryServiceId ?? undefined,
            title: item.title,
            summary: item.summary ?? '',
            description: item.description ?? '',
            listingType: item.listingType,
            missionType: item.missionType,
            pricingModel: item.pricingModel,
            basePriceVnd: Number(item.basePriceVnd ?? 0),
            minBookingUnits: Number(item.minBookingUnits ?? 1),
            securityDepositVnd: Number(item.securityDepositVnd ?? 0),
            province: item.province || profileQuery.data?.province || 'Hà Nội',
            serviceRadiusKm: item.serviceRadiusKm ?? defaultServiceRadiusKm,
            equipmentSpecs: item.equipmentSpecs ?? '',
            deliverablesSummary: item.deliverablesSummary ?? '',
            coverImageUrl: item.coverImageUrl ?? undefined,
            onSiteSlaHours: item.onSiteSlaHours ?? undefined,
            deliverySlaHours: item.deliverySlaHours ?? undefined,
            submitForReview: true,
        });
        setShowCreate(true);
    };

    const set = <K extends keyof MarketplaceListingUpsertInput>(
        key: K,
        value: MarketplaceListingUpsertInput[K],
    ) => setForm(prev => ({...prev, [key]: value}));

    const typeOptions: GlassOption<ListingType>[] = LISTING_TYPE_OPTIONS.map(opt => ({
        value: opt.value,
        label: opt.label,
        icon: opt.value === 'FLIGHT_SERVICE' ? Plane : opt.value === 'WET_LEASE' ? Award : Package,
    }));

    const missionOptions: GlassOption<MissionType>[] = missionTypes.map(type => ({
        value: type,
        label: displayLabel(type),
        icon: Layers,
    }));

    const pricingOptions: GlassOption<PricingModel>[] = PRICING_MODEL_OPTIONS.map(opt => ({
        value: opt.value,
        label: opt.label,
        badge: `/${opt.unitShort}`,
        icon: Tag,
    }));

    const submitListing = (submitForReview: boolean) => {
        const errorKey = validateListingFormInput(form);
        if (errorKey) {
            toast.show(t(errorKey), 'error');
            return;
        }
        const coverImageUrl = form.coverImageUrl?.trim() || undefined;
        const savedToast = submitForReview ? null : t('mobile.provider.listingDraftSavedToast');
        const payload: MarketplaceListingUpsertInput = {
            ...form,
            title: form.title.trim(),
            province: form.province.trim() || 'Hà Nội',
            securityDepositVnd: form.listingType === 'FLIGHT_SERVICE' ? 0 : Math.max(0, Number(form.securityDepositVnd ?? 0)),
            coverImageUrl,
            submitForReview,
        };
        if (editingId != null) {
            mutations.updateListing.mutate({id: editingId, payload}, {
                onSuccess: saved => {
                    resetForm();
                    toast.show(saved?.moderationStatus === 'PENDING_REVIEW' ? t('mobile.provider.listingResubmittedToast') : (savedToast ?? t('mobile.provider.listingUpdatedToast')), 'success');
                },
                onError: err => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
            });
            return;
        }
        mutations.createListing.mutate(payload, {
            onSuccess: () => {
                resetForm();
                toast.show(savedToast ?? t('mobile.provider.listingCreatedToast'), 'success');
            },
            onError: err => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
        });
    };

    const listings = listingsQuery.data ?? [];

    const handleRefresh = async () => {
        setPullRefreshing(true);
        try {
            await listingsQuery.refetch();
        } finally {
            setPullRefreshing(false);
        }
    };

    return (
        <Screen
            onRefresh={() => void handleRefresh()}
            refreshing={pullRefreshing}>
            <Button
                icon={showCreate ? X : Plus}
                tone={showCreate ? 'secondary' : 'primary'}
                label={showCreate ? t('common.cancel') : t('mobile.provider.newListingBtn')}
                onPress={() => {
                    if (showCreate) resetForm();
                    else openCreate();
                }}
            />

            {showCreate ? (
                <Card>
                    <SectionTitle title={editingId != null ? t('mobile.provider.editListingTitle') : t('mobile.provider.newListingBtn')}/>
                    {editingId == null ? (
                        <ChipGroup<CreateMode>
                            value={createMode}
                            onChange={setCreateMode}
                            options={[
                                {value: 'TEMPLATE', label: t('mobile.overnight.fromTemplateBtn')},
                                {value: 'CUSTOM', label: t('mobile.overnight.customListingBtn')},
                            ]}
                        />
                    ) : null}

                    {editingId == null && createMode === 'TEMPLATE' ? (
                        <ProviderTemplateQuickCard
                            defaultProvince={profileQuery.data?.province ?? 'Hà Nội'}
                            defaultRadiusKm={defaultServiceRadiusKm}
                            loading={mutations.createListingFromTemplate.isPending}
                            onSubmit={payload =>
                                mutations.createListingFromTemplate.mutate(payload, {
                                    onSuccess: () => {
                                        setShowCreate(false);
                                        toast.show(t('mobile.provider.listingCreatedToast'), 'success');
                                    },
                                    onError: err =>
                                        toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
                                })
                            }
                        />
                    ) : (
                        <>
                            <GlassSelectCards<ListingType>
                                label={t('mobile.marketplace.leaseTypeLabel')} required
                                columns={1}
                                value={form.listingType}
                                options={typeOptions}
                                onChange={val => set('listingType', val)}
                            />
                            <GlassSelectField<MissionType>
                                label={t('missions.type')} required
                                sheetTitle={t('missions.type')}
                                value={form.missionType}
                                options={missionOptions}
                                onChange={val => set('missionType', val)}
                            />
                            <GlassSelectField<PricingModel>
                                label={t('mobile.provider.pricingModelLabel')} required
                                sheetTitle={t('mobile.provider.pricingModelLabel')}
                                value={form.pricingModel}
                                options={pricingOptions}
                                onChange={val => set('pricingModel', val)}
                            />
                            <TextField
                                label={t('missionForm.title')} required
                                value={form.title}
                                onChangeText={val => set('title', val)}
                                maxLength={160}
                            />
                            <TextField
                                label={t('mobile.provider.summaryLabel')} optional
                                value={form.summary ?? ''}
                                onChangeText={val => set('summary', val)}
                                maxLength={280}
                            />
                            <View style={styles.row}>
                                <View style={styles.flex}>
                                    <TextField
                                        label={t('mobile.provider.basePriceLabel')} required
                                        keyboardType="number-pad"
                                        value={String(form.basePriceVnd)}
                                        onChangeText={val => set('basePriceVnd', Number(val) || 0)}
                                    />
                                </View>
                                <View style={styles.flex}>
                                    <TextField
                                        label={t('mobile.provider.minUnitsLabel')} optional
                                        keyboardType="decimal-pad"
                                        value={String(form.minBookingUnits ?? 1)}
                                        onChangeText={val => set('minBookingUnits', Number(val) || 1)}
                                    />
                                </View>
                            </View>
                            {(form.listingType === 'WET_LEASE' || form.listingType === 'DRY_LEASE') ? (
                                <TextField
                                    label={t('mobile.provider.securityDepositInputLabel')} optional
                                    keyboardType="number-pad"
                                    value={String(form.securityDepositVnd ?? 0)}
                                    onChangeText={val => set('securityDepositVnd', Number(val) || 0)}
                                />
                            ) : null}
                            <ProviderListingDetailsFields
                                form={form}
                                set={set}
                                onUploadCover={asset => mutations.uploadListingCover.mutateAsync(asset)}
                            />
                            <Button
                                icon={Send}
                                loading={mutations.createListing.isPending || mutations.updateListing.isPending}
                                label={editingId != null ? t('mobile.provider.saveListingBtn') : t('mobile.provider.publishListingBtn')}
                                onPress={() => submitListing(true)}
                            />
                            {editingStatus !== 'PUBLISHED' && editingStatus !== 'PAUSED' ? (
                                <Button
                                    tone="secondary"
                                    icon={Save}
                                    disabled={mutations.createListing.isPending || mutations.updateListing.isPending}
                                    label={t('mobile.provider.saveDraftBtn')}
                                    onPress={() => submitListing(false)}
                                />
                            ) : null}
                        </>
                    )}
                </Card>
            ) : null}

            <SectionTitle title={t('mobile.provider.myListingsTitle', {count: listings.length})}/>

            {listingsQuery.isPending && !listings.length ? (
                <LoadingState/>
            ) : listingsQuery.isError && !listings.length ? (
                <ErrorState
                    message={t('services.loadError')}
                    retryLabel={t('common.retry')}
                    onRetry={() => void listingsQuery.refetch()}
                />
            ) : listings.length === 0 ? (
                <EmptyState icon={Layers} message={t('mobile.provider.noListings')}/>
            ) : (
                listings.map(item => (
                    <ProviderListingCard
                        key={item.id}
                        item={item}
                        providerVerified={!profileQuery.data || profileQuery.data.verificationStatus === 'VERIFIED'}
                        togglingPause={mutations.toggleListingPause.isPending && mutations.toggleListingPause.variables === item.id}
                        deleting={mutations.deleteListing.isPending && mutations.deleteListing.variables === item.id}
                        onPreview={() =>
                            router.push({pathname: '/customer/marketplace/[slug]', params: {slug: item.slug}})
                        }
                        onEdit={() => startEditing(item)}
                        onTogglePause={() => mutations.toggleListingPause.mutate(item.id, {
                            onSuccess: updated => toast.show(updated?.moderationStatus === 'PAUSED' ? t('mobile.sync.listingPausedToast') : t('mobile.sync.listingResumedToast'), 'success'),
                            onError: err => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
                        })}
                        onDelete={() =>
                            confirmDestructive(t('mobile.provider.deleteListingConfirmTitle'), item.title, () =>
                                mutations.deleteListing.mutate(item.id, {
                                    onSuccess: () => toast.show(t('mobile.overnight.listingDeletedToast'), 'info'),
                                    onError: err => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
                                }),
                            )
                        }
                    />
                ))
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    row: {flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm},
    flex: {flex: 1},
});
