'use client';

import {useState} from 'react';
import {
    Building2,
    CheckCircle2,
    Clock,
    Pencil,
    RefreshCw,
    ShieldAlert,
    Star,
} from 'lucide-react';
import {Alert, Button, OptionalMark, RequiredMark} from '@/components/ui';
import {ProviderOnboardingAreaStep} from '@/components/marketplace/provider/ProviderOnboardingAreaStep';
import {ProviderOnboardingDocumentsStep} from '@/components/marketplace/provider/ProviderOnboardingDocumentsStep';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {type OnboardingStep, ProviderVerificationStepper} from '@/components/marketplace/provider/ProviderVerificationStepper';
import {useMyProviderProfile, useProviderOnboardingActions} from '@/hooks/useMarketplace';
import {useSiteInfo} from '@/hooks/useSiteInfo';
import {extractActionableError, initialOnboardingForm} from '@/forms/marketplace-forms';
import {kycReadiness} from '@/forms/provider-kyc';
import {useI18n} from '@/providers/I18nContext';
import type {
    ProviderOnboardingInput,
    ProviderProfile,
    ProviderType,
} from '@/types/marketplace.types';

const INPUT_CLASS =
    'h-[2.25rem] w-full rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20';

export function ProviderOnboardingView() {
    const {t} = useI18n();
    const profileQuery = useMyProviderProfile();

    return (
        <ProviderStudioShell
            title={t('opsMarketplace.onboarding.title')}
            activeResource="providerOnboarding"
        >
            {profileQuery.isLoading ? (
                <div className="w-full space-y-[1rem]" role="status" aria-label={t('opsMarketplace.common.loading')}>
                    <div className="h-24 animate-pulse rounded-panel bg-slate-200/70"/>
                    <div className="h-14 animate-pulse rounded-panel bg-slate-200/70"/>
                    <div className="h-72 animate-pulse rounded-panel bg-slate-200/70"/>
                </div>
            ) : profileQuery.isError ? (
                <div className="mx-auto max-w-2xl rounded-panel border border-border bg-card p-6 text-center" role="alert">
                    <ShieldAlert size={28} className="mx-auto text-danger" aria-hidden="true"/>
                    <p className="m-0 mt-2 text-sm font-semibold text-slate-900">
                        {extractActionableError(profileQuery.error, t('opsMarketplace.common.loading'))}
                    </p>
                    <Button
                        type="button"
                        variant="secondary"
                        className="mt-4"
                        onClick={() => void profileQuery.refetch()}
                    >
                        <RefreshCw size={14} className="mr-1.5 inline" aria-hidden="true"/>
                        {t('opsMarketplace.common.retry')}
                    </Button>
                </div>
            ) : (
                <OnboardingWizard key={profileQuery.data?.id ?? 'new'} profile={profileQuery.data ?? null}/>
            )}
        </ProviderStudioShell>
    );
}

