'use client';

import {useState} from 'react';
import {ProvinceSelect} from '@/components/shared/ProvinceSelect';
import {Button, OptionalMark, RequiredMark} from '@/components/ui';
import {formatVndCompact, LISTING_TYPE_CODES, PRICING_MODEL_CODES} from '@/forms/marketplace-forms';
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

const MISSION_TYPE_CODES: readonly MissionType[] = [
    'AREA_INSPECTION',
    'AERIAL_RECORDING',
    'DATA_COLLECTION',
    'UAV_RENTAL',
    'OTHER',
] as const;

interface ProviderListingEditorFormProps {
    editingId: number | 'new' | 'template';
    form: MarketplaceListingUpsertInput;
    defaultServiceRadiusKm: number;
    isPending: boolean;
    onFormChange: (updater: (prev: MarketplaceListingUpsertInput) => MarketplaceListingUpsertInput) => void;
    onCancel: () => void;
    onSave: (submitForReview: boolean) => void;
}

export function ProviderListingEditorForm({
    editingId,
    form,
    defaultServiceRadiusKm,
    isPending,
    onFormChange,
    onCancel,
    onSave,
}: ProviderListingEditorFormProps) {
    const {t} = useI18n();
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

    const trimmedCover = form.coverImageUrl?.trim() ?? '';
    const validCoverPreview = /^https?:\/\/.+/i.test(trimmedCover) ? trimmedCover : '';
    const unitLabel = t(`opsMarketplace.listings.pricing.${form.pricingModel}`);

    return (
        <form
            id="provider-listing-editor-form"
            onSubmit={e => {
                e.preventDefault();
                onSave(true);
            }}
            className="flex max-w-4xl flex-col gap-4 rounded-panel border border-border bg-card p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5"
        >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
                <h2 className="m-0 text-base font-semibold text-foreground">
                    {editingId === 'template'
                        ? t('opsMarketplace.listings.actions.createFromTemplate')
                        : editingId === 'new'
                          ? t('opsMarketplace.listings.customCreate')
                          : t('opsMarketplace.listings.actions.edit')}
                </h2>
                {Number(form.basePriceVnd) > 0 && (
                    <span className="rounded-badge bg-slate-100 px-2.5 py-1 text-xs font-semibold text-foreground tabular-nums">
                        {formatVndCompact(Number(form.basePriceVnd))} / {unitLabel}
                        {Number(form.securityDepositVnd) > 0 ? ` · Cọc ${formatVndCompact(Number(form.securityDepositVnd))}` : ''}
                    </span>
                )}
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                <label className="grid gap-1 text-xs font-medium text-foreground sm:col-span-2">
                    <span>
                        {t('opsMarketplace.listings.fields.title')}
                        <RequiredMark/>
                    </span>
                    <input
                        required
                        className={INPUT_CLASS}
                        placeholder="VD: Khảo sát bản đồ 2D/3D UAV khu công nghiệp"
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
                            Nhóm nhiệm vụ chuẩn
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
                            <span className="text-[11px] font-semibold text-primary tabular-nums">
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
                                Tiền cọc ký quỹ (VNĐ)
                                <OptionalMark/>
                            </span>
                            {Number(form.securityDepositVnd) > 0 && (
                                <span className="text-[11px] font-medium text-muted tabular-nums">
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
                        Thời gian triển khai (giờ)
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
                        Tóm tắt ngắn hiển thị trên thẻ dịch vụ
                        <OptionalMark/>
                    </span>
                    <input
                        className={INPUT_CLASS}
                        placeholder="VD: Bay chụp ảnh trực giao độ phân giải cao, bàn giao trong 24h"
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
                        placeholder="VD: DJI Matrice 350 + cảm biến quang học"
                        value={form.equipmentSpecs ?? ''}
                        onChange={e => onFormChange(s => ({...s, equipmentSpecs: e.target.value}))}
                    />
                </label>

                <label className="grid gap-1 text-xs font-medium text-foreground">
                    <span>
                        {t('opsMarketplace.listings.fields.deliverablesSummary')}
                        <OptionalMark/>
                    </span>
                    <input
                        className={INPUT_CLASS}
                        placeholder="VD: Ảnh GeoTIFF, bản đồ độ cao DSM, báo cáo PDF"
                        value={form.deliverablesSummary ?? ''}
                        onChange={e => onFormChange(s => ({...s, deliverablesSummary: e.target.value}))}
                    />
                </label>

                <label className="grid gap-1 text-xs font-medium text-foreground">
                    <span>
                        {t('opsMarketplace.listings.fields.coverImageUrl')}
                        <OptionalMark/>
                    </span>
                    <input
                        type="url"
                        className={INPUT_CLASS}
                        value={form.coverImageUrl ?? ''}
                        onChange={e => onFormChange(s => ({...s, coverImageUrl: e.target.value}))}
                        placeholder="https://..."
                    />
                </label>

                {editingId !== 'template' && (
                    <label className="grid gap-1 text-xs font-medium text-foreground sm:col-span-2 lg:col-span-3">
                        <span>
                            Mô tả chi tiết phạm vi & điều kiện triển khai
                            <OptionalMark/>
                        </span>
                        <textarea
                            rows={3}
                            className="w-full rounded-control border border-border-input bg-card p-3 text-[0.8125rem] text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/20"
                            placeholder="Mô tả quy trình khảo sát, tiêu chuẩn an toàn bay, điều kiện thời tiết và hình thức nghiệm thu..."
                            value={form.description ?? ''}
                            onChange={e => onFormChange(s => ({...s, description: e.target.value}))}
                        />
                    </label>
                )}
            </div>

            {validCoverPreview && (
                <div className="flex items-center gap-3 rounded-control bg-slate-900/[0.03] p-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={validCoverPreview} alt="Xem trước ảnh đại diện" className="h-14 w-20 rounded-control object-cover"/>
                    <span className="text-xs text-muted">Xem trước ảnh bìa dịch vụ hiển thị trên sàn</span>
                </div>
            )}

            <div className="flex flex-wrap justify-end gap-2.5 border-t border-border/70 pt-3.5">
                <Button type="button" variant="secondary" onClick={onCancel}>
                    {t('opsMarketplace.common.cancel')}
                </Button>
                <Button type="button" variant="outline" disabled={isPending} onClick={() => onSave(false)}>
                    {t('opsMarketplace.listings.actions.saveDraft')}
                </Button>
                <Button type="submit" disabled={isPending}>
                    {editingId === 'template'
                        ? t('opsMarketplace.listings.actions.createFromTemplate')
                        : t('opsMarketplace.listings.actions.submitReview')}
                </Button>
            </div>
        </form>
    );
}
