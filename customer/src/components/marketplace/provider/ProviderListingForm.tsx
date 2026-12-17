'use client';

import {useRef, useState, type Dispatch, type SetStateAction} from 'react';
import {Image as ImageIcon, Loader2, Trash2} from 'lucide-react';
import {Button} from '@/components/customer/CustomerUi';
import {resolveListingCoverUrl} from '@/components/marketplace/catalog/MarketplaceListingCard';
import {ProvinceSelect} from '@/components/shared/ProvinceSelect';
import {ModalDialog, OptionalMark, RequiredMark} from '@/components/ui';
import {extractActionableError, formatVndCompact, LISTING_TYPE_OPTIONS, PRICING_MODEL_OPTIONS} from '@/forms/marketplace-forms';
import {missionTypes} from '@/forms/mission-form';
import {displayLabel} from '@/lib/presentation';
import type {ListingType, MarketplaceListingUpsertInput, PricingModel} from '@/types/marketplace.types';
import type {MissionType} from '@/types/mission.types';

const ALLOWED_COVER_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_COVER_BYTES = 5_000_000;

const INPUT_CLASS =
    'h-9 w-full rounded-control border border-border-input bg-card px-3 text-[0.8125rem] text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/20';

export function ProviderListingForm({
    editingId,
    form,
    setForm,
    defaultServiceRadiusKm,
    isSaving,
    onUploadCover,
    onSave,
    onClose,
}: {
    editingId: number | 'new';
    form: MarketplaceListingUpsertInput;
    setForm: Dispatch<SetStateAction<MarketplaceListingUpsertInput>>;
    defaultServiceRadiusKm: number;
    isSaving: boolean;
    onUploadCover?: (file: File) => Promise<{mediaId: number; url: string}>;
    onSave: (submitForReview: boolean) => void;
    onClose: () => void;
}) {
    const [numDrafts, setNumDrafts] = useState<Partial<Record<'basePriceVnd' | 'minBookingUnits' | 'securityDepositVnd' | 'serviceRadiusKm' | 'onSiteSlaHours' | 'deliverySlaHours', string>>>({});
    const [isUploadingCover, setIsUploadingCover] = useState(false);
    const [coverError, setCoverError] = useState('');
    const coverInputRef = useRef<HTMLInputElement | null>(null);
    const coverPreviewSrc = resolveListingCoverUrl(form.coverImageUrl);

    const handleCoverChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file || !onUploadCover || isUploadingCover) return;
        const mime = (file.type || '').toLowerCase();
        if (!ALLOWED_COVER_TYPES.has(mime)) {
            setCoverError('Ảnh đại diện chỉ hỗ trợ định dạng JPG, PNG hoặc WebP.');
            return;
        }
        if (file.size < 1 || file.size > MAX_COVER_BYTES) {
            setCoverError('Ảnh đại diện vượt quá 5 MB. Vui lòng chọn ảnh nhỏ hơn.');
            return;
        }
        setCoverError('');
        setIsUploadingCover(true);
        try {
            const uploaded = await onUploadCover(file);
            setForm(s => ({...s, coverImageUrl: uploaded.url}));
        } catch (err) {
            setCoverError(extractActionableError(err, 'Không thể tải ảnh đại diện lên. Vui lòng thử lại.'));
        } finally {
            setIsUploadingCover(false);
        }
    };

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
                setForm(s => ({...s, [field]: parsed}));
            }
        },
        onBlur: () => {
            const raw = numDrafts[field];
            if (raw !== undefined) {
                const parsed = Number(raw);
                const next = raw.trim() === '' || !Number.isFinite(parsed) || parsed < minVal ? fallback : parsed;
                setForm(s => ({...s, [field]: next}));
                setNumDrafts(prev => {
                    const copy = {...prev};
                    delete copy[field];
                    return copy;
                });
            }
        },
    });

    return (
        <ModalDialog
            open
            onClose={() => { if (!isSaving) onClose(); }}
            title={editingId === 'new' ? 'Đăng dịch vụ / thiết bị mới lên sàn' : 'Cập nhật tin đăng'}
            maxWidth="3xl"
        >
        <form
            onSubmit={e => { e.preventDefault(); onSave(true); }}
            className="flex flex-col gap-4"
        >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <label className="grid gap-1 text-xs font-medium text-foreground sm:col-span-2">
                    <span>Tên dịch vụ<RequiredMark/></span>
                    <input required className={INPUT_CLASS} value={form.title} onChange={e => setForm(s => ({...s, title: e.target.value}))} placeholder="VD: Khảo sát địa hình UAV Matrice 350"/>
                </label>

                <div className="grid gap-1 text-xs font-medium text-foreground">
                    <span>Ảnh đại diện<OptionalMark/></span>
                    <input
                        ref={coverInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={isSaving || isUploadingCover}
                        onChange={e => void handleCoverChange(e)}
                    />
                    <div className="flex h-9 items-center gap-2">
                        {coverPreviewSrc && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                                src={coverPreviewSrc}
                                alt="Xem trước ảnh đại diện"
                                className="h-9 w-12 shrink-0 rounded-control border border-border object-cover"
                            />
                        )}
                        <button
                            type="button"
                            disabled={isSaving || isUploadingCover}
                            onClick={() => coverInputRef.current?.click()}
                            className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-control border border-border-input bg-card px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {isUploadingCover ? (
                                <Loader2 size={14} className="animate-spin" aria-hidden="true"/>
                            ) : (
                                <ImageIcon size={14} aria-hidden="true"/>
                            )}
                            <span>{isUploadingCover ? 'Đang tải ảnh…' : coverPreviewSrc ? 'Đổi ảnh' : 'Chọn ảnh từ máy'}</span>
                        </button>
                        {coverPreviewSrc && (
                            <button
                                type="button"
                                disabled={isSaving || isUploadingCover}
                                aria-label="Xoá ảnh đại diện"
                                title="Xoá ảnh đại diện"
                                onClick={() => {
                                    setCoverError('');
                                    setForm(s => ({...s, coverImageUrl: ''}));
                                }}
                                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-control border border-border-input bg-card text-slate-600 transition-colors hover:border-danger hover:bg-rose-50 hover:text-danger disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                <Trash2 size={14} aria-hidden="true"/>
                            </button>
                        )}
                    </div>
                    {coverError && (
                        <p className="m-0 text-[0.6875rem] font-medium text-danger" role="alert">{coverError}</p>
                    )}
                </div>

                <label className="grid gap-1 text-xs font-medium text-foreground">
                    <span>Hình thức cung ứng<RequiredMark/></span>
                    <select className={INPUT_CLASS} value={form.listingType} onChange={e => setForm(s => ({...s, listingType: e.target.value as ListingType}))}>
                        {LISTING_TYPE_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                </label>

                <label className="grid gap-1 text-xs font-medium text-foreground">
                    <span>Nhóm nhiệm vụ chuẩn<RequiredMark/></span>
                    <select className={INPUT_CLASS} value={form.missionType} onChange={e => setForm(s => ({...s, missionType: e.target.value as MissionType}))}>
                        {missionTypes.map(type => <option key={type} value={type}>{displayLabel(type)}</option>)}
                    </select>
                </label>

                <label className="grid gap-1 text-xs font-medium text-foreground">
                    <span>Đơn vị tính giá<RequiredMark/></span>
                    <select className={INPUT_CLASS} value={form.pricingModel} onChange={e => setForm(s => ({...s, pricingModel: e.target.value as PricingModel}))}>
                        {PRICING_MODEL_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                </label>

                <label className="grid gap-1 text-xs font-medium text-foreground">
                    <span className="flex items-center justify-between gap-2">
                        <span>Đơn giá niêm yết (VNĐ)<RequiredMark/></span>
                        {Number(form.basePriceVnd) > 0 && (
                            <span className="text-[0.6875rem] font-semibold text-primary tabular-nums">{formatVndCompact(Number(form.basePriceVnd))}</span>
                        )}
                    </span>
                    <input required type="number" min={50000} step={50000} className={`${INPUT_CLASS} tabular-nums`} {...bindNum('basePriceVnd', 500000, 50000)}/>
                </label>

                <label className="grid gap-1 text-xs font-medium text-foreground">
                    <span>Khối lượng đặt tối thiểu<OptionalMark/></span>
                    <input type="number" min={0.5} step={0.5} className={`${INPUT_CLASS} tabular-nums`} {...bindNum('minBookingUnits', 1, 0.5)}/>
                </label>

                <label className="grid gap-1 text-xs font-medium text-foreground">
                    <span className="flex items-center justify-between gap-2">
                        <span>Tiền cọc (VNĐ)<OptionalMark/></span>
                        {Number(form.securityDepositVnd) > 0 && (
                            <span className="text-[0.6875rem] font-medium text-muted tabular-nums">{formatVndCompact(Number(form.securityDepositVnd))}</span>
                        )}
                    </span>
                    <input type="number" min={0} step={100000} className={`${INPUT_CLASS} tabular-nums`} {...bindNum('securityDepositVnd', 0, 0)}/>
                </label>

                <label className="grid gap-1 text-xs font-medium text-foreground">
                    <span>Tỉnh / Thành phố<RequiredMark/></span>
                    <ProvinceSelect
                        required
                        value={form.province}
                        onChange={province => setForm(s => ({...s, province}))}
                        className={INPUT_CLASS}
                    />
                </label>

                <label className="grid gap-1 text-xs font-medium text-foreground">
                    <span>Bán kính phục vụ (km)<OptionalMark/></span>
                    <input type="number" min={5} max={2000} className={`${INPUT_CLASS} tabular-nums`} {...bindNum('serviceRadiusKm', defaultServiceRadiusKm, 5)}/>
                </label>

                <div className="grid gap-1 text-xs font-medium text-foreground">
                    <span>Có mặt / bàn giao (giờ)<OptionalMark/></span>
                    <div className="grid grid-cols-2 gap-2">
                        <input type="number" aria-label="Thời gian có mặt hiện trường (giờ)" min={1} max={720} className={`${INPUT_CLASS} tabular-nums`} {...bindNum('onSiteSlaHours', 24, 1)}/>
                        <input type="number" aria-label="Thời gian bàn giao dữ liệu (giờ)" min={1} max={720} className={`${INPUT_CLASS} tabular-nums`} {...bindNum('deliverySlaHours', 48, 1)}/>
                    </div>
                </div>

                <label className="grid gap-1 text-xs font-medium text-foreground sm:col-span-3">
                    <span>Tóm tắt ngắn<OptionalMark/></span>
                    <input className={INPUT_CLASS} value={form.summary ?? ''} onChange={e => setForm(s => ({...s, summary: e.target.value}))} placeholder="VD: Bàn giao bản đồ trực giao và ảnh độ phân giải cao"/>
                </label>

                <label className="grid gap-1 text-xs font-medium text-foreground sm:col-span-2">
                    <span>Thiết bị & cảm biến<OptionalMark/></span>
                    <input className={INPUT_CLASS} value={form.equipmentSpecs ?? ''} onChange={e => setForm(s => ({...s, equipmentSpecs: e.target.value}))} placeholder="VD: DJI Matrice 350 + cảm biến quang học"/>
                </label>

                <label className="grid gap-1 text-xs font-medium text-foreground">
                    <span>Sản phẩm bàn giao<OptionalMark/></span>
                    <input className={INPUT_CLASS} value={form.deliverablesSummary ?? ''} onChange={e => setForm(s => ({...s, deliverablesSummary: e.target.value}))} placeholder="VD: GeoTIFF, DSM/DTM, báo cáo PDF"/>
                </label>

                <label className="grid gap-1 text-xs font-medium text-foreground sm:col-span-3">
                    <span>Mô tả chi tiết<OptionalMark/></span>
                    <textarea rows={3} className="w-full rounded-control border border-border-input bg-card p-3 text-[0.8125rem] text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/20" value={form.description ?? ''} onChange={e => setForm(s => ({...s, description: e.target.value}))}/>
                </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 border-t border-border/70 pt-3">
                <Button type="button" variant="secondary" disabled={isSaving || isUploadingCover} onClick={() => onSave(false)}>Lưu nháp</Button>
                <Button type="submit" disabled={isSaving || isUploadingCover}>Lưu & Gửi duyệt hiển thị</Button>
            </div>
        </form>
        </ModalDialog>
    );
}
