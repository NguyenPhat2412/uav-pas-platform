'use client';

import {AlertCircle, CheckCircle2, Landmark, ListChecks} from 'lucide-react';
import {OptionalMark} from '@/components/ui';
import {ProviderModerationActions} from '@/components/marketplace/ProviderModerationRow';
import {PROVIDER_MODERATION_ACTIONS} from '@/forms/admin-marketplace-form';
import type {ProviderVerificationReadiness} from '@/forms/provider-verification-checklist';
import {useI18n} from '@/providers/I18nContext';
import type {ProviderVerificationStatus} from '@/types/marketplace.types';


/** Bước 3 of the KYC drawer: readiness summary, what still blocks verification, and the provider-level decision. */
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

    const summaryRow = (ok: boolean, icon: React.ReactNode, label: string, value: string) => (
        <li className="flex items-center justify-between gap-2 rounded-control border border-border bg-card px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-on-surface">{icon}{label}</span>
            <span className={`inline-flex items-center gap-1 font-semibold tabular-nums ${ok ? 'text-slate-900' : 'text-danger'}`}>
                {ok ? <CheckCircle2 size={13} aria-hidden="true"/> : <AlertCircle size={13} aria-hidden="true"/>}
                {value}
            </span>
        </li>
    );

    return (
        <div className="space-y-4">
            <section className="space-y-2">
                <h3 className="m-0 text-sm font-semibold text-on-surface">{t('adminCommerce.marketplace.providers.review.summaryTitle')}</h3>
                <ul className="m-0 grid list-none gap-1.5 p-0">
                    {summaryRow(
                        docsOk,
                        <ListChecks size={13} className="text-muted" aria-hidden="true"/>,
                        t('adminCommerce.marketplace.providers.review.summaryDocs'),
                        `${readiness.requiredApproved}/${readiness.requiredTotal}`,
                    )}
                    {summaryRow(
                        readiness.bankInfoOk,
                        <Landmark size={13} className="text-muted" aria-hidden="true"/>,
                        t('adminCommerce.marketplace.providers.review.summaryBank'),
                        t(readiness.bankInfoOk ? 'adminCommerce.marketplace.providers.review.ok' : 'adminCommerce.marketplace.providers.review.missing'),
                    )}
                </ul>
                {status !== 'VERIFIED' && (readiness.canVerify ? (
                    <p className="m-0 text-xs text-muted">{t('adminCommerce.marketplace.providers.review.readyHint')}</p>
                ) : (
                    <div className="space-y-1 rounded-panel border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900">
                        <p className="m-0 font-semibold">{t('adminCommerce.marketplace.providers.review.blockedTitle')}</p>
                        <ul className="m-0 list-disc space-y-0.5 pl-4">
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
                <div className="space-y-1">
                    <p className="m-0 text-xs text-muted">{t('adminCommerce.marketplace.providers.awaitingResubmit')}</p>
                    {error && <p role="alert" className="m-0 text-xs font-semibold text-danger">{error}</p>}
                </div>
            )}
            {canModerate && actions.length > 0 && (
                <section className="uav-bezel">
                    <div className="uav-bezel-core space-y-3 p-4">
                        <div className="space-y-1">
                            <h3 className="m-0 text-sm font-semibold text-on-surface">{t('adminCommerce.marketplace.providers.sectionModerate')}</h3>
                            <p className="m-0 text-xs text-muted">{t('adminCommerce.marketplace.providers.moderationHint')}</p>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <label className="space-y-1 text-xs font-semibold text-on-surface sm:col-span-2">
                                <span className="block">
                                    {t('adminCommerce.marketplace.providers.noteLabel')}
                                    <OptionalMark/>
                                </span>
                                <textarea
                                    rows={3}
                                    value={noteValue}
                                    onChange={e => onNoteChange(e.target.value)}
                                    placeholder={t('adminCommerce.marketplace.providers.notePlaceholder')}
                                    className="w-full rounded-control border border-border-input bg-card px-3 py-2 text-xs font-normal"
                                />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-on-surface">
                                <span className="flex flex-wrap items-center gap-1 leading-snug">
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
                                    className="h-9 w-full rounded-control border border-border-input bg-card px-3 text-xs font-normal tabular-nums"
                                />
                            </label>
                        </div>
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
