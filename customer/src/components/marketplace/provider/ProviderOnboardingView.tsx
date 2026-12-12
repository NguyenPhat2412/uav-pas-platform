'use client';

import {useState} from 'react';
import {Button} from '@/components/customer/CustomerUi';
import {OptionalMark, RequiredMark} from '@/components/ui';
import {ProviderDocumentsSection} from '@/components/marketplace/provider/ProviderDocumentsSection';
import {ProviderKycReadinessCard} from '@/components/marketplace/provider/ProviderKycReadinessCard';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {useMyProviderProfile, useProviderOnboardingActions} from '@/hooks/useMarketplace';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {extractActionableError, initialOnboardingForm} from '@/forms/marketplace-forms';
import type {ProviderOnboardingInput, ProviderProfile, ProviderType} from '@/types/marketplace.types';

const INPUT_CLASS =
    'h-10 w-full rounded-control border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-primary';

export default function ProviderOnboardingView() {
    const profileQuery = useMyProviderProfile();
    return (
        <ProviderStudioShell title="Hồ sơ Đối tác & KYC">
            {profileQuery.isLoading ? (
                <div className="h-64 animate-pulse rounded-panel bg-slate-200/70" role="status" aria-label="Đang tải hồ sơ đối tác"/>
            ) : profileQuery.isError ? (
                <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-panel border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-danger" role="alert">
                    <span>{extractActionableError(profileQuery.error, 'Không thể tải hồ sơ đối tác.')}</span>
                    <Button type="button" variant="secondary" onClick={() => void profileQuery.refetch()}>
                        Thử lại
                    </Button>
                </div>
            ) : (
                <OnboardingContent key={profileQuery.data?.id ?? 'new'} profile={profileQuery.data ?? null}/>
            )}
        </ProviderStudioShell>
    );
}

