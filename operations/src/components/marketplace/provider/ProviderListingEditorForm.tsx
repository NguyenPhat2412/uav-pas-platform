'use client';

import {useRef, useState} from 'react';
import {ImagePlus, Loader2, Trash2} from 'lucide-react';
import {avatarSrc} from '@/components/shared/Avatar';
import {ProvinceSelect} from '@/components/shared/ProvinceSelect';
import {Alert, Button, ModalDialog, OptionalMark, RequiredMark} from '@/components/ui';
import {extractActionableError, formatVndCompact, LISTING_TYPE_CODES, PRICING_MODEL_CODES} from '@/forms/marketplace-forms';
import {useUploadListingCover} from '@/hooks/useMarketplace';
import {displayLabel} from '@/lib/presentation';
import {useI18n} from '@/providers/I18nContext';
import type {
    ListingType,
    MarketplaceListingUpsertInput,
    PricingModel,
} from '@/types/marketplace.types';
import type {MissionType} from '@/types/mission.types';

const INPUT_CLASS =
    'h-9 w-full rounded-control border border-border-input bg-card px-3 text-[0.8125rem] text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/20';

const ALLOWED_COVER_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const MISSION_TYPE_CODES: readonly MissionType[] = [
    'AREA_INSPECTION',
    'AERIAL_RECORDING',
    'DATA_COLLECTION',
    'UAV_RENTAL',
    'OTHER',
] as const;

export function resolveListingCoverSrc(url?: string | null): string | undefined {
    const trimmed = url?.trim();
    if (!trimmed) return undefined;
    if (trimmed.startsWith('/api/') || /^https?:\/\/.+/i.test(trimmed)) {
        return avatarSrc(trimmed);
    }
    return undefined;
}

interface ProviderListingEditorFormProps {
    editingId: number | 'new' | 'template';
    form: MarketplaceListingUpsertInput;
    defaultServiceRadiusKm: number;
    isPending: boolean;
    errorMessage?: string;
    onFormChange: (updater: (prev: MarketplaceListingUpsertInput) => MarketplaceListingUpsertInput) => void;
    onCancel: () => void;
    onSave: (submitForReview: boolean) => void;
}

