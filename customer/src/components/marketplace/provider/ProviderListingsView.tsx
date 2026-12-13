'use client';

import {useState} from 'react';
import Link from 'next/link';
import {Edit3, Eye, PauseCircle, PlayCircle, Plus} from 'lucide-react';
import {Button} from '@/components/customer/CustomerUi';
import {ProviderListingForm} from '@/components/marketplace/provider/ProviderListingForm';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {useMyProviderListings, useMyProviderProfile, useProviderListingActions} from '@/hooks/useMarketplace';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {
    extractActionableError,
    formatVndCompact,
    initialListingForm,
    listingTypeLabel,
    moderationStatusLabel,
    pricingUnitLabel,
} from '@/forms/marketplace-forms';
import type {MarketplaceListing, MarketplaceListingUpsertInput} from '@/types/marketplace.types';

export default function ProviderListingsView() {
    const {defaultServiceRadiusKm} = useSiteInfo();
    const profileQuery = useMyProviderProfile();
    const listingsQuery = useMyProviderListings(Boolean(profileQuery.data));
    const {createListing, updateListing, togglePause} = useProviderListingActions();

    const profile = profileQuery.data;
    const listings = listingsQuery.data ?? [];

    const [editingId, setEditingId] = useState<number | 'new' | null>(null);
    const [form, setForm] = useState<MarketplaceListingUpsertInput>(() =>
        initialListingForm(profile?.province || 'Hà Nội', defaultServiceRadiusKm),
    );
    const [errorMsg, setErrorMsg] = useState('');

    const openCreate = () => {
        setErrorMsg('');
        setForm(initialListingForm(profile?.province || 'Hà Nội', profile?.serviceRadiusKm ?? defaultServiceRadiusKm));
        setEditingId('new');
    };

    const openEdit = (item: MarketplaceListing) => {
        setErrorMsg('');
        setForm({
            categoryServiceId: item.categoryServiceId ?? undefined,
            title: item.title,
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

    const save = async (submitForReview: boolean) => {
        if (createListing.isPending || updateListing.isPending) return;
        setErrorMsg('');
        if (!form.title.trim() || !form.province.trim()) {
            setErrorMsg('Vui lòng nhập đầy đủ Tiêu đề gói dịch vụ và Tỉnh/Thành phố phục vụ chính.');
            return;
        }
        const trimmedCover = form.coverImageUrl?.trim() || undefined;
        if (trimmedCover && !/^https?:\/\//i.test(trimmedCover)) {
            setErrorMsg('Đường dẫn ảnh đại diện tin đăng (nếu nhập) phải bắt đầu bằng http:// hoặc https://.');
            return;
        }
        try {
            const payload = {...form, title: form.title.trim(), province: form.province.trim(), coverImageUrl: trimmedCover, submitForReview};
            if (editingId === 'new') {
                await createListing.mutateAsync(payload);
            } else if (typeof editingId === 'number') {
                await updateListing.mutateAsync({id: editingId, payload});
            }
            setEditingId(null);
        } catch (err) {
            setErrorMsg(extractActionableError(err, 'Không thể lưu tin đăng.'));
        }
    };

    return (
        <ProviderStudioShell title="Quản lý Tin đăng Dịch vụ & Cho thuê Thiết bị">
            {profileQuery.isError ? (
                <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-panel border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-danger" role="alert">
                    <span>{extractActionableError(profileQuery.error, 'Không thể tải danh sách tin đăng đối tác.')}</span>
                    <Button type="button" variant="secondary" onClick={() => void profileQuery.refetch()}>Thử lại</Button>
                </div>
            ) : !profileQuery.isLoading && !profile ? (
                <div className="rounded-panel border border-border bg-surface-container-low p-6 text-center" role="status">
                    <h2 className="m-0 text-base font-extrabold text-slate-900">Chưa khởi tạo Hồ sơ Đối tác</h2>
                    <Link href="/customer/provider/onboarding" className="mt-4 inline-flex h-10 items-center justify-center rounded-control bg-primary px-5 text-xs font-bold text-primary-foreground">
                        Đăng ký Đối tác →
                    </Link>
                </div>
            ) : (
                <div className="mx-auto max-w-6xl space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-slate-600">
                            Tổng cộng <strong className="text-slate-900">{listings.length}</strong> tin đăng của bạn
                        </span>
                        <Button
                            onClick={openCreate}
                            aria-label="Tạo tin đăng dịch vụ / cho thuê mới"
                            title="Tạo tin đăng mới"
                            className="h-9 w-9 p-0"
                        >
                            <Plus size={16} aria-hidden="true"/>
                        </Button>
                    </div>

                    {(errorMsg || togglePause.isError) && (
                        <div className="rounded-control border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-danger" role="alert">
                            {errorMsg || extractActionableError(togglePause.error, 'Không thể cập nhật trạng thái hiển thị của tin đăng.')}
                        </div>
                    )}

                    {editingId !== null && (
                        <ProviderListingForm
                            editingId={editingId}
                            form={form}
                            setForm={setForm}
                            defaultServiceRadiusKm={defaultServiceRadiusKm}
                            isSaving={createListing.isPending || updateListing.isPending}
                            onSave={submit => void save(submit)}
                            onClose={() => setEditingId(null)}
                        />
                    )}

                    {listings.length === 0 ? (
                        <div className="rounded-panel border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500" role="status">
                            Bạn chưa có tin đăng nào. Nhấn nút <strong>+</strong> ở góc trên để tạo tin đăng mới.
                        </div>
                    ) : (
                        <div className="overflow-hidden rounded-panel border border-slate-200 bg-white">
                            <div className="max-h-[calc(100dvh-250px)] overflow-auto">
                                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                                    <thead className="sticky top-0 z-10 border-b border-border bg-slate-50 text-[11px] text-slate-500">
                                        <tr>
                                            <th className="px-3.5 py-2.5 font-bold">Dịch vụ</th>
                                            <th className="whitespace-nowrap px-3.5 py-2.5 font-bold">Loại & Khu vực</th>
                                            <th className="whitespace-nowrap px-3.5 py-2.5 font-bold">Đơn giá</th>
                                            <th className="whitespace-nowrap px-3.5 py-2.5 font-bold">Lượt đặt</th>
                                            <th className="whitespace-nowrap px-3.5 py-2.5 font-bold">Trạng thái</th>
                                            <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-bold">Thao tác</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {listings.map(item => (
                                            <tr key={item.id} className="transition-colors hover:bg-slate-50/70">
                                                <td className="max-w-[280px] px-3.5 py-2.5 align-middle">
                                                    <strong className="block truncate text-[13px] font-bold text-slate-900" title={item.title}>
                                                        {item.title}
                                                    </strong>
                                                    {item.moderationNote && (
                                                        <span className="mt-0.5 block truncate text-[11px] text-slate-500" title={item.moderationNote}>
                                                            {item.moderationNote}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="whitespace-nowrap px-3.5 py-2.5 align-middle text-slate-600">
                                                    <span className="rounded-badge bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                                                        {listingTypeLabel(item.listingType)}
                                                    </span>
                                                    <span className="ml-2">{item.province} · {item.serviceRadiusKm} km</span>
                                                </td>
                                                <td className="whitespace-nowrap px-3.5 py-2.5 align-middle tabular-nums">
                                                    <strong className="font-extrabold text-primary">{formatVndCompact(item.basePriceVnd)}</strong>
                                                    <span className="ml-1 text-[11px] text-slate-500">/ {pricingUnitLabel(item.pricingModel)}</span>
                                                </td>
                                                <td className="whitespace-nowrap px-3.5 py-2.5 align-middle font-semibold tabular-nums text-slate-700">
                                                    {item.bookingCount}
                                                </td>
                                                <td className="whitespace-nowrap px-3.5 py-2.5 align-middle">
                                                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${item.moderationStatus === 'PUBLISHED' ? 'bg-slate-900 text-white' : item.moderationStatus === 'PENDING_REVIEW' ? 'bg-slate-200 text-slate-800' : item.moderationStatus === 'REJECTED' ? 'bg-rose-100 text-danger' : 'bg-slate-100 text-slate-700'}`}>
                                                        {moderationStatusLabel(item.moderationStatus)}
                                                    </span>
                                                </td>
                                                <td className="whitespace-nowrap px-3.5 py-2.5 text-right align-middle">
                                                    <div className="inline-flex items-center justify-end gap-1.5">
                                                        {item.moderationStatus === 'PUBLISHED' && (
                                                            <Link
                                                                href={`/services/${item.slug}`}
                                                                target="_blank"
                                                                aria-label={`Xem ${item.title}`}
                                                                title="Xem công khai"
                                                                className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-slate-200 text-slate-700 hover:border-primary hover:text-primary"
                                                            >
                                                                <Eye size={14} aria-hidden="true"/>
                                                            </Link>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => openEdit(item)}
                                                            aria-label={`Sửa ${item.title}`}
                                                            title="Chỉnh sửa"
                                                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border border-slate-200 text-slate-700 hover:border-primary hover:text-primary"
                                                        >
                                                            <Edit3 size={14} aria-hidden="true"/>
                                                        </button>
                                                        {(item.moderationStatus === 'PUBLISHED' || item.moderationStatus === 'PAUSED') && (
                                                            <button
                                                                type="button"
                                                                onClick={() => togglePause.mutate(item.id)}
                                                                aria-label={item.moderationStatus === 'PUBLISHED' ? 'Tạm ẩn' : 'Mở lại'}
                                                                title={item.moderationStatus === 'PUBLISHED' ? 'Tạm ẩn' : 'Mở lại'}
                                                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border border-slate-200 text-slate-700 hover:bg-slate-50"
                                                            >
                                                                {item.moderationStatus === 'PUBLISHED' ? <PauseCircle size={14} aria-hidden="true"/> : <PlayCircle size={14} aria-hidden="true"/>}
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </ProviderStudioShell>
    );
}
