import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useRouter} from 'expo-router';
import {Award, Layers, Package, Plane, Plus, Send, Tag, X} from 'lucide-react-native';
import {ProviderListingCard} from '@/components/marketplace/provider/ProviderListingCard';
import {ProviderTemplateQuickCard} from '@/components/marketplace/provider/ProviderTemplateQuickCard';
import {IllustrativeFooterNote} from '@/components/shared/IllustrativeDisclaimer';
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

    const [showCreate, setShowCreate] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [createMode, setCreateMode] = useState<CreateMode>('TEMPLATE');
    const [form, setForm] = useState<MarketplaceListingUpsertInput>(() =>
        initialListingForm(profileQuery.data?.province ?? 'Hà Nội', defaultServiceRadiusKm),
    );

    const resetForm = () => {
        setEditingId(null);
        setShowCreate(false);
        setCreateMode('TEMPLATE');
        setForm(initialListingForm(profileQuery.data?.province ?? 'Hà Nội', defaultServiceRadiusKm));
    };

    const startEditing = (item: MarketplaceListing) => {
        setEditingId(item.id);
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
        description: opt.hint,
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

    const submitListing = () => {
        if (!form.title.trim()) {
            toast.show(t('mobile.provider.listingTitleRequired'), 'error');
            return;
        }
        const payload: MarketplaceListingUpsertInput = {
            ...form,
            title: form.title.trim(),
            province: form.province.trim() || 'Hà Nội',
            submitForReview: true,
        };
        if (editingId != null) {
            mutations.updateListing.mutate(
                {id: editingId, payload},
                {
                    onSuccess: () => {
                        resetForm();
                        toast.show(t('mobile.provider.listingUpdatedToast'), 'success');
                    },
                    onError: err => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
                },
            );
            return;
        }
        mutations.createListing.mutate(
            payload,
            {
                onSuccess: () => {
                    resetForm();
                    toast.show(t('mobile.provider.listingCreatedToast'), 'success');
                },
                onError: err => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
            },
        );
    };

    const listings = listingsQuery.data ?? [];

    return (
        <Screen
            onRefresh={() => void listingsQuery.refetch()}
            refreshing={listingsQuery.isRefetching}>
            <Button
                icon={showCreate ? X : Plus}
                tone={showCreate ? 'secondary' : 'primary'}
                label={showCreate ? t('common.cancel') : t('mobile.provider.newListingBtn')}
                onPress={() => {
                    if (showCreate) resetForm();
                    else setShowCreate(true);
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
                            <Button
                                icon={Send}
                                loading={mutations.createListing.isPending || mutations.updateListing.isPending}
                                label={editingId != null ? t('mobile.provider.saveListingBtn') : t('mobile.provider.publishListingBtn')}
                                onPress={submitListing}
                            />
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
                <EmptyState
                    icon={Layers}
                    message={t('mobile.provider.noListings')}
                    action={
                        <Button
                            size="sm"
                            icon={Plus}
                            label={t('mobile.provider.newListingBtn')}
                            onPress={() => setShowCreate(true)}
                        />
                    }
                />
            ) : (
                listings.map(item => (
                    <ProviderListingCard
                        key={item.id}
                        item={item}
                        togglingPause={mutations.toggleListingPause.isPending && mutations.toggleListingPause.variables === item.id}
                        deleting={mutations.deleteListing.isPending && mutations.deleteListing.variables === item.id}
                        onPreview={() =>
                            router.push({pathname: '/customer/marketplace/[slug]', params: {slug: item.slug}})
                        }
                        onEdit={() => startEditing(item)}
                        onTogglePause={() => mutations.toggleListingPause.mutate(item.id)}
                        onDelete={() =>
                            mutations.deleteListing.mutate(item.id, {
                                onSuccess: () => toast.show(t('mobile.overnight.listingDeletedToast'), 'info'),
                                onError: err => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
                            })
                        }
                    />
                ))
            )}
            <IllustrativeFooterNote/>
        </Screen>
    );
}

const styles = StyleSheet.create({
    row: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    flex: {flex: 1},
});
