'use client';

import {BadgeCheck, CheckCircle2, Clock, ShieldAlert} from 'lucide-react';
import {verificationStatusLabel} from '@/forms/marketplace-forms';
import {kycReadiness} from '@/forms/provider-kyc';
import type {ProviderProfile, ProviderType, ProviderVerificationStatus} from '@/types/marketplace.types';

/** Provider verification status banner: status, reviewer note, and required-document count. */
export function ProviderKycReadinessCard({
    profile,
    providerType,
    platformFeeRate,
}: {
    profile: ProviderProfile | null;
    providerType: ProviderType;
    platformFeeRate: number;
}) {
    const status: ProviderVerificationStatus = profile?.verificationStatus ?? 'DRAFT';
    const readiness = kycReadiness(providerType, profile?.documents ?? []);
    const Icon =
        status === 'VERIFIED' ? BadgeCheck : status === 'PENDING_REVIEW' ? Clock : status === 'REJECTED' || status === 'SUSPENDED' ? ShieldAlert : CheckCircle2;

    return (
        <div
            className={`flex flex-col gap-2 rounded-panel border p-4 sm:p-5 ${
                status === 'REJECTED' || status === 'SUSPENDED' ? 'border-rose-200 bg-rose-50/60' : 'border-border bg-card'
            }`}
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                    <Icon size={18} aria-hidden="true" className={status === 'REJECTED' || status === 'SUSPENDED' ? 'text-danger' : 'text-primary'}/>
                    <strong className="text-sm font-bold text-slate-900">{verificationStatusLabel(status)}</strong>
                    <span className="text-xs text-slate-500 tabular-nums">· Phí sàn {(platformFeeRate * 100).toFixed(0)}%</span>
                </div>
                <span
                    className={`rounded-badge px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                        readiness.missing.length === 0 ? 'bg-slate-900 text-white' : 'bg-uav-red-light text-primary'
                    }`}
                >
                    Giấy tờ bắt buộc: {readiness.done}/{readiness.total}
                </span>
            </div>
            {profile?.reviewNote && (
                <p className="m-0 text-xs font-semibold text-danger">Ghi chú thẩm định: {profile.reviewNote}</p>
            )}
            {profile && (
                <div className="flex items-center gap-3 border-t border-border pt-2 text-xs text-slate-500 tabular-nums">
                    <span>Đánh giá <strong className="text-slate-900">{Number(profile.ratingAvg || 0).toFixed(1)}/5</strong></span>
                    <span>Hoàn thành <strong className="text-slate-900">{profile.completedMissionsCount}</strong></span>
                </div>
            )}
        </div>
    );
}
