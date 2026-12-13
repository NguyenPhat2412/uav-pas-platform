'use client';

import {AlertCircle, CheckCircle2, Landmark, ListChecks} from 'lucide-react';
import {OptionalMark} from '@/components/ui';
import {ProviderModerationActions} from '@/components/marketplace/ProviderModerationRow';
import {PROVIDER_MODERATION_ACTIONS} from '@/forms/admin-marketplace-form';
import type {ProviderVerificationReadiness} from '@/forms/provider-verification-checklist';
import {useI18n} from '@/providers/I18nContext';
import type {ProviderVerificationStatus} from '@/types/marketplace.types';

/** Bước 3 of the KYC drawer: readiness summary table, blockers, and single-card decision panel. */
export function ProviderVerifyStep({
    status,
    readiness,
    noteValue,
    feeValue,
    canModerate,
    isPending,
    error,
    onNoteChange,
    onFeeChange,
    onModerate,
}: {
    status: ProviderVerificationStatus;
    readiness: ProviderVerificationReadiness;
    noteValue: string;
    feeValue: string;
    canModerate: boolean;
    isPending: boolean;
    error?: string;
    onNoteChange: (val: string) => void;
    onFeeChange: (val: string) => void;
    onModerate: (status: ProviderVerificationStatus) => void;
}) {
    const {t} = useI18n();
    const docTypeLabel = (code: string) => {
        const key = `adminCommerce.marketplace.docType.${code}`;
        const val = t(key);
        return val === key ? code : val;
    };
    const actions = PROVIDER_MODERATION_ACTIONS[status] ?? [];
    const docsOk = readiness.notApproved.length === 0;

    const summaryRows = [
        {
            key: 'docs',
            ok: docsOk,
            icon: <ListChecks size={14} className="shrink-0 text-muted" aria-hidden="true"/>,
            label: t('adminCommerce.marketplace.providers.review.summaryDocs'),
            value: `${readiness.requiredApproved}/${readiness.requiredTotal}`,
        },
        {
            key: 'bank',
            ok: readiness.bankInfoOk,
            icon: <Landmark size={14} className="shrink-0 text-muted" aria-hidden="true"/>,
            label: t('adminCommerce.marketplace.providers.review.summaryBank'),
            value: t(readiness.bankInfoOk ? 'adminCommerce.marketplace.providers.review.ok' : 'adminCommerce.marketplace.providers.review.missing'),
        },
    ];

    return (
        <div className="space-y-[1.25rem]">
            <section className="space-y-[0.625rem]">
                <h3 className="m-0 text-[0.875rem] font-semibold text-foreground">
                    {t('adminCommerce.marketplace.providers.review.summaryTitle')}
                </h3>
                <div className="overflow-hidden rounded-panel border border-border bg-card">
                    <table className="w-full border-collapse text-left text-[0.8125rem]">
                        <tbody className="divide-y divide-border/70">
                            {summaryRows.map(row => (
                                <tr key={row.key}>
                                    <td className="px-[0.875rem] py-[0.625rem] font-medium text-foreground">
                                        <span className="inline-flex items-center gap-[0.5rem]">
                                            {row.icon}
                                            <span>{row.label}</span>
                                        </span>
                                    </td>
                                    <td className="px-[0.875rem] py-[0.625rem] text-right whitespace-nowrap">
                                        <span
                                            className={`inline-flex items-center gap-[0.375rem] rounded-badge border px-[0.5rem] py-[0.125rem] text-[0.75rem] font-semibold tabular-nums ${
                                                row.ok
                                                    ? 'border-slate-900 bg-slate-900 text-white'
                                                    : 'border-[#ab2523]/30 bg-[#fdf2f2] text-[#ab2523]'
                                            }`}
                                        >
                                            {row.ok ? (
                                                <CheckCircle2 size={12} aria-hidden="true"/>
                                            ) : (
                                                <AlertCircle size={12} aria-hidden="true"/>
                                            )}
                                            {row.value}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {status !== 'VERIFIED' && (readiness.canVerify ? (
                    <p className="m-0 text-[0.75rem] text-muted">{t('adminCommerce.marketplace.providers.review.readyHint')}</p>
                ) : (
                    <div className="space-y-[0.375rem] rounded-panel border border-[#ab2523]/25 bg-[#fdf2f2] p-[0.875rem] text-[0.75rem] text-[#8c1715]">
                        <p className="m-0 font-semibold">{t('adminCommerce.marketplace.providers.review.blockedTitle')}</p>
                        <ul className="m-0 list-disc space-y-[0.25rem] pl-[1.125rem]">
                            {!docsOk && (
                                <li>
                                    {t('adminCommerce.marketplace.providers.review.blockerDocs', {
                                        docs: readiness.notApproved.map(item => docTypeLabel(item.requirement.code)).join(', '),
                                    })}
                                </li>
                            )}
                            {!readiness.bankInfoOk && <li>{t('adminCommerce.marketplace.providers.review.blockerBank')}</li>}
                            {!readiness.statusEligible && (
                                <li>
                                    {t('adminCommerce.marketplace.providers.review.blockerStatus', {
                                        status: t(`adminCommerce.marketplace.providerStatus.${status}`),
                                    })}
                                </li>
                            )}
                        </ul>
                    </div>
                ))}
            </section>

            {canModerate && actions.length === 0 && (
                <div className="space-y-[0.25rem]">
                    <p className="m-0 text-[0.75rem] text-muted">{t('adminCommerce.marketplace.providers.awaitingResubmit')}</p>
                    {error && <p role="alert" className="m-0 text-[0.75rem] font-semibold text-[#ab2523]">{error}</p>}
                </div>
            )}

            {canModerate && actions.length > 0 && (
                <section className="space-y-[1rem] rounded-panel border border-border bg-card p-[1.125rem]">
                    <div className="space-y-[0.25rem]">
                        <h3 className="m-0 text-[0.875rem] font-semibold text-foreground">
                            {t('adminCommerce.marketplace.providers.sectionModerate')}
                        </h3>
                        <p className="m-0 text-[0.75rem] leading-relaxed text-muted">
                            {t('adminCommerce.marketplace.providers.moderationHint')}
                        </p>
                    </div>
                    <div className="grid grid-cols-1 gap-[0.875rem] sm:grid-cols-3">
                        <label className="space-y-[0.375rem] text-[0.75rem] font-semibold text-foreground sm:col-span-2">
                            <span className="block">
                                {t('adminCommerce.marketplace.providers.noteLabel')}
                                <OptionalMark/>
                            </span>
                            <textarea
                                rows={3}
                                value={noteValue}
                                onChange={e => onNoteChange(e.target.value)}
                                placeholder={t('adminCommerce.marketplace.providers.notePlaceholder')}
                                className="w-full rounded-control border border-border-input bg-card px-[0.75rem] py-[0.5rem] text-[0.8125rem] font-normal text-foreground outline-none transition-colors focus:border-[#ab2523] focus:ring-2 focus:ring-[#ab2523]/15"
                            />
                        </label>
                        <label className="space-y-[0.375rem] text-[0.75rem] font-semibold text-foreground">
                            <span className="flex flex-wrap items-center gap-[0.25rem] leading-snug">
                                {t('adminCommerce.marketplace.providers.feeInputLabel')}
                                <OptionalMark/>
                            </span>
                            <input
                                type="number"
                                min={0}
                                max={50}
                                step={0.5}
                                value={feeValue}
                                onChange={e => onFeeChange(e.target.value)}
                                placeholder={t('adminCommerce.marketplace.providers.feePlaceholder')}
                                className="h-[2.25rem] w-full rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] font-normal text-foreground tabular-nums outline-none transition-colors focus:border-[#ab2523] focus:ring-2 focus:ring-[#ab2523]/15"
                            />
                        </label>
                    </div>
                    <div className="border-t border-border/80 pt-[0.875rem]">
                        <ProviderModerationActions
                            status={status}
                            rejectLabelKey={'adminCommerce.marketplace.providers.requestRevisionBtn'}
                            isPending={isPending}
                            verifyDisabled={!readiness.canVerify}
                            error={error}
                            onModerate={onModerate}
                        />
                    </div>
                </section>
            )}
        </div>
    );
}
