'use client';

import {useState} from 'react';
import Link from 'next/link';
import {
    Boxes,
    Plus,
    RefreshCw,
    ShieldAlert,
    Sparkles,
} from 'lucide-react';
import {Alert, Button, ModalDialog} from '@/components/ui';
import {ProviderListingEditorForm} from '@/components/marketplace/provider/ProviderListingEditorForm';
import {ProviderListingGrid} from '@/components/marketplace/provider/ProviderListingGrid';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {
    useMyProviderListings,
    useMyProviderProfile,
    useProviderListingActions,
    useServiceTemplates,
} from '@/hooks/useMarketplace';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {
    extractActionableError,
    initialListingForm,
    listingFormFromTemplate,
    sanitizeEntityName,
} from '@/forms/marketplace-forms';
import {displayLabel, serviceName} from '@/lib/presentation';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import type {UavService} from '@/types/mission.types';
import type {
    MarketplaceListing,
    MarketplaceListingUpsertInput,
} from '@/types/marketplace.types';

export function ProviderListingsView() {
    const {t} = useI18n();
    const {defaultServiceRadiusKm} = useSiteInfo();
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;
    const templatesQuery = useServiceTemplates(Boolean(profile));
    const listingsQuery = useMyProviderListings(Boolean(profile));
    const {createListing, createFromTemplate, updateListing, togglePause, deleteListing} =
        useProviderListingActions();

    const templates = templatesQuery.data ?? [];
    const listings = listingsQuery.data ?? [];

    const [editingId, setEditingId] = useState<number | 'new' | 'template' | null>(null);
    const [openTemplatePicker, setOpenTemplatePicker] = useState(false);
    const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);
    const [form, setForm] = useState<MarketplaceListingUpsertInput>(() =>
        initialListingForm(profile?.province || 'Hà Nội', defaultServiceRadiusKm),
    );
    const [errorMsg, setErrorMsg] = useState('');

    const openFromTemplate = (tpl: UavService) => {
        setErrorMsg('');
        setOpenTemplatePicker(false);
        setSelectedTemplateId(tpl.id);
        setForm({
            ...listingFormFromTemplate(
                tpl,
                profile?.province || 'Hà Nội',
                profile?.serviceRadiusKm ?? defaultServiceRadiusKm,
            ),
            title: sanitizeEntityName(serviceName(tpl)),
        });
        setEditingId('template');
    };

    const openCustomCreate = () => {
        setErrorMsg('');
        setOpenTemplatePicker(false);
        setSelectedTemplateId(null);
        setForm(
            initialListingForm(
                profile?.province || 'Hà Nội',
                profile?.serviceRadiusKm ?? defaultServiceRadiusKm,
            ),
        );
        setEditingId('new');
    };

    const openEdit = (item: MarketplaceListing) => {
        setErrorMsg('');
        setSelectedTemplateId(item.categoryServiceId ?? null);
        setForm({
            categoryServiceId: item.categoryServiceId ?? undefined,
            title: sanitizeEntityName(item.title),
            summary: item.summary ?? '',
            description: item.description ?? '',
            listingType: item.listingType,
            missionType: item.missionType,
            pricingModel: item.pricingModel,
            basePriceVnd: Number(item.basePriceVnd),
            minBookingUnits: Number(item.minBookingUnits || 1),
            securityDepositVnd: Number(item.securityDepositVnd || 0),
            province: item.province,
            serviceRadiusKm: item.serviceRadiusKm,
            equipmentSpecs: item.equipmentSpecs ?? '',
            deliverablesSummary: item.deliverablesSummary ?? '',
            onSiteSlaHours: item.onSiteSlaHours ?? 24,
            deliverySlaHours: item.deliverySlaHours ?? 48,
            coverImageUrl: item.coverImageUrl ?? '',
            submitForReview: true,
        });
        setEditingId(item.id);
    };

    const isSaving = createListing.isPending || createFromTemplate.isPending || updateListing.isPending;
    const isMutating = isSaving || togglePause.isPending || deleteListing.isPending;

    const handleSave = async (submitForReview: boolean) => {
        if (isSaving) return;
        setErrorMsg('');
        if (!form.title.trim()) {
            setErrorMsg(t('opsMarketplace.listings.validationTitle'));
            return;
        }
        if (!form.province.trim()) {
            setErrorMsg(t('opsMarketplace.listings.validationProvince'));
            return;
        }
        if (!Number.isFinite(Number(form.basePriceVnd)) || Number(form.basePriceVnd) < 50000) {
            setErrorMsg(t('opsMarketplace.listings.validationPrice'));
            return;
        }
        const trimmedCover = form.coverImageUrl?.trim() || undefined;
        if (trimmedCover && !/^(https?:\/\/|\/api\/)/i.test(trimmedCover)) {
            setErrorMsg(t('opsMarketplace.onboarding.actions.errorUrl'));
            return;
        }
        try {
            if (editingId === 'template' && selectedTemplateId != null) {
                await createFromTemplate.mutateAsync({
                    serviceOfferingId: selectedTemplateId,
                    title: form.title.trim(),
                    summary: form.summary?.trim() || undefined,
                    province: form.province.trim(),
                    serviceRadiusKm: form.serviceRadiusKm,
                    basePriceVnd: Number(form.basePriceVnd),
                    pricingModel: form.pricingModel,
                    minBookingUnits: form.minBookingUnits,
                    deliverySlaHours: form.deliverySlaHours,
                    onSiteSlaHours: form.onSiteSlaHours,
                    equipmentSpecs: form.equipmentSpecs?.trim() || undefined,
                    deliverablesSummary: form.deliverablesSummary?.trim() || undefined,
                    coverImageUrl: trimmedCover,
                    submitForReview,
                });
            } else if (editingId === 'new') {
                await createListing.mutateAsync({
                    ...form,
                    title: form.title.trim(),
                    province: form.province.trim(),
                    coverImageUrl: trimmedCover,
                    submitForReview,
                });
            } else if (typeof editingId === 'number') {
                await updateListing.mutateAsync({
                    id: editingId,
                    payload: {
                        ...form,
                        title: form.title.trim(),
                        province: form.province.trim(),
                        coverImageUrl: trimmedCover,
                        submitForReview,
                    },
                });
            }
            setEditingId(null);
        } catch (err) {
            setErrorMsg(extractActionableError(err, t('opsMarketplace.common.retry')));
        }
    };

    const createButtons = (
        <>
            <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                    setErrorMsg('');
                    setOpenTemplatePicker(true);
                }}
            >
                <Sparkles size={14} aria-hidden="true"/>
                {t('opsMarketplace.listings.fromTemplateToggle')}
            </Button>
            <Button type="button" size="sm" onClick={openCustomCreate}>
                <Plus size={14} aria-hidden="true"/>
                {t('opsMarketplace.listings.customCreate')}
            </Button>
        </>
    );

    return (
        <ProviderStudioShell
            title={t('opsMarketplace.listings.title')}
            activeResource="providerListings"
        >
            {profileQuery.isLoading || (Boolean(profile) && listingsQuery.isLoading) ? (
                <div className="w-full space-y-[1rem]" role="status" aria-label={t('opsMarketplace.common.loading')}>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {[1, 2].map(n => (
                            <div key={n} className="h-44 animate-pulse rounded-panel bg-slate-200/70"/>
                        ))}
                    </div>
                </div>
            ) : !profile ? (
                <div className="mx-auto max-w-xl rounded-panel border border-border bg-card p-6 text-center" role="status">
                    <Boxes size={28} className="mx-auto text-primary" aria-hidden="true"/>
                    <h2 className="m-0 mt-2 text-base font-semibold text-slate-900">
                        {t('opsMarketplace.common.requiredOnboardingTitle')}
                    </h2>
                    <p className="m-0 mt-1 text-[0.8125rem] text-slate-600">
                        {t('opsMarketplace.common.requiredOnboardingDesc')}
                    </p>
                    <Link
                        href="/operations/provider/onboarding"
                        className="mt-4 inline-flex h-9 items-center justify-center rounded-control bg-primary px-4 text-xs font-semibold whitespace-nowrap text-white"
                    >
                        {t('opsMarketplace.common.goToOnboarding')}
                    </Link>
                </div>
            ) : listingsQuery.isError ? (
                <div className="mx-auto max-w-xl rounded-panel border border-border bg-card p-6 text-center" role="alert">
                    <ShieldAlert size={28} className="mx-auto text-danger" aria-hidden="true"/>
                    <p className="m-0 mt-2 text-sm font-semibold text-slate-900">
                        {extractActionableError(listingsQuery.error, t('opsMarketplace.common.retry'))}
                    </p>
                    <Button type="button" variant="secondary" className="mt-4" onClick={() => void listingsQuery.refetch()}>
                        <RefreshCw size={14} className="mr-1.5 inline" aria-hidden="true"/>
                        {t('opsMarketplace.common.retry')}
                    </Button>
                </div>
            ) : (
                <div className="flex w-full flex-col gap-4">
                    {(togglePause.isError || deleteListing.isError || (editingId === null && errorMsg)) && (
                        <Alert variant="error" className="py-3 text-xs font-semibold">
                            {errorMsg ||
                                extractActionableError(
                                    togglePause.error ?? deleteListing.error,
                                    t('opsMarketplace.common.retry'),
                                )}
                        </Alert>
                    )}

                    {/* Danh sách dịch vụ của tôi ở ngay đầu trang */}
                    <ProviderListingGrid
                        listings={listings}
                        disabled={isMutating}
                        headerActions={createButtons}
                        emptyAction={createButtons}
                        onEdit={openEdit}
                        onTogglePause={id => {
                            if (togglePause.isPending) return;
                            togglePause.mutate(id);
                        }}
                        onDelete={id => void (async () => {
                            if (deleteListing.isPending) return;
                            if (await confirmDialog({
                                description: t('opsMarketplace.common.deleteConfirm'),
                                confirmLabel: t('opsMarketplace.common.delete'),
                                cancelLabel: t('opsMarketplace.common.cancel'),
                            })) deleteListing.mutate(id);
                        })()}
                    />

                    {/* Popup chọn mẫu dịch vụ chuẩn (/listings/from-template) */}
                    <ModalDialog
                        open={openTemplatePicker}
                        onClose={() => setOpenTemplatePicker(false)}
                        title={t('opsMarketplace.listings.templatesTitle')}
                        closeLabel={t('opsShared.state.close')}
                        maxWidth="3xl"
                    >
                        {templates.length === 0 ? (
                            <p className="m-0 py-6 text-center text-xs text-muted">
                                {t('opsMarketplace.listings.templatesEmpty')}
                            </p>
                        ) : (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {templates.map(tpl => (
                                    <div
                                        key={tpl.id}
                                        className="flex flex-col justify-between rounded-panel border border-border bg-card p-3.5"
                                    >
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="inline-flex h-7 w-7 items-center justify-center rounded-control bg-slate-100 text-slate-600">
                                                    <Boxes size={14} aria-hidden="true"/>
                                                </span>
                                                <span className="rounded-badge bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-medium whitespace-nowrap text-muted">
                                                    {displayLabel(tpl.code)}
                                                </span>
                                            </div>
                                            <h3 className="m-0 line-clamp-2 text-sm font-semibold text-foreground">
                                                {sanitizeEntityName(serviceName(tpl))}
                                            </h3>
                                            {tpl.description && (
                                                <p className="m-0 line-clamp-2 text-xs text-muted">
                                                    {tpl.description}
                                                </p>
                                            )}
                                        </div>

                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() => openFromTemplate(tpl)}
                                            className="mt-3 w-full"
                                        >
                                            <Plus size={14} aria-hidden="true"/>
                                            {t('opsMarketplace.listings.useTemplate')}
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </ModalDialog>

                    {/* Popup Tạo / Sửa dịch vụ */}
                    {editingId !== null && (
                        <ProviderListingEditorForm
                            editingId={editingId}
                            form={form}
                            defaultServiceRadiusKm={defaultServiceRadiusKm}
                            isPending={isSaving}
                            errorMessage={errorMsg}
                            onFormChange={setForm}
                            onCancel={() => {
                                setErrorMsg('');
                                setEditingId(null);
                            }}
                            onSave={submitForReview => void handleSave(submitForReview)}
                        />
                    )}
                </div>
            )}
        </ProviderStudioShell>
    );
}
export default ProviderListingsView;
