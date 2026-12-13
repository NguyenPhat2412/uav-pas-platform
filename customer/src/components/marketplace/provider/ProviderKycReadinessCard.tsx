'use client';

import {BadgeCheck, CheckCircle2, Clock, ShieldAlert} from 'lucide-react';
import {verificationStatusLabel} from '@/forms/marketplace-forms';
import {kycReadiness} from '@/forms/provider-kyc';
import type {ProviderProfile, ProviderType, ProviderVerificationStatus} from '@/types/marketplace.types';

const STATUS_HINT: Record<ProviderVerificationStatus, string> = {
    DRAFT: 'Hoàn tất 3 bước bên dưới rồi gửi duyệt để bắt đầu nhận đơn.',
    PENDING_REVIEW: 'Ban quản trị đang đối chiếu giấy tờ. Bạn sẽ nhận thông báo khi có kết quả.',
    VERIFIED: 'Đội bay đã được xác minh và có thể nhận đơn từ nền tảng.',
    REJECTED: 'Hồ sơ cần bổ sung. Xem lý do bên dưới, nộp lại giấy tờ bị từ chối rồi gửi duyệt lại.',
    SUSPENDED: 'Tài khoản đối tác đang tạm ngưng. Vui lòng xem ghi chú và liên hệ Ban quản trị.',
};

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
            className={`space-y-2 rounded-panel border p-4 sm:p-5 ${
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
            <p className="m-0 text-xs text-slate-600">{STATUS_HINT[status]}</p>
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
