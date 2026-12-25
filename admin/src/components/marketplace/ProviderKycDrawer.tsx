'use client';

import {useState} from 'react';
import {AlertCircle, ArrowLeft, ArrowRight, Check, Landmark, MapPin, Phone, ShieldCheck} from 'lucide-react';
import {Drawer} from '@/components/data/Drawer';
import {Button} from '@/components/ui';
import {ProviderDocumentReviewList} from '@/components/marketplace/ProviderDocumentReviewList';
import {ProviderVerifyStep} from '@/components/marketplace/ProviderVerifyStep';
import {sanitizeMarketplaceText} from '@/forms/admin-marketplace-form';
import {evaluateProviderVerificationReadiness} from '@/forms/provider-verification-checklist';
import {useI18n} from '@/providers/I18nContext';
import type {AdminProviderDocument, AdminProviderProfile, ProviderVerificationStatus} from '@/types/marketplace.types';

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
    onModerateDoc?: (doc: AdminProviderDocument, status: 'APPROVED' | 'REJECTED', reviewerNote?: string, expiresOn?: string) => void;
    onOpenDoc: (doc: AdminProviderDocument) => void;
    onClose: () => void;
}) {
    const {t, formatDate} = useI18n();
    const [step, setStep] = useState<1 | 2 | 3>(1);
    const readiness = evaluateProviderVerificationReadiness(provider);
    const steps = [
        {num: 1 as const, title: t('adminCommerce.marketplace.providers.review.step1'), done: readiness.bankInfoOk, meta: t(readiness.bankInfoOk ? 'adminCommerce.marketplace.providers.review.bankOk' : 'adminCommerce.marketplace.providers.review.bankMissingShort')},
        {num: 2 as const, title: t('adminCommerce.marketplace.providers.review.step2'), done: readiness.notApproved.length === 0, meta: t('adminCommerce.marketplace.providers.review.docsMeta', {approved: readiness.requiredApproved, total: readiness.requiredTotal})},
        {num: 3 as const, title: t('adminCommerce.marketplace.providers.review.step3'), done: provider.verificationStatus === 'VERIFIED', meta: t(`adminCommerce.marketplace.providerStatus.${provider.verificationStatus}`)},
    ];

    const handleAppendReason = (reason: string) => {
        const trimmed = noteValue.trim();
        if (trimmed.includes(reason)) return;
        onNoteChange(trimmed ? `${trimmed} ${reason}` : reason);
    };

    const profileRows: Array<{label: string; value: React.ReactNode}> = [
        {
            label: t('adminCommerce.marketplace.providers.account'),
            value: <span className="font-mono">{provider.username || t('adminCommerce.marketplace.providers.platform1p')}</span>,
        },
        {
            label: t('adminCommerce.marketplace.providers.area'),
            value: (
                <span className="inline-flex items-center gap-[0.375rem]">
                    <MapPin size={13} aria-hidden="true" className="shrink-0 text-muted"/>
                    <span>
                        {provider.province} ({t('adminCommerce.marketplace.providers.radiusKm', {km: provider.serviceRadiusKm})})
                    </span>
                </span>
            ),
        },
        {
            label: t('adminCommerce.marketplace.providers.taxId'),
            value: <span className="font-mono tabular-nums">{provider.taxOrIdNumber || '—'}</span>,
        },
        {
            label: t('adminCommerce.marketplace.providers.flightLicense'),
            value: <span className="font-mono tabular-nums">{provider.flightLicenseNumber || '—'}</span>,
        },
        {
            label: t('adminCommerce.marketplace.providers.phone'),
            value: provider.contactPhone ? (
                <span className="inline-flex items-center gap-[0.375rem] tabular-nums">
                    <Phone size={13} aria-hidden="true" className="shrink-0 text-muted"/>
                    <span>{provider.contactPhone}</span>
                </span>
            ) : (
                '—'
            ),
        },
        {
            label: t('adminCommerce.marketplace.providers.bankPayout'),
            value: provider.bankAccountNumber ? (
                <span className="inline-flex flex-wrap items-center gap-[0.375rem] tabular-nums">
                    <Landmark size={13} aria-hidden="true" className="shrink-0 text-muted"/>
                    <span>
                        {provider.bankName} · {provider.bankAccountNumber} ({sanitizeMarketplaceText(provider.bankAccountHolder)})
                    </span>
                </span>
            ) : (
                <span className="inline-flex items-center gap-[0.375rem] font-semibold text-[#ab2523]">
                    <AlertCircle size={13} aria-hidden="true"/>
                    {t('adminCommerce.marketplace.providers.review.bankMissingFull')}
                </span>
            ),
        },
        {
            label: t('adminCommerce.marketplace.providers.feeRate'),
            value: (
                <span className="tabular-nums">
                    {provider.commissionRateOverride != null
                        ? `${(Number(provider.commissionRateOverride) * 100).toFixed(1)}%`
                        : t('adminCommerce.marketplace.providers.defaultFee', {pct: defaultFeePct})}
                </span>
            ),
        },
        {
            label: t('adminCommerce.marketplace.providers.review.step3'),
            value:
                provider.verificationStatus === 'VERIFIED' && provider.verifiedBy && provider.verifiedAt
                    ? t('adminCommerce.marketplace.providers.verifiedInfo', {
                          by: provider.verifiedBy,
                          at: formatDate(provider.verifiedAt),
                      })
                    : (
                        <span className="space-y-1">
                            <span className="block">{t(`adminCommerce.marketplace.providerStatus.${provider.verificationStatus}`)}</span>
                            {provider.reviewNote ? (
                                <span className="block text-[0.75rem] font-normal text-[#ab2523]">
                                    {t('adminCommerce.marketplace.providers.reviewNoteCurrent', {note: provider.reviewNote})}
                                </span>
                            ) : null}
                        </span>
                    ),
        },
    ];

    return (
        <Drawer
            wide
            title={t('adminCommerce.marketplace.providers.drawerTitle', {name: sanitizeMarketplaceText(provider.displayName)})}
            onClose={onClose}
        >
            <div className="flex flex-col gap-[1.25rem]">
                <ol
                    aria-label={t('adminCommerce.marketplace.providers.review.stepsAria')}
                    className="m-0 flex flex-col list-none items-stretch gap-[0.5rem] p-0 sm:flex-row sm:items-center"
                >
                    {steps.flatMap((s, idx) => {
                        const current = s.num === step;
                        const pillCls = current
                            ? 'border-[#ab2523] bg-[#ab2523] text-white shadow-xs'
                            : s.done
                              ? 'border-[#ab2523]/25 bg-[#fdf2f2] text-[#8c1715] hover:bg-[#fce5e5]'
                              : 'border-border bg-card text-foreground hover:bg-slate-50';
                        const badgeCls = current
                            ? 'bg-white text-[#ab2523]'
                            : s.done
                              ? 'bg-[#ab2523] text-white'
                              : 'bg-slate-100 text-muted';
                        const items = [
                            <li key={s.num} className="flex min-w-0 flex-1">
                                <button
                                    type="button"
                                    aria-current={current ? 'step' : undefined}
                                    onClick={() => setStep(s.num)}
                                    className={`flex min-w-0 flex-1 cursor-pointer items-center gap-[0.625rem] rounded-panel border px-[0.75rem] py-[0.625rem] text-left transition-colors ${pillCls}`}
                                >
                                    <span className={`flex h-[1.375rem] w-[1.375rem] shrink-0 items-center justify-center rounded-full text-[0.6875rem] font-bold tabular-nums ${badgeCls}`}>
                                        {s.done && !current ? <Check size={12} strokeWidth={3} aria-hidden="true"/> : s.num}
                                    </span>
                                    <span className="min-w-0">
                                        <strong className={`block truncate text-[0.8125rem] font-semibold leading-tight ${current ? 'text-white' : s.done ? 'text-[#8c1715]' : 'text-foreground'}`}>
                                            {s.title}
                                        </strong>
                                        <span className={`mt-[0.125rem] block truncate text-[0.6875rem] leading-tight tabular-nums ${current ? 'text-white/85' : s.done ? 'text-[#ab2523]/80' : 'text-muted'}`}>
                                            {s.meta}
                                        </span>
                                    </span>
                                </button>
                            </li>,
                        ];
                        if (idx < steps.length - 1) {
                            items.push(
                                <li key={`sep-${s.num}`} aria-hidden="true" className="hidden shrink-0 items-center sm:flex">
                                    <ArrowRight size={14} className={s.done ? 'text-[#ab2523]/60' : 'text-slate-300'}/>
                                </li>,
                            );
                        }
                        return items;
                    })}
                </ol>

                {step === 1 && (
                    <section className="flex flex-col gap-[0.75rem]">
                        <h3 className="m-0 flex items-center gap-[0.5rem] text-[0.875rem] font-semibold text-foreground">
                            <ShieldCheck size={15} className="text-[#ab2523]" aria-hidden="true"/>
                            {t('adminCommerce.marketplace.providers.sectionProfile')}
                        </h3>
                        <div className="overflow-hidden rounded-panel border border-border bg-card">
                            <table className="w-full border-collapse text-left text-[0.8125rem]">
                                <tbody className="divide-y divide-border/70">
                                    {profileRows.map(row => (
                                        <tr key={row.label} className="transition-colors hover:bg-slate-50/60">
                                            <th className="w-[11rem] whitespace-nowrap bg-slate-50/70 px-[0.875rem] py-[0.625rem] align-top text-[0.75rem] font-medium text-muted sm:w-[13rem]">
                                                {row.label}
                                            </th>
                                            <td className="px-[0.875rem] py-[0.625rem] align-top font-semibold text-foreground break-words">
                                                {row.value}
                                            </td>
                                        </tr>
                                    ))}
                                    {provider.bio && (
                                        <tr className="transition-colors hover:bg-slate-50/60">
                                            <th className="w-[11rem] whitespace-nowrap bg-slate-50/70 px-[0.875rem] py-[0.625rem] align-top text-[0.75rem] font-medium text-muted sm:w-[13rem]">
                                                {t('adminCommerce.marketplace.providers.bio')}
                                            </th>
                                            <td className="px-[0.875rem] py-[0.625rem] align-top text-[0.8125rem] font-normal leading-relaxed text-muted">
                                                {sanitizeMarketplaceText(provider.bio)}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}

                {step === 2 && (
                    <ProviderDocumentReviewList
                        provider={provider}
                        canModerate={canModerate}
                        isModeratingDoc={isModeratingDoc}
                        isModeratingProvider={isPending}
                        noteValue={noteValue}
                        error={error}
                        onNoteChange={onNoteChange}
                        onOpenDoc={onOpenDoc}
                        onModerateDoc={onModerateDoc}
                        onModerateProvider={onModerate}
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

                <div className="flex items-center justify-between gap-[0.5rem] border-t border-border pt-[1rem]">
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
            </div>
        </Drawer>
    );
}