export function ProviderListingEditorForm({
    editingId,
    form,
    defaultServiceRadiusKm,
    isPending,
    errorMessage,
    onFormChange,
    onCancel,
    onSave,
}: ProviderListingEditorFormProps) {
    const {t} = useI18n();
    const coverInputRef = useRef<HTMLInputElement>(null);
    const uploadCover = useUploadListingCover();
    const [coverError, setCoverError] = useState('');
    // Draft string state prevents leading-zero stickiness when operators clear and retype numbers.
    const [numDrafts, setNumDrafts] = useState<Partial<Record<'basePriceVnd' | 'minBookingUnits' | 'securityDepositVnd' | 'serviceRadiusKm' | 'onSiteSlaHours' | 'deliverySlaHours', string>>>({});

    const bindNum = (
        field: 'basePriceVnd' | 'minBookingUnits' | 'securityDepositVnd' | 'serviceRadiusKm' | 'onSiteSlaHours' | 'deliverySlaHours',
        fallback: number,
        minVal = 0,
    ) => ({
        value: numDrafts[field] ?? String(form[field] ?? fallback),
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
            const raw = e.target.value;
            setNumDrafts(prev => ({...prev, [field]: raw}));
            if (raw.trim() === '') return;
            const parsed = Number(raw);
            if (Number.isFinite(parsed) && parsed >= 0) {
                onFormChange(s => ({...s, [field]: parsed}));
            }
        },
        onBlur: () => {
            const raw = numDrafts[field];
            if (raw !== undefined) {
                const parsed = Number(raw);
                const next = raw.trim() === '' || !Number.isFinite(parsed) || parsed < minVal ? fallback : parsed;
                onFormChange(s => ({...s, [field]: next}));
                setNumDrafts(prev => {
                    const copy = {...prev};
                    delete copy[field];
                    return copy;
                });
            }
        },
    });

    const handleCoverFile = async (file?: File) => {
        if (!file) return;
        setCoverError('');
        if (!ALLOWED_COVER_TYPES.has(file.type)) {
            setCoverError(t('opsMarketplace.listings.fields.coverInvalidType'));
            return;
        }
        try {
            const confirmed = await uploadCover.mutateAsync(file);
            onFormChange(s => ({...s, coverImageUrl: confirmed.url}));
        } catch (err) {
            setCoverError(extractActionableError(err, t('opsMarketplace.listings.fields.coverUploadFailed')));
        }
    };

    const coverPreviewSrc = resolveListingCoverSrc(form.coverImageUrl);
    const unitLabel = t(`opsMarketplace.listings.pricing.${form.pricingModel}`);
    const modalTitle = editingId === 'template'
        ? t('opsMarketplace.listings.actions.createFromTemplate')
        : editingId === 'new'
          ? t('opsMarketplace.listings.customCreate')
          : t('opsMarketplace.listings.actions.edit');

    const priceBadge = Number(form.basePriceVnd) > 0 ? (
        <span className="rounded-badge bg-slate-100 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-foreground tabular-nums">
            {formatVndCompact(Number(form.basePriceVnd))} / {unitLabel}
            {Number(form.securityDepositVnd) > 0
                ? ` · ${t('opsMarketplace.listings.depositLabel')} ${formatVndCompact(Number(form.securityDepositVnd))}`
                : ''}
        </span>
    ) : undefined;

    return (
        <ModalDialog
            open
            onClose={onCancel}
            title={modalTitle}
            badge={priceBadge}
            closeLabel={t('opsShared.state.close')}
            maxWidth="3xl"
            footer={
                <>
                    <Button type="button" variant="secondary" onClick={onCancel}>
                        {t('opsMarketplace.common.cancel')}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={isPending || uploadCover.isPending}
                        onClick={() => onSave(false)}
                    >
                        {t('opsMarketplace.listings.actions.saveDraft')}
                    </Button>
                    <Button
                        type="submit"
                        form="provider-listing-editor-form"
                        disabled={isPending || uploadCover.isPending}
                    >
                        {editingId === 'template'
                            ? t('opsMarketplace.listings.actions.createFromTemplate')
                            : t('opsMarketplace.listings.actions.submitReview')}
                    </Button>
                </>
            }
        >
            <form
                id="provider-listing-editor-form"
                onSubmit={e => {
                    e.preventDefault();
                    onSave(true);
                }}
                className="flex flex-col gap-4"
            >
                {errorMessage && (
                    <Alert variant="error" className="py-2.5 text-xs font-semibold">
                        {errorMessage}
                    </Alert>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="grid gap-1 text-xs font-medium text-foreground sm:col-span-2">
                        <span>
                            {t('opsMarketplace.listings.fields.title')}
                            <RequiredMark/>
                        </span>
                        <input
                            required
                            className={INPUT_CLASS}
                            placeholder={t('opsMarketplace.listings.fields.titlePlaceholder')}
                            value={form.title}
                            onChange={e => onFormChange(s => ({...s, title: e.target.value}))}
                        />
                    </label>

                    <label className="grid gap-1 text-xs font-medium text-foreground">
                        <span>
                            {t('opsMarketplace.listings.fields.listingType')}
                            <RequiredMark/>
                        </span>
                        <select
                            className={INPUT_CLASS}
                            value={form.listingType}
                            onChange={e => onFormChange(s => ({...s, listingType: e.target.value as ListingType}))}
                        >
                            {LISTING_TYPE_CODES.map(code => (
                                <option key={code} value={code}>
                                    {t(`opsMarketplace.listings.types.${code}`)}
                                </option>
                            ))}
                        </select>
                    </label>

                    {editingId !== 'template' && (
                        <label className="grid gap-1 text-xs font-medium text-foreground">
                            <span>
                                {t('opsMarketplace.listings.fields.missionType')}
                                <RequiredMark/>
                            </span>
                            <select
                                className={INPUT_CLASS}
                                value={form.missionType}
                                onChange={e => onFormChange(s => ({...s, missionType: e.target.value as MissionType}))}
                            >
                                {MISSION_TYPE_CODES.map(code => (
                                    <option key={code} value={code}>
                                        {displayLabel(code)}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )}

                    <label className="grid gap-1 text-xs font-medium text-foreground">
                        <span className="flex items-center justify-between gap-2">
                            <span>
                                {t('opsMarketplace.listings.fields.basePriceVnd')}
                                <RequiredMark/>
                            </span>
                            {Number(form.basePriceVnd) > 0 && (
                                <span className="text-[0.6875rem] font-semibold text-primary tabular-nums">
                                    {formatVndCompact(Number(form.basePriceVnd))}
                                </span>
                            )}
                        </span>
                        <input
                            required
                            type="number"
                            min={50000}
                            step={50000}
                            className={`${INPUT_CLASS} tabular-nums`}
                            {...bindNum('basePriceVnd', 500000, 50000)}
                        />
                    </label>

                    <label className="grid gap-1 text-xs font-medium text-foreground">
                        <span>
                            {t('opsMarketplace.listings.fields.pricingModel')}
                            <RequiredMark/>
                        </span>
                        <select
                            className={INPUT_CLASS}
                            value={form.pricingModel}
                            onChange={e => onFormChange(s => ({...s, pricingModel: e.target.value as PricingModel}))}
                        >
                            {PRICING_MODEL_CODES.map(code => (
                                <option key={code} value={code}>
                                    {t(`opsMarketplace.listings.pricing.${code}`)}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="grid gap-1 text-xs font-medium text-foreground">
                        <span>
                            {t('opsMarketplace.listings.fields.minBookingUnits')}
                            <OptionalMark/>
                        </span>
                        <input
                            type="number"
                            min={1}
                            step="0.5"
                            className={`${INPUT_CLASS} tabular-nums`}
                            {...bindNum('minBookingUnits', 1, 0.5)}
                        />
                    </label>

                    {editingId !== 'template' && (
                        <label className="grid gap-1 text-xs font-medium text-foreground">
                            <span className="flex items-center justify-between gap-2">
                                <span>
                                    {t('opsMarketplace.listings.fields.securityDepositVnd')}
                                    <OptionalMark/>
                                </span>
                                {Number(form.securityDepositVnd) > 0 && (
                                    <span className="text-[0.6875rem] font-medium text-muted tabular-nums">
                                        {formatVndCompact(Number(form.securityDepositVnd))}
                                    </span>
                                )}
                            </span>
                            <input
                                type="number"
                                min={0}
                                step={100000}
                                className={`${INPUT_CLASS} tabular-nums`}
                                {...bindNum('securityDepositVnd', 0, 0)}
                            />
                        </label>
                    )}

                    <label className="grid gap-1 text-xs font-medium text-foreground">
                        <span>
                            {t('opsMarketplace.listings.fields.province')}
                            <RequiredMark/>
                        </span>
                        <ProvinceSelect
                            required
                            className={INPUT_CLASS}
                            value={form.province}
                            onChange={province => onFormChange(s => ({...s, province}))}
                        />
                    </label>

                    <label className="grid gap-1 text-xs font-medium text-foreground">
                        <span>
                            {t('opsMarketplace.listings.fields.serviceRadiusKm')}
                            <OptionalMark/>
                        </span>
                        <input
                            type="number"
                            min={5}
                            max={2000}
                            className={`${INPUT_CLASS} tabular-nums`}
                            {...bindNum('serviceRadiusKm', defaultServiceRadiusKm, 5)}
                        />
                    </label>

                    <label className="grid gap-1 text-xs font-medium text-foreground">
                        <span>
                            {t('opsMarketplace.listings.fields.onSiteHours')}
                            <OptionalMark/>
                        </span>
                        <input
                            type="number"
                            min={1}
                            max={720}
                            className={`${INPUT_CLASS} tabular-nums`}
                            {...bindNum('onSiteSlaHours', 24, 1)}
                        />
                    </label>

                    <label className="grid gap-1 text-xs font-medium text-foreground">
                        <span>
                            {t('opsMarketplace.listings.fields.deliveryHours')}
                            <OptionalMark/>
                        </span>
                        <input
                            type="number"
                            min={1}
                            max={720}
                            className={`${INPUT_CLASS} tabular-nums`}
                            {...bindNum('deliverySlaHours', 48, 1)}
                        />
                    </label>

                    <label className="grid gap-1 text-xs font-medium text-foreground sm:col-span-2 lg:col-span-3">
                        <span>
                            {t('opsMarketplace.listings.fields.summaryLabel')}
                            <OptionalMark/>
                        </span>
                        <input
                            className={INPUT_CLASS}
                            placeholder={t('opsMarketplace.listings.fields.summaryPlaceholder')}
                            value={form.summary ?? ''}
                            onChange={e => onFormChange(s => ({...s, summary: e.target.value}))}
                        />
                    </label>

                    <label className="grid gap-1 text-xs font-medium text-foreground">
                        <span>
                            {t('opsMarketplace.listings.fields.equipmentSpecs')}
                            <OptionalMark/>
                        </span>
                        <input
                            className={INPUT_CLASS}
                            placeholder={t('opsMarketplace.listings.fields.equipmentPlaceholder')}
                            value={form.equipmentSpecs ?? ''}
                            onChange={e => onFormChange(s => ({...s, equipmentSpecs: e.target.value}))}
                        />
                    </label>

                    <label className="grid gap-1 text-xs font-medium text-foreground sm:col-span-1 lg:col-span-2">
                        <span>
                            {t('opsMarketplace.listings.fields.deliverablesSummary')}
                            <OptionalMark/>
                        </span>
                        <input
                            className={INPUT_CLASS}
                            placeholder={t('opsMarketplace.listings.fields.deliverablesPlaceholder')}
                            value={form.deliverablesSummary ?? ''}
                            onChange={e => onFormChange(s => ({...s, deliverablesSummary: e.target.value}))}
                        />
                    </label>

                    <div className="grid gap-1.5 text-xs font-medium text-foreground sm:col-span-2 lg:col-span-3">
                        <span>
                            {t('opsMarketplace.listings.fields.coverImageUrl')}
                            <OptionalMark/>
                        </span>
                        <div className="flex flex-wrap items-center gap-3 rounded-control border border-border-input bg-slate-50/70 p-2.5">
                            {coverPreviewSrc && (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                    src={coverPreviewSrc}
                                    alt={t('opsMarketplace.listings.fields.coverPreviewAlt')}
                                    className="h-14 w-20 shrink-0 rounded-control border border-border object-cover"
                                />
                            )}
                            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                                <label
                                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-border-input bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-slate-100 ${uploadCover.isPending ? 'pointer-events-none opacity-60' : ''}`}
                                >
                                    {uploadCover.isPending ? (
                                        <Loader2 size={14} className="animate-spin" aria-hidden="true"/>
                                    ) : (
                                        <ImagePlus size={14} aria-hidden="true"/>
                                    )}
                                    <span>
                                        {uploadCover.isPending
                                            ? t('opsMarketplace.listings.fields.uploadingCover')
                                            : coverPreviewSrc
                                              ? t('opsMarketplace.listings.fields.changeCover')
                                              : t('opsMarketplace.listings.fields.chooseCover')}
                                    </span>
                                    <input
                                        ref={coverInputRef}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        className="sr-only"
                                        disabled={uploadCover.isPending}
                                        aria-label={t('opsMarketplace.listings.fields.chooseCover')}
                                        onChange={e => {
                                            const selectedFile = e.target.files?.[0];
                                            e.target.value = '';
                                            void handleCoverFile(selectedFile);
                                        }}
                                    />
                                </label>
                                {coverPreviewSrc && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        disabled={uploadCover.isPending}
                                        onClick={() => {
                                            setCoverError('');
                                            onFormChange(s => ({...s, coverImageUrl: ''}));
                                        }}
                                    >
                                        <Trash2 size={13} aria-hidden="true"/>
                                        {t('opsMarketplace.listings.fields.removeCover')}
                                    </Button>
                                )}
                                <span className="text-[0.6875rem] text-muted">
                                    {coverPreviewSrc
                                        ? t('opsMarketplace.listings.fields.coverPreview')
                                        : t('opsMarketplace.listings.fields.coverHint')}
                                </span>
                            </div>
                        </div>
                        {coverError && (
                            <p role="alert" className="m-0 text-xs font-medium text-danger">
                                {coverError}
                            </p>
                        )}
                    </div>

                    {editingId !== 'template' && (
                        <label className="grid gap-1 text-xs font-medium text-foreground sm:col-span-2 lg:col-span-3">
                            <span>
                                {t('opsMarketplace.listings.fields.description')}
                                <OptionalMark/>
                            </span>
                            <textarea
                                rows={3}
                                className="w-full rounded-control border border-border-input bg-card p-3 text-[0.8125rem] text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/20"
                                placeholder={t('opsMarketplace.listings.fields.descriptionPlaceholder')}
                                value={form.description ?? ''}
                                onChange={e => onFormChange(s => ({...s, description: e.target.value}))}
                            />
                        </label>
                    )}
                </div>
            </form>
        </ModalDialog>
    );
}