function OnboardingContent({profile}: { profile: ProviderProfile | null }) {
    const {defaultServiceRadiusKm, platformFeeRate} = useSiteInfo();
    const {
        upsertProfile,
        addDocument,
        deleteDocument,
        uploadDocumentFile,
        discardDocumentUpload,
        getDocumentDownloadUrl,
    } = useProviderOnboardingActions();
    const [form, setForm] = useState<ProviderOnboardingInput>(() =>
        initialOnboardingForm(profile, defaultServiceRadiusKm),
    );
    const [savedBanner, setSavedBanner] = useState('');
    const [errorMsg, setErrorMsg] = useState('');

    const step1Done = Boolean(form.displayName.trim() && form.province.trim());
    const step2Done = Boolean(form.bankName?.trim() && form.bankAccountNumber?.trim() && form.bankAccountHolder?.trim());
    const step3Done = Boolean((profile?.documents?.length ?? 0) > 0);

    const saveProfile = async (submitForReview: boolean) => {
        setSavedBanner('');
        setErrorMsg('');
        if (!form.displayName.trim() || !form.province.trim()) {
            setErrorMsg('Vui lòng nhập đầy đủ Tên thương hiệu và Tỉnh/Thành phố đặt trạm chính.');
            return;
        }
        try {
            await upsertProfile.mutateAsync({...form, submitForReview});
            setSavedBanner(
                submitForReview
                    ? 'Đã gửi hồ sơ KYC tới Ban quản trị UAV PAS xét duyệt!'
                    : 'Đã lưu bản nháp hồ sơ đối tác.',
            );
        } catch (err) {
            setErrorMsg(extractActionableError(err, 'Không thể lưu hồ sơ đối tác.'));
        }
    };

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <ProviderKycReadinessCard
                profile={profile}
                providerType={form.providerType}
                platformFeeRate={platformFeeRate}
                step1Done={step1Done}
                step2Done={step2Done}
                step3Done={step3Done}
            />

            {savedBanner && (
                <div className="rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-xs font-bold text-slate-900" role="status">
                    {savedBanner}
                </div>
            )}
            {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-danger" role="alert">
                    {errorMsg}
                </div>
            )}

            <form
                onSubmit={e => { e.preventDefault(); void saveProfile(true); }}
                className="space-y-5 rounded-panel border border-border bg-card p-5 sm:p-6"
            >
                <h2 className="m-0 text-sm font-bold text-slate-900">1. Thông tin đơn vị & Khu vực</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                        <span>Tên thương hiệu<RequiredMark/></span>
                        <input required className={INPUT_CLASS} value={form.displayName} onChange={e => setForm(s => ({...s, displayName: e.target.value}))} placeholder="SkySurvey JSC"/>
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                        <span>Loại hình đối tác<RequiredMark/></span>
                        <select className={INPUT_CLASS} value={form.providerType} onChange={e => setForm(s => ({...s, providerType: e.target.value as ProviderType}))}>
                            <option value="COMPANY">Doanh nghiệp</option>
                            <option value="INDIVIDUAL">Phi công cá nhân</option>
                        </select>
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                        <span>Mã số thuế / CCCD<OptionalMark/></span>
                        <input className={INPUT_CLASS} value={form.taxOrIdNumber ?? ''} onChange={e => setForm(s => ({...s, taxOrIdNumber: e.target.value}))} placeholder="0109xxxxxx"/>
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                        <span>Số chứng chỉ / Giấy phép bay<OptionalMark/></span>
                        <input className={INPUT_CLASS} value={form.flightLicenseNumber ?? ''} onChange={e => setForm(s => ({...s, flightLicenseNumber: e.target.value}))} placeholder="VN-UAV-CERT-2026"/>
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                        <span>Tỉnh / Thành phố chính<RequiredMark/></span>
                        <input required className={INPUT_CLASS} value={form.province} onChange={e => setForm(s => ({...s, province: e.target.value}))} placeholder="Hà Nội, TP. Hồ Chí Minh..."/>
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                        <span>Bán kính phục vụ (km)<OptionalMark/></span>
                        <input type="number" min={5} max={2000} className={INPUT_CLASS} value={form.serviceRadiusKm ?? defaultServiceRadiusKm} onChange={e => setForm(s => ({...s, serviceRadiusKm: Number(e.target.value)}))}/>
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700 sm:col-span-2">
                        <span>Số điện thoại liên hệ<OptionalMark/></span>
                        <input className={INPUT_CLASS} value={form.contactPhone ?? ''} onChange={e => setForm(s => ({...s, contactPhone: e.target.value}))} placeholder="09xx xxx xxx"/>
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700 sm:col-span-2">
                        <span>Giới thiệu ngắn<OptionalMark/></span>
                        <textarea rows={2} className="w-full rounded-control border border-slate-300 bg-white p-3 text-xs font-medium text-slate-900 outline-none focus:border-primary" value={form.bio ?? ''} onChange={e => setForm(s => ({...s, bio: e.target.value}))} placeholder="Thiết bị, kinh nghiệm bay..."/>
                    </label>
                </div>

                <div className="border-t border-border pt-4">
                    <h2 className="m-0 text-sm font-bold text-slate-900">2. Tài khoản ngân hàng nhận giải ngân</h2>
                    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                            <span>Ngân hàng<OptionalMark/></span>
                            <input className={INPUT_CLASS} value={form.bankName ?? ''} onChange={e => setForm(s => ({...s, bankName: e.target.value}))} placeholder="Vietcombank, Techcombank..."/>
                        </label>
                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                            <span>Số tài khoản<OptionalMark/></span>
                            <input className={INPUT_CLASS} value={form.bankAccountNumber ?? ''} onChange={e => setForm(s => ({...s, bankAccountNumber: e.target.value}))} placeholder="1903xxxxxxxx"/>
                        </label>
                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                            <span>Chủ tài khoản (IN HOA)<OptionalMark/></span>
                            <input className={INPUT_CLASS} value={form.bankAccountHolder ?? ''} onChange={e => setForm(s => ({...s, bankAccountHolder: e.target.value}))} placeholder="CONG TY CP SKYSURVEY"/>
                        </label>
                    </div>
                </div>

                <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
                    <Button type="button" variant="secondary" disabled={upsertProfile.isPending} onClick={() => void saveProfile(false)}>
                        Lưu bản nháp
                    </Button>
                    <Button type="submit" disabled={upsertProfile.isPending}>
                        {upsertProfile.isPending ? 'Đang gửi...' : 'Lưu & Gửi duyệt KYC'}
                    </Button>
                </div>
            </form>

            <ProviderDocumentsSection
                profile={profile}
                providerType={form.providerType}
                isAdding={addDocument.isPending}
                onUploadFile={file => uploadDocumentFile.mutateAsync(file)}
                onDiscardUpload={mediaId => void discardDocumentUpload.mutateAsync(mediaId).catch(() => undefined)}
                onGetDocumentDownloadUrl={id => getDocumentDownloadUrl.mutateAsync(id)}
                onAddDocument={doc => addDocument.mutateAsync(doc)}
                onDeleteDocument={id => deleteDocument.mutate(id)}
                onError={setErrorMsg}
            />
        </div>
    );
}