function OnboardingWizard({profile}: { profile: ProviderProfile | null }) {
    const {t} = useI18n();
    const {defaultServiceRadiusKm} = useSiteInfo();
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
    const [step, setStep] = useState<OnboardingStep>(() =>
        !profile ? 1 : status === 'PENDING_REVIEW' || status === 'VERIFIED' || readiness.missing.length === 0 ? 3 : 2,
    );
    const [savedBanner, setSavedBanner] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [submitted, setSubmitted] = useState(false);
    const awaitingReview = submitted || status === 'PENDING_REVIEW';

    const goTo = (next: OnboardingStep) => {
        setSavedBanner('');
        setErrorMsg('');
        setStep(next);
    };

    const saveProfile = async (submitForReview: boolean, nextStep?: OnboardingStep) => {
        setSavedBanner('');
        setErrorMsg('');
        if (!form.displayName.trim()) {
            setErrorMsg(t('opsMarketplace.onboarding.actions.errorMissing'));
            setStep(1);
            return;
        }
        // Drafts may stay incomplete; review requires tax / ID and payout bank details (enforced by the backend too).
        if (submitForReview && !form.taxOrIdNumber?.trim()) {
            setErrorMsg(t('opsMarketplace.onboarding.actions.errorTaxIdRequired'));
            return;
        }
        if (
            submitForReview &&
            (!form.bankName?.trim() || !form.bankAccountNumber?.trim() || !form.bankAccountHolder?.trim())
        ) {
            setErrorMsg(t('opsMarketplace.onboarding.actions.errorBankRequired'));
            setStep(1);
            return;
        }
        try {
            await upsertProfile.mutateAsync({
                ...form,
                displayName: form.displayName.trim(),
                province: form.province.trim() || 'Hà Nội',
                submitForReview,
            });
            if (submitForReview) {
                setSubmitted(true);
            } else {
                setSavedBanner(t('opsMarketplace.onboarding.actions.savedDraft'));
            }
            if (nextStep) setStep(nextStep);
        } catch (err) {
            setErrorMsg(extractActionableError(err, t('opsMarketplace.onboarding.actions.saveFailed')));
        }
    };


    return (
        <div className="w-full space-y-[1rem]">
            <div className="flex flex-wrap items-center justify-between gap-[0.75rem] rounded-panel border border-border bg-card px-[1rem] py-[0.875rem]">
                <div className="flex items-start gap-3">
                    <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control ${
                            status === 'VERIFIED'
                                ? 'bg-slate-900 text-white'
                                : status === 'PENDING_REVIEW'
                                  ? 'bg-uav-red-light text-primary'
                                  : status === 'REJECTED'
                                    ? 'bg-rose-100 text-danger'
                                    : 'bg-slate-100 text-slate-700'
                        }`}
                    >
                        {status === 'PENDING_REVIEW' ? (
                            <Clock size={20} aria-hidden="true"/>
                        ) : status === 'REJECTED' ? (
                            <ShieldAlert size={20} aria-hidden="true"/>
                        ) : (
                            <CheckCircle2 size={20} aria-hidden="true"/>
                        )}
                    </span>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <strong className="text-base font-semibold text-slate-900">
                                {status === 'PENDING_REVIEW'
                                    ? t('opsMarketplace.onboarding.statusCard.pendingTitle')
                                    : status === 'VERIFIED'
                                      ? t('opsMarketplace.onboarding.statusCard.verifiedTitle')
                                      : status === 'REJECTED'
                                        ? t('opsMarketplace.onboarding.statusCard.rejectedTitle')
                                        : status === 'SUSPENDED'
                                          ? t('opsMarketplace.onboarding.statusCard.suspendedTitle')
                                          : t('opsMarketplace.onboarding.statusCard.draftTitle')}
                            </strong>
                            <span className="rounded-full bg-uav-red-light px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-primary">
                                {t(`opsMarketplace.studio.verification.${status}`)}
                            </span>
                        </div>
                        <p className="m-0 mt-[0.125rem] text-[0.8125rem] text-muted">
                            {status === 'PENDING_REVIEW'
                                ? t('opsMarketplace.onboarding.statusCard.pendingDesc')
                                : status === 'VERIFIED'
                                  ? t('opsMarketplace.onboarding.statusCard.verifiedDesc')
                                  : profile?.reviewNote
                                    ? t('opsMarketplace.onboarding.statusCard.reviewNote', {note: profile.reviewNote})
                                    : status === 'SUSPENDED'
                                      ? t('opsMarketplace.onboarding.statusCard.suspendedDesc')
                                      : t('opsMarketplace.onboarding.subtitle')}
                        </p>
                    </div>
                </div>

                {profile && (
                    <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <Star size={14} className="text-primary" aria-hidden="true"/>
                            {t('opsMarketplace.onboarding.statusCard.rating')}:{' '}
                            <strong className="text-slate-900">{Number(profile.ratingAvg || 0).toFixed(1)}</strong>
                        </span>
                        <span className="whitespace-nowrap">
                            {t('opsMarketplace.onboarding.statusCard.completed')}:{' '}
                            <strong className="text-slate-900">{profile.completedMissionsCount}</strong>
                        </span>
                    </div>
                )}
            </div>

            <ProviderVerificationStepper
                step={step}
                done={[Boolean(profile), readiness.missing.length === 0, awaitingReview || status === 'VERIFIED']}
                canNavigate={Boolean(profile)}
                onSelect={goTo}
            />

            {savedBanner && (
                <div className="rounded-panel border border-border bg-card px-4 py-3 text-xs font-semibold text-foreground" role="status">
                    {savedBanner}
                </div>
            )}
            {errorMsg && (
                <Alert variant="error" className="py-3 text-xs font-semibold">
                    {errorMsg}
                </Alert>
            )}

            {step === 1 && (
                <section className="w-full overflow-hidden rounded-panel border border-border bg-card">
                    <div className="flex items-center gap-2 border-b border-border bg-[#fafafa] px-4 py-3">
                        <Building2 size={16} className="text-primary" aria-hidden="true"/>
                        <h2 className="m-0 text-sm font-semibold text-foreground">
                            {t('opsMarketplace.onboarding.steps.profile')}
                        </h2>
                    </div>

                    <div className="flex flex-col gap-4 p-4 sm:p-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                            <span>
                                {t('opsMarketplace.onboarding.fields.displayName')}
                                <RequiredMark/>
                            </span>
                            <input
                                required
                                className={INPUT_CLASS}
                                value={form.displayName}
                                onChange={e => setForm(s => ({...s, displayName: e.target.value}))}
                                placeholder={t('opsMarketplace.onboarding.fields.displayNamePlaceholder')}
                            />
                        </label>

                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                            <span>
                                {t('opsMarketplace.onboarding.fields.providerType')}
                                <RequiredMark/>
                            </span>
                            <select
                                className={INPUT_CLASS}
                                value={form.providerType}
                                onChange={e => setForm(s => ({...s, providerType: e.target.value as ProviderType}))}
                            >
                                <option value="COMPANY">{t('opsMarketplace.onboarding.fields.typeCompany')}</option>
                                <option value="INDIVIDUAL">{t('opsMarketplace.onboarding.fields.typeIndividual')}</option>
                            </select>
                        </label>

                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                            <span>
                                {t('opsMarketplace.onboarding.fields.taxOrIdNumber')}
                                <RequiredMark/>
                            </span>
                            <input
                                aria-required
                                className={INPUT_CLASS}
                                value={form.taxOrIdNumber ?? ''}
                                onChange={e => setForm(s => ({...s, taxOrIdNumber: e.target.value}))}
                            />
                        </label>

                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                            <span>
                                {t('opsMarketplace.onboarding.fields.flightLicenseNumber')}
                                <OptionalMark/>
                            </span>
                            <input
                                className={INPUT_CLASS}
                                value={form.flightLicenseNumber ?? ''}
                                onChange={e => setForm(s => ({...s, flightLicenseNumber: e.target.value}))}
                            />
                        </label>

                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                            <span>
                                {t('opsMarketplace.onboarding.fields.contactPhone')}
                                <OptionalMark/>
                            </span>
                            <input
                                className={INPUT_CLASS}
                                value={form.contactPhone ?? ''}
                                onChange={e => setForm(s => ({...s, contactPhone: e.target.value}))}
                            />
                        </label>

                        <label className="grid gap-1.5 text-xs font-semibold text-slate-700 sm:col-span-2">
                            <span>
                                {t('opsMarketplace.onboarding.fields.bio')}
                                <OptionalMark/>
                            </span>
                            <textarea
                                rows={3}
                                className="w-full rounded-control border border-border-input bg-card p-[0.625rem] text-[0.8125rem] text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20"
                                value={form.bio ?? ''}
                                onChange={e => setForm(s => ({...s, bio: e.target.value}))}
                                placeholder={t('opsMarketplace.onboarding.fields.bioPlaceholder')}
                            />
                        </label>
                    </div>

                    <ProviderOnboardingAreaStep
                        form={form}
                        defaultServiceRadiusKm={defaultServiceRadiusKm}
                        onFormChange={setForm}
                    />

                    <div className="flex flex-wrap justify-end gap-2.5 border-t border-border/80 pt-4">
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={upsertProfile.isPending}
                            onClick={() => void saveProfile(false)}
                        >
                            {t('opsMarketplace.onboarding.actions.saveDraft')}
                        </Button>
                        <Button
                            type="button"
                            disabled={upsertProfile.isPending}
                            onClick={() => void saveProfile(false, 2)}
                        >
                            {t('opsMarketplace.onboarding.actions.saveAndNext')}
                        </Button>
                    </div>
                    </div>
                </section>
            )}

            {step === 2 && (
                <ProviderOnboardingDocumentsStep
                    profile={profile}
                    providerType={form.providerType}
                    isDeleting={deleteDocument.isPending}
                    onUploadFile={file => uploadDocumentFile.mutateAsync(file)}
                    onDiscardUpload={mediaId => void discardDocumentUpload.mutateAsync(mediaId).catch(() => undefined)}
                    onGetDocumentDownloadUrl={id => getDocumentDownloadUrl.mutateAsync(id)}
                    onAddDocument={doc => addDocument.mutateAsync(doc)}
                    onDeleteDocument={docId => deleteDocument.mutate(docId)}
                    onBack={() => goTo(1)}
                    onNext={() => goTo(3)}
                />
            )}

            {step === 3 && (
                <section className="w-full overflow-hidden rounded-panel border border-border bg-card">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[#fafafa] px-4 py-2.5">
                        <h2 className="m-0 text-sm font-semibold text-foreground">
                            {t('opsMarketplace.onboarding.review.title')}
                        </h2>
                        <button
                            type="button"
                            onClick={() => goTo(1)}
                            aria-label={t('opsMarketplace.onboarding.review.edit')}
                            title={t('opsMarketplace.onboarding.review.edit')}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground"
                        >
                            <Pencil size={13} aria-hidden="true"/>
                        </button>
                    </div>
                    <div className="space-y-5 p-4 sm:p-5">
                    <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                        {[
                            [t('opsMarketplace.onboarding.fields.displayName'), form.displayName],
                            [
                                t('opsMarketplace.onboarding.fields.providerType'),
                                form.providerType === 'COMPANY'
                                    ? t('opsMarketplace.onboarding.fields.typeCompany')
                                    : t('opsMarketplace.onboarding.fields.typeIndividual'),
                            ],
                            [t('opsMarketplace.onboarding.fields.taxOrIdNumber'), form.taxOrIdNumber],
                            [t('opsMarketplace.onboarding.fields.flightLicenseNumber'), form.flightLicenseNumber],
                            [
                                t('opsMarketplace.onboarding.fields.province'),
                                [
                                    form.province,
                                    form.serviceRadiusKm ? `${form.serviceRadiusKm} km` : '',
                                ]
                                    .filter(Boolean)
                                    .join(' · '),
                            ],
                            [t('opsMarketplace.onboarding.fields.contactPhone'), form.contactPhone],
                            [
                                t('opsMarketplace.onboarding.fields.bankName'),
                                [form.bankName, form.bankAccountNumber].filter(Boolean).join(' · '),
                            ],
                            [t('opsMarketplace.onboarding.fields.bankAccountHolder'), form.bankAccountHolder],
                        ].map(([label, value]) => (
                            <div key={label} className="flex justify-between gap-3 border-b border-slate-100 py-1.5">
                                <dt className="shrink-0 text-slate-500">{label}</dt>
                                <dd className={`m-0 text-right font-semibold ${value?.trim() ? 'text-slate-900' : 'text-slate-400'}`}>
                                    {value?.trim() || t('opsMarketplace.onboarding.review.notEntered')}
                                </dd>
                            </div>
                        ))}
                    </dl>
                    {form.bio?.trim() && (
                        <div className="border-b border-slate-100 pb-2 text-xs">
                            <span className="block text-slate-500">{t('opsMarketplace.onboarding.fields.bio')}</span>
                            <p className="m-0 mt-1 leading-relaxed text-slate-800">{form.bio.trim()}</p>
                        </div>
                    )}

                    <div className="flex flex-col gap-2.5 border-y border-border/70 py-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                            <strong className="text-slate-900">{t('opsMarketplace.onboarding.review.requiredDocs')}</strong>
                            <span className="font-bold tabular-nums text-slate-900">{readiness.done}/{readiness.total}</span>
                        </div>
                        {readiness.canSubmit ? (
                            <>
                                <p className="m-0 font-semibold text-slate-700">{t('opsMarketplace.onboarding.review.ready')}</p>
                                <ul className="m-0 grid list-none grid-cols-1 gap-1.5 p-0 pt-1 sm:grid-cols-2">
                                    {readiness.required.map(code => {
                                        const doc = (profile?.documents ?? []).find(
                                            d => d.documentType === code && d.status !== 'REJECTED',
                                        );
                                        return (
                                            <li key={code} className="flex items-center gap-1.5 text-slate-700">
                                                <CheckCircle2 size={13} className="shrink-0 text-slate-900" aria-hidden="true"/>
                                                <span className="truncate">{t(`opsMarketplace.onboarding.documents.types.${code}`)}</span>
                                                {doc?.documentNumber && (
                                                    <span className="ml-auto shrink-0 font-mono text-[0.6875rem] text-slate-500">
                                                        {doc.documentNumber}
                                                    </span>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </>
                        ) : (
                            <>
                                <p className="m-0 font-semibold text-danger">{t('opsMarketplace.onboarding.review.missingTitle')}</p>
                                <ul className="m-0 list-disc space-y-0.5 pl-5 text-slate-700">
                                    {!readiness.taxOk && <li>{t('opsMarketplace.onboarding.review.missingTaxId')}</li>}
                                    {readiness.missing.map(code => (
                                        <li key={code}>
                                            {t(`opsMarketplace.onboarding.documents.types.${code}`)}
                                            {(profile?.documents ?? []).some(d => d.documentType === code)
                                                ? t('opsMarketplace.onboarding.review.rejectedSuffix')
                                                : ''}
                                        </li>
                                    ))}
                                </ul>
                                {readiness.missing.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => goTo(2)}
                                        className="text-xs font-semibold text-primary hover:underline"
                                    >
                                        {t('opsMarketplace.onboarding.review.fixDocs')}
                                    </button>
                                )}
                            </>
                        )}
                    </div>

                    {awaitingReview ? (
                        <div className="flex items-start gap-3 rounded-control bg-[#fafafa] p-4 text-xs" role="status">
                            <Clock size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true"/>
                            <div>
                                <strong className="block text-sm text-foreground">
                                    {t('opsMarketplace.onboarding.review.awaitingTitle')}
                                </strong>
                                <p className="m-0 mt-1 text-muted">{t('opsMarketplace.onboarding.review.awaitingDesc')}</p>
                            </div>
                        </div>
                    ) : status === 'VERIFIED' ? (
                        <p className="m-0 rounded-control bg-[#fafafa] p-4 text-xs font-semibold text-foreground" role="status">
                            {t('opsMarketplace.onboarding.review.verified')}
                        </p>
                    ) : null}

                    <div className="flex flex-wrap justify-between gap-2.5 border-t border-border/80 pt-4">
                        <Button type="button" variant="secondary" onClick={() => goTo(2)}>
                            {t('opsMarketplace.common.back')}
                        </Button>
                        {!awaitingReview && status !== 'VERIFIED' && (
                            <Button
                                type="button"
                                disabled={!readiness.canSubmit || upsertProfile.isPending}
                                onClick={() => void saveProfile(true)}
                            >
                                {upsertProfile.isPending
                                    ? t('opsMarketplace.onboarding.actions.submitting')
                                    : t('opsMarketplace.onboarding.review.submit')}
                            </Button>
                        )}
                    </div>
                    </div>
                </section>
            )}
        </div>
    );
}
export default ProviderOnboardingView;
