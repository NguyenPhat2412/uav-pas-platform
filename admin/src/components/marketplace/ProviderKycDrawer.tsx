'use client';

import {useState} from 'react';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Landmark,
    MapPin,
    Phone,
    ShieldCheck,
} from 'lucide-react';
import {Drawer, Metadata} from '@/components/data/Drawer';
import {Button} from '@/components/ui';
import {ProviderDocumentReviewList} from '@/components/marketplace/ProviderDocumentReviewList';
import {ProviderVerificationWorkflowCard} from '@/components/marketplace/ProviderVerificationWorkflowCard';
import {ProviderVerifyStep} from '@/components/marketplace/ProviderVerifyStep';
import {sanitizeMarketplaceText} from '@/forms/admin-marketplace-form';
import {evaluateProviderVerificationReadiness} from '@/forms/provider-verification-checklist';
import {useI18n} from '@/providers/I18nContext';
import type {
    AdminProviderDocument,
    AdminProviderProfile,
    ProviderVerificationStatus,
} from '@/types/marketplace.types';

export function ProviderKycDrawer({
    provider,
    defaultFeePct,
    noteValue,
    feeValue,
    canModerate,
    isPending,
    error,
    isModeratingDoc = false,
    onNoteChange,
    onFeeChange,
    onModerate,
    onModerateDoc,
    onOpenDoc,
    onClose,
}: {
    provider: AdminProviderProfile;
    defaultFeePct: string;
    noteValue: string;
    feeValue: string;
    canModerate: boolean;
    isPending: boolean;
    error?: string;
    isModeratingDoc?: boolean;
    onNoteChange: (val: string) => void;
    onFeeChange: (val: string) => void;
    onModerate: (status: ProviderVerificationStatus) => void;
    onModerateDoc?: (doc: AdminProviderDocument, status: 'APPROVED' | 'REJECTED', reviewerNote?: string) => void;
    onOpenDoc: (doc: AdminProviderDocument) => void;
    onClose: () => void;
}) {
    const {t, formatDate} = useI18n();
    const [step, setStep] = useState<1 | 2 | 3>(1);
    const readiness = evaluateProviderVerificationReadiness(provider);
    const steps = [
        {num: 1 as const, title: t('adminCommerce.marketplace.providers.review.step1'), done: readiness.bankInfoOk,
            meta: t(readiness.bankInfoOk ? 'adminCommerce.marketplace.providers.review.bankOk' : 'adminCommerce.marketplace.providers.review.bankMissingShort')},
        {num: 2 as const, title: t('adminCommerce.marketplace.providers.review.step2'), done: readiness.notApproved.length === 0,
            meta: t('adminCommerce.marketplace.providers.review.docsMeta', {approved: readiness.requiredApproved, total: readiness.requiredTotal})},
        {num: 3 as const, title: t('adminCommerce.marketplace.providers.review.step3'), done: provider.verificationStatus === 'VERIFIED',
            meta: t(`adminCommerce.marketplace.providerStatus.${provider.verificationStatus}`)},
    ];

    const handleAppendReason = (reason: string) => {
        const trimmed = noteValue.trim();
        if (trimmed.includes(reason)) return;
        onNoteChange(trimmed ? `${trimmed} ${reason}` : reason);
    };

    return (
        <Drawer
            wide
            title={t('adminCommerce.marketplace.providers.drawerTitle', {name: sanitizeMarketplaceText(provider.displayName)})}
            onClose={onClose}
        >
            <ol aria-label={t('adminCommerce.marketplace.providers.review.stepsAria')} className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-3">
                {steps.map(s => {
                    const current = s.num === step;
                    return (
                        <li key={s.num}>
                            <button
                                type="button"
                                aria-current={current ? 'step' : undefined}
                                onClick={() => setStep(s.num)}
                                className={`flex w-full items-start gap-2 rounded-panel border p-2.5 text-left transition-colors cursor-pointer ${
                                    current ? 'border-primary bg-[var(--uav-color-primary-light)]' : 'border-border bg-card hover:bg-surface-container-low'
                                }`}
                            >
                                <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-control text-[11px] font-bold ${
                                    current ? 'bg-primary text-white' : s.done ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-500'
                                }`}>
                                    {s.done && !current ? <CheckCircle2 size={13} aria-hidden="true"/> : s.num}
                                </span>
                                <span className="min-w-0">
                                    <span className="block text-[10.5px] text-muted">{t('adminCommerce.marketplace.providers.review.stepLabel', {n: s.num})}</span>
                                    <strong className="block text-xs font-semibold text-on-surface">{s.title}</strong>
                                    <span className="block truncate text-[11px] text-muted tabular-nums">{s.meta}</span>
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ol>

            {step === 1 && <ProviderVerificationWorkflowCard activeStatus={provider.verificationStatus} compact/>}
            {step === 1 && (
            <section className="space-y-3">
                <h3 className="m-0 flex items-center gap-2 text-sm font-semibold text-on-surface">
                    <ShieldCheck size={16} className="text-primary" aria-hidden="true"/>
                    {t('adminCommerce.marketplace.providers.sectionProfile')}
                </h3>
                <Metadata
                    items={[
                        [
                            t('adminCommerce.marketplace.providers.account'),
                            provider.username || t('adminCommerce.marketplace.providers.platform1p'),
                        ],
                        [
                            t('adminCommerce.marketplace.providers.area'),
                            <span key="area" className="inline-flex items-center gap-1">
                                <MapPin size={13} aria-hidden="true" className="text-muted"/>
                                {provider.province} ({t('adminCommerce.marketplace.providers.radiusKm', {km: provider.serviceRadiusKm})})
                            </span>,
                        ],
                        [t('adminCommerce.marketplace.providers.taxId'), provider.taxOrIdNumber || '—'],
                        [t('adminCommerce.marketplace.providers.flightLicense'), provider.flightLicenseNumber || '—'],
                        [
                            t('adminCommerce.marketplace.providers.phone'),
                            provider.contactPhone ? (
                                <span key="phone" className="inline-flex items-center gap-1 tabular-nums">
                                    <Phone size={13} aria-hidden="true" className="text-muted"/>
                                    {provider.contactPhone}
                                </span>
                            ) : (
                                '—'
                            ),
                        ],
                        [
                            t('adminCommerce.marketplace.providers.bankPayout'),
                            provider.bankAccountNumber ? (
                                <span key="bank" className="inline-flex flex-wrap items-center gap-1.5 tabular-nums">
                                    <Landmark size={13} aria-hidden="true" className="text-muted"/>
                                    <span>
                                        {provider.bankName} · {provider.bankAccountNumber} ({sanitizeMarketplaceText(provider.bankAccountHolder)})
                                    </span>
                                </span>
                            ) : (
                                <span key="bank-missing" className="inline-flex items-center gap-1 font-semibold text-danger">
                                    <AlertCircle size={13} aria-hidden="true"/>
                                    {t('adminCommerce.marketplace.providers.review.bankMissingFull')}
                                </span>
                            ),
                        ],
                        [
                            t('adminCommerce.marketplace.providers.feeRate'),
                            <span key="fee" className="inline-flex items-center gap-1.5 tabular-nums">
                                <span>
                                    {provider.commissionRateOverride != null
                                        ? `${(Number(provider.commissionRateOverride) * 100).toFixed(1)}%`
                                        : t('adminCommerce.marketplace.providers.defaultFee', {pct: defaultFeePct})}
                                </span>
                            </span>,
                        ],
                        [
                            t('adminCommerce.marketplace.providerStatus.VERIFIED'),
                            provider.verifiedBy && provider.verifiedAt
                                ? t('adminCommerce.marketplace.providers.verifiedInfo', {
                                      by: provider.verifiedBy,
                                      at: formatDate(provider.verifiedAt),
                                  })
                                : t(`adminCommerce.marketplace.providerStatus.${provider.verificationStatus}`),
                        ],
                    ]}
                />
                {provider.bio && (
                    <p className="m-0 rounded-panel border border-border bg-slate-50/70 p-3 text-xs text-muted">
                        {sanitizeMarketplaceText(provider.bio)}
                    </p>
                )}
            </section>
            )}

            {step === 2 && (
                <ProviderDocumentReviewList
                    provider={provider}
                    canModerate={canModerate}
                    isModeratingDoc={isModeratingDoc}
                    error={error}
                    onOpenDoc={onOpenDoc}
                    onModerateDoc={onModerateDoc}
                    onAppendReason={handleAppendReason}
                />
            )}

            {step === 3 && (
                <ProviderVerifyStep
                    status={provider.verificationStatus}
                    readiness={readiness}
                    noteValue={noteValue}
                    feeValue={feeValue}
                    canModerate={canModerate}
                    isPending={isPending}
                    error={error}
                    onNoteChange={onNoteChange}
                    onFeeChange={onFeeChange}
                    onModerate={onModerate}
                />
            )}

            <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={step === 1}
                    leftIcon={<ArrowLeft size={14} aria-hidden="true"/>}
                    onClick={() => setStep(prev => (prev > 1 ? (prev - 1) as 1 | 2 : prev))}
                >
                    {t('adminCommerce.marketplace.providers.review.back')}
                </Button>
                {step < 3 && (
                    <Button
                        type="button"
                        size="sm"
                        rightIcon={<ArrowRight size={14} aria-hidden="true"/>}
                        onClick={() => setStep(prev => (prev < 3 ? (prev + 1) as 2 | 3 : prev))}
                    >
                        {t('adminCommerce.marketplace.providers.review.next')}
                    </Button>
                )}
            </div>
        </Drawer>
    );
}
