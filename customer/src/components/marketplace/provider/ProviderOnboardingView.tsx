'use client';

import {useState} from 'react';
import {ArrowRight, CheckCircle2, Clock, Pencil} from 'lucide-react';
import {Button} from '@/components/customer/CustomerUi';
import {ProvinceSelect} from '@/components/shared/ProvinceSelect';
import {OptionalMark, RequiredMark} from '@/components/ui';
import {documentTypeLabel, ProviderDocumentsSection} from '@/components/marketplace/provider/ProviderDocumentsSection';
import {ProviderKycReadinessCard} from '@/components/marketplace/provider/ProviderKycReadinessCard';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {useMyProviderProfile, useProviderOnboardingActions} from '@/hooks/useMarketplace';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {extractActionableError, initialOnboardingForm} from '@/forms/marketplace-forms';
import {kycReadiness} from '@/forms/provider-kyc';
import type {ProviderOnboardingInput, ProviderProfile, ProviderType} from '@/types/marketplace.types';

const INPUT_CLASS =
    'h-9 w-full rounded-control border border-border-input bg-card px-3 text-[0.8125rem] font-normal text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20';

export default function ProviderOnboardingView() {
    const profileQuery = useMyProviderProfile();
    return (
        <ProviderStudioShell title="Hồ sơ & xác minh đối tác">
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

const STEPS = [
    {id: 1 as const, label: 'Thông tin đối tác'},
    {id: 2 as const, label: 'Giấy tờ'},
    {id: 3 as const, label: 'Xem lại & gửi duyệt'},
];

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
    const status = profile?.verificationStatus ?? 'DRAFT';
    const readiness = kycReadiness(form.providerType, profile?.documents ?? [], form.taxOrIdNumber);
    const [step, setStep] = useState<1 | 2 | 3>(() =>
        !profile ? 1 : status === 'PENDING_REVIEW' || status === 'VERIFIED' || readiness.missing.length === 0 ? 3 : 2,
    );
    const [savedBanner, setSavedBanner] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [submitted, setSubmitted] = useState(false);
    const awaitingReview = submitted || status === 'PENDING_REVIEW';

    const goTo = (next: 1 | 2 | 3) => {
        setSavedBanner('');
        setErrorMsg('');
        setStep(next);
    };

    const saveProfile = async (submitForReview: boolean, nextStep?: 2) => {
        setSavedBanner('');
        setErrorMsg('');
        if (!form.displayName.trim() || !form.province.trim()) {
            setErrorMsg('Vui lòng nhập đầy đủ Tên thương hiệu và Tỉnh/Thành phố đặt trạm chính.');
            setStep(1);
            return;
        }
        // Drafts may stay incomplete; review requires tax / ID and payout bank details (enforced by the backend too).
        if (submitForReview && !form.taxOrIdNumber?.trim()) {
            setErrorMsg('Vui lòng nhập Mã số thuế / CCCD ở Bước 1 trước khi gửi duyệt hồ sơ.');
            return;
        }
        if (
            submitForReview &&
            (!form.bankName?.trim() || !form.bankAccountNumber?.trim() || !form.bankAccountHolder?.trim())
        ) {
            setErrorMsg('Vui lòng nhập đầy đủ Ngân hàng, Số tài khoản và Chủ tài khoản ở Bước 1 trước khi gửi duyệt hồ sơ.');
            setStep(1);
            return;
        }
        try {
            await upsertProfile.mutateAsync({...form, submitForReview});
            if (submitForReview) {
                setSubmitted(true);
            } else {
                setSavedBanner('Đã lưu bản nháp hồ sơ đối tác.');
            }
            if (nextStep) setStep(nextStep);
        } catch (err) {
            setErrorMsg(extractActionableError(err, 'Không thể lưu hồ sơ đối tác.'));
        }
    };

    const stepDone = [Boolean(profile), readiness.missing.length === 0, awaitingReview || status === 'VERIFIED'];

    return (
        <div className="mx-auto flex max-w-4xl flex-col gap-4">
            <ProviderKycReadinessCard profile={profile} providerType={form.providerType} platformFeeRate={platformFeeRate}/>

            <nav aria-label="Các bước đăng ký đối tác">
                <ol className="m-0 flex list-none items-center gap-1.5 rounded-panel border border-border bg-card p-2 sm:gap-2">
                    {STEPS.flatMap((item, idx) => {
                        const active = step === item.id;
                        const nodes = [
                            <li key={item.id} className="flex min-w-0 flex-1">
                                <button
                                    type="button"
                                    aria-current={active ? 'step' : undefined}
                                    disabled={item.id > 1 && !profile}
                                    onClick={() => goTo(item.id)}
                                    className={`flex min-h-9 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-control px-2 py-1.5 text-[0.6875rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 sm:gap-2 sm:text-xs ${
                                        active
                                            ? 'bg-primary text-white'
                                            : stepDone[idx]
                                              ? 'bg-uav-red-light text-primary'
                                              : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                                    }`}
                                >
                                    <span
                                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[0.6875rem] font-bold tabular-nums ${
                                            active ? 'bg-white/20' : 'bg-white'
                                        }`}
                                    >
                                        {stepDone[idx] && !active ? <CheckCircle2 size={12} aria-hidden="true"/> : item.id}
                                    </span>
                                    <span className="truncate leading-tight">{item.label}</span>
                                </button>
                            </li>,
                        ];
                        if (idx < STEPS.length - 1) {
                            nodes.push(
                                <li key={`sep-${item.id}`} aria-hidden="true" className="hidden shrink-0 items-center sm:flex">
                                    <ArrowRight size={14} className={stepDone[idx] ? 'text-primary' : 'text-slate-300'}/>
                                </li>,
                            );
                        }
                        return nodes;
                    })}
                </ol>
            </nav>

            {savedBanner && (
                <div className="rounded-control border border-slate-300 bg-slate-100 px-4 py-3 text-xs font-bold text-slate-900" role="status">
                    {savedBanner}
                </div>
            )}
            {errorMsg && (
                <div className="rounded-control border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-danger" role="alert">
                    {errorMsg}
                </div>
            )}

            {step === 1 && (
                <form
                    onSubmit={e => { e.preventDefault(); void saveProfile(false, 2); }}
                    className="flex flex-col gap-4 rounded-panel border border-border bg-card p-4 sm:p-5"
                >
                    <h2 className="m-0 text-sm font-bold text-slate-900">Thông tin đơn vị & khu vực</h2>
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
                            <span>Mã số thuế / CCCD<RequiredMark/></span>
                            <input aria-required className={INPUT_CLASS} value={form.taxOrIdNumber ?? ''} onChange={e => setForm(s => ({...s, taxOrIdNumber: e.target.value}))} placeholder="0109xxxxxx"/>
                        </label>
                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                            <span>Số chứng chỉ / Giấy phép bay<OptionalMark/></span>
                            <input className={INPUT_CLASS} value={form.flightLicenseNumber ?? ''} onChange={e => setForm(s => ({...s, flightLicenseNumber: e.target.value}))} placeholder="VN-UAV-CERT-2026"/>
                        </label>
                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                            <span>Tỉnh / Thành phố chính<RequiredMark/></span>
                            <ProvinceSelect
                                required
                                value={form.province}
                                onChange={province => setForm(s => ({...s, province}))}
                                className={INPUT_CLASS}
                            />
                        </label>
                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                            <span>Bán kính phục vụ (km)<OptionalMark/></span>
                            <input type="number" min={5} max={2000} className={INPUT_CLASS} value={form.serviceRadiusKm ?? defaultServiceRadiusKm} onChange={e => setForm(s => ({...s, serviceRadiusKm: Number(e.target.value)}))}/>
                        </label>
                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                            <span>Số điện thoại liên hệ<OptionalMark/></span>
                            <input type="tel" className={INPUT_CLASS} value={form.contactPhone ?? ''} onChange={e => setForm(s => ({...s, contactPhone: e.target.value}))} placeholder="09xx xxx xxx"/>
                        </label>
                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700 sm:col-span-2">
                            <span>Giới thiệu ngắn<OptionalMark/></span>
                            <textarea rows={3} className="w-full rounded-control border border-border-input bg-card px-3 py-2 text-[0.8125rem] font-normal text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20" value={form.bio ?? ''} onChange={e => setForm(s => ({...s, bio: e.target.value}))} placeholder="Thiết bị, kinh nghiệm bay..."/>
                        </label>
                    </div>

                    <div className="border-t border-border pt-4">
                        <h2 className="m-0 text-sm font-bold text-slate-900">Tài khoản ngân hàng nhận giải ngân</h2>
                        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                                <span>Ngân hàng<RequiredMark/></span>
                                <input aria-required className={INPUT_CLASS} value={form.bankName ?? ''} onChange={e => setForm(s => ({...s, bankName: e.target.value}))} placeholder="Vietcombank, Techcombank..."/>
                            </label>
                            <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                                <span>Số tài khoản<RequiredMark/></span>
                                <input aria-required className={INPUT_CLASS} value={form.bankAccountNumber ?? ''} onChange={e => setForm(s => ({...s, bankAccountNumber: e.target.value}))} placeholder="1903xxxxxxxx"/>
                            </label>
                            <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                                <span>Chủ tài khoản (IN HOA)<RequiredMark/></span>
                                <input aria-required className={INPUT_CLASS} value={form.bankAccountHolder ?? ''} onChange={e => setForm(s => ({...s, bankAccountHolder: e.target.value}))} placeholder="CONG TY CP SKYSURVEY"/>
                            </label>
                        </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
                        <Button type="button" variant="secondary" disabled={upsertProfile.isPending} onClick={() => void saveProfile(false)}>
                            Lưu bản nháp
                        </Button>
                        <Button type="submit" disabled={upsertProfile.isPending}>
                            {upsertProfile.isPending ? 'Đang lưu...' : 'Lưu & tiếp tục'}
                        </Button>
                    </div>
                </form>
            )}

            {step === 2 && (
                <>
                    <ProviderDocumentsSection
                        profile={profile}
                        providerType={form.providerType}
                        onUploadFile={file => uploadDocumentFile.mutateAsync(file)}
                        onDiscardUpload={mediaId => void discardDocumentUpload.mutateAsync(mediaId).catch(() => undefined)}
                        onGetDocumentDownloadUrl={id => getDocumentDownloadUrl.mutateAsync(id)}
                        onAddDocument={doc => addDocument.mutateAsync(doc)}
                        onDeleteDocument={id => deleteDocument.mutate(id)}
                        onError={setErrorMsg}
                    />
                    <div className="flex flex-wrap justify-between gap-3">
                        <Button type="button" variant="secondary" onClick={() => goTo(1)}>
                            Quay lại
                        </Button>
                        <Button type="button" onClick={() => goTo(3)}>
                            Tiếp tục
                        </Button>
                    </div>
                </>
            )}

            {step === 3 && (
                <section className="flex flex-col gap-5 rounded-panel border border-border bg-card p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="m-0 text-sm font-bold text-slate-900">Xem lại hồ sơ</h2>
                        <button
                            type="button"
                            onClick={() => goTo(1)}
                            aria-label="Sửa thông tin"
                            title="Sửa thông tin"
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-primary"
                        >
                            <Pencil size={14} aria-hidden="true"/>
                        </button>
                    </div>
                    <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                        {[
                            ['Tên thương hiệu', form.displayName],
                            ['Loại hình', form.providerType === 'COMPANY' ? 'Doanh nghiệp' : 'Phi công cá nhân'],
                            ['Mã số thuế / CCCD', form.taxOrIdNumber],
                            ['Tỉnh / Thành phố chính', form.province],
                            ['Số điện thoại', form.contactPhone],
                            ['Ngân hàng nhận giải ngân', [form.bankName, form.bankAccountNumber].filter(Boolean).join(' · ')],
                        ].map(([label, value]) => (
                            <div key={label} className="flex justify-between gap-3 border-b border-slate-100 py-1.5">
                                <dt className="text-slate-500">{label}</dt>
                                <dd className={`m-0 text-right font-semibold ${value?.trim() ? 'text-slate-900' : 'text-slate-400'}`}>
                                    {value?.trim() || 'Chưa nhập'}
                                </dd>
                            </div>
                        ))}
                    </dl>

                    <div className="flex flex-col gap-2 rounded-control bg-slate-900/[0.03] p-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                            <strong className="text-slate-900">Giấy tờ bắt buộc</strong>
                            <span className="font-bold tabular-nums text-slate-900">{readiness.done}/{readiness.total}</span>
                        </div>
                        {readiness.missing.length === 0 && readiness.taxOk ? (
                            <p className="m-0 font-semibold text-slate-700">Hồ sơ đã đủ điều kiện gửi duyệt.</p>
                        ) : (
                            <>
                                <p className="m-0 font-semibold text-danger">Còn thiếu:</p>
                                <ul className="m-0 list-disc space-y-0.5 pl-5 text-slate-700">
                                    {!readiness.taxOk && <li>Mã số thuế / CCCD (Bước 1)</li>}
                                    {readiness.missing.map(code => (
                                        <li key={code}>
                                            {documentTypeLabel(code)}
                                            {(profile?.documents ?? []).some(d => d.documentType === code) ? ' (bị từ chối, cần nộp lại)' : ''}
                                        </li>
                                    ))}
                                </ul>
                                {readiness.missing.length > 0 && (
                                    <button type="button" onClick={() => goTo(2)} className="text-xs font-bold text-primary hover:underline">
                                        Bổ sung giấy tờ
                                    </button>
                                )}
                            </>
                        )}
                    </div>

                    {awaitingReview ? (
                        <div className="flex items-start gap-3 rounded-control border border-slate-300 bg-slate-100 p-4 text-xs" role="status">
                            <Clock size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true"/>
                            <div>
                                <strong className="block text-sm text-slate-900">Đang chờ admin duyệt</strong>
                                <p className="m-0 mt-1 text-slate-600">
                                    Bạn sẽ nhận thông báo khi giấy tờ được duyệt hoặc cần bổ sung. Trong lúc chờ, bạn vẫn có thể bổ sung giấy tờ ở Bước 2.
                                </p>
                            </div>
                        </div>
                    ) : status === 'VERIFIED' && readiness.canSubmit && !(profile?.documents ?? []).some(d => (d.status || '').toUpperCase() === 'PENDING') ? (
                        <p className="m-0 rounded-control border border-slate-300 bg-slate-100 p-4 text-xs font-semibold text-slate-900" role="status">
                            Hồ sơ đã được xác minh. Bạn có thể đăng dịch vụ và nhận đơn.
                        </p>
                    ) : null}

                    <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-4">
                        <Button type="button" variant="secondary" onClick={() => goTo(2)}>
                            Quay lại
                        </Button>
                        {!awaitingReview && !(status === 'VERIFIED' && readiness.canSubmit && !(profile?.documents ?? []).some(d => (d.status || '').toUpperCase() === 'PENDING')) && (
                            <Button
                                type="button"
                                disabled={!readiness.canSubmit || upsertProfile.isPending}
                                onClick={() => void saveProfile(true)}
                            >
                                {upsertProfile.isPending ? 'Đang gửi...' : 'Gửi duyệt hồ sơ'}
                            </Button>
                        )}
                    </div>
                </section>
            )}
        </div>
    );
}
