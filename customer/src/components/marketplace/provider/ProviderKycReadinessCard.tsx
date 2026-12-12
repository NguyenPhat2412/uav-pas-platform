'use client';

import {
    BadgeCheck,
    Building2,
    CheckCircle2,
    Clock,
    FileCheck2,
    Rocket,
    ShieldAlert,
} from 'lucide-react';
import {verificationStatusLabel} from '@/forms/marketplace-forms';
import type {
    ProviderDocument,
    ProviderDocumentType,
    ProviderProfile,
    ProviderType,
    ProviderVerificationStatus,
} from '@/types/marketplace.types';

export type CustomerDocRequirementLevel = 'REQUIRED' | 'CONDITIONAL' | 'NOT_APPLICABLE';

export interface CustomerDocRule {
    code: ProviderDocumentType;
    individual: CustomerDocRequirementLevel;
    company: CustomerDocRequirementLevel;
}

export const CUSTOMER_PROVIDER_DOC_RULES: readonly CustomerDocRule[] = [
    {code: 'IDENTITY_CARD', individual: 'REQUIRED', company: 'REQUIRED'},
    {code: 'BUSINESS_LICENSE', individual: 'NOT_APPLICABLE', company: 'REQUIRED'},
    {code: 'PILOT_CERTIFICATE', individual: 'REQUIRED', company: 'REQUIRED'},
    {code: 'UAV_REGISTRATION', individual: 'REQUIRED', company: 'REQUIRED'},
    {code: 'INSURANCE_POLICY', individual: 'REQUIRED', company: 'REQUIRED'},
    {code: 'FLIGHT_OPERATION_PERMIT', individual: 'CONDITIONAL', company: 'CONDITIONAL'},
    {code: 'PLATFORM_FEE_AGREEMENT', individual: 'REQUIRED', company: 'REQUIRED'},
    {code: 'TAX_SETTLEMENT_DOSSIER', individual: 'CONDITIONAL', company: 'REQUIRED'},
] as const;

export function computeCustomerRequiredDocStats(providerType: ProviderType, documents: ProviderDocument[]) {
    const uploadedTypes = new Set(documents.map(d => d.documentType));
    const requiredRules = CUSTOMER_PROVIDER_DOC_RULES.filter(
        r => (providerType === 'COMPANY' ? r.company : r.individual) === 'REQUIRED',
    );
    const uploaded = requiredRules.filter(r => uploadedTypes.has(r.code)).length;
    return {uploaded, total: requiredRules.length};
}

function resolveStageStates(
    status: ProviderVerificationStatus,
    profileReady: boolean,
    requiredDocsDone: boolean,
): Array<'completed' | 'current' | 'blocked' | 'upcoming'> {
    if (status === 'VERIFIED') return ['completed', 'completed', 'completed', 'completed', 'current'];
    if (status === 'SUSPENDED') return ['completed', 'completed', 'completed', 'blocked', 'upcoming'];
    if (status === 'REJECTED') return ['completed', 'blocked', 'upcoming', 'upcoming', 'upcoming'];
    if (status === 'PENDING_REVIEW') return ['completed', 'completed', 'current', 'upcoming', 'upcoming'];
    if (!profileReady) return ['current', 'upcoming', 'upcoming', 'upcoming', 'upcoming'];
    if (!requiredDocsDone) return ['completed', 'current', 'upcoming', 'upcoming', 'upcoming'];
    return ['completed', 'completed', 'current', 'upcoming', 'upcoming'];
}

export function ProviderKycReadinessCard({
    profile,
    providerType,
    platformFeeRate,
    step1Done,
    step2Done,
    step3Done,
}: {
    profile: ProviderProfile | null;
    providerType: ProviderType;
    platformFeeRate: number;
    step1Done: boolean;
    step2Done: boolean;
    step3Done: boolean;
}) {
    const completedSections = [step1Done, step2Done, step3Done].filter(Boolean).length;
    const status: ProviderVerificationStatus = profile?.verificationStatus ?? 'DRAFT';
    const docs = profile?.documents ?? [];
    const reqStats = computeCustomerRequiredDocStats(providerType, docs);
    const states = resolveStageStates(
        status,
        step1Done && step2Done,
        reqStats.uploaded >= reqStats.total && reqStats.total > 0,
    );

    const lifecycleSteps = [
        {num: 1, icon: Building2, title: '1. Hồ sơ đơn vị'},
        {num: 2, icon: FileCheck2, title: '2. Nộp giấy tờ'},
        {num: 3, icon: Clock, title: '3. Thẩm định'},
        {num: 4, icon: BadgeCheck, title: '4. Mở ví'},
        {num: 5, icon: Rocket, title: '5. Nhận đơn'},
    ];

    return (
        <div className="space-y-3 rounded-panel border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary">
                        Tiến trình xác minh
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                        · Phí sàn {(platformFeeRate * 100).toFixed(0)}%
                    </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <span
                        className={`rounded-badge px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                            reqStats.uploaded >= reqStats.total
                                ? 'bg-slate-900 text-white'
                                : 'bg-uav-red-light text-primary'
                        }`}
                    >
                        Giấy tờ: {reqStats.uploaded}/{reqStats.total}
                    </span>
                    <span className="rounded-badge border border-border bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-700 tabular-nums">
                        {Math.round((completedSections / 3) * 100)}%
                    </span>
                </div>
            </div>

            <ol className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-5">
                {lifecycleSteps.map((step, idx) => {
                    const state = states[idx];
                    const Icon = step.icon;
                    const boxClass =
                        state === 'current'
                            ? 'border-primary bg-uav-red-light/50'
                            : state === 'blocked'
                              ? 'border-rose-300 bg-rose-50/70'
                              : state === 'completed'
                                ? 'border-slate-300 bg-slate-50'
                                : 'border-border bg-card';
                    const badgeClass =
                        state === 'current'
                            ? 'bg-primary text-white'
                            : state === 'blocked'
                              ? 'bg-danger text-white'
                              : state === 'completed'
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-500';
                    return (
                        <li key={step.num} className={`flex items-center gap-2 rounded-control border px-2.5 py-2 ${boxClass}`}>
                            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${badgeClass}`}>
                                {state === 'completed' ? (
                                    <CheckCircle2 size={13} aria-hidden="true"/>
                                ) : state === 'blocked' ? (
                                    <ShieldAlert size={13} aria-hidden="true"/>
                                ) : (
                                    <Icon size={13} aria-hidden="true"/>
                                )}
                            </span>
                            <strong className="truncate text-xs font-semibold text-slate-900">{step.title}</strong>
                        </li>
                    );
                })}
            </ol>

            {profile && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">{verificationStatusLabel(profile.verificationStatus)}</span>
                        {profile.reviewNote && (
                            <span className="font-medium text-danger">· {profile.reviewNote}</span>
                        )}
                    </div>
                    <div className="flex items-center gap-3 text-slate-500 tabular-nums">
                        <span>Đánh giá <strong className="text-slate-900">{Number(profile.ratingAvg || 0).toFixed(1)}/5</strong></span>
                        <span>Hoàn thành <strong className="text-slate-900">{profile.completedMissionsCount}</strong></span>
                    </div>
                </div>
            )}
        </div>
    );
}
