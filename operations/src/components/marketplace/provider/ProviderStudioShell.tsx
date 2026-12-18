'use client';

import type {ReactNode} from 'react';
import {ShieldCheck} from 'lucide-react';
import {OperationsPage} from '@/components/layout/OperationsPage';
import {useMyProviderProfile} from '@/hooks/useMarketplace';
import {useI18n} from '@/providers/I18nContext';

export function ProviderStudioShell({
    activeResource = 'providerOnboarding',
    children,
}: {
    title?: string;
    activeResource?: string;
    children: ReactNode;
}) {
    const {t} = useI18n();
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;
    const verificationStatus = profile?.verificationStatus ?? 'DRAFT';

    const showCompactStrip = Boolean(profile) && activeResource !== 'providerOnboarding';

    return (
        <OperationsPage permission={null} activeResource={activeResource}>
            <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden bg-transparent">
                {showCompactStrip && profile && (
                    <div className="flex flex-wrap items-center gap-[0.5rem] pb-[0.75rem] text-[0.75rem]">
                        <span className="inline-flex items-center gap-[0.375rem] font-semibold text-foreground">
                            <ShieldCheck size={14} className="shrink-0 text-primary" aria-hidden="true"/>
                            <span className="truncate">{profile.displayName}</span>
                        </span>
                        <span
                            className={`inline-flex items-center rounded-badge px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold whitespace-nowrap ${
                                verificationStatus === 'VERIFIED'
                                    ? 'bg-slate-900 text-white'
                                    : verificationStatus === 'PENDING_REVIEW'
                                      ? 'bg-amber-50 text-warning border border-amber-200'
                                      : verificationStatus === 'REJECTED'
                                        ? 'bg-danger/10 text-danger border border-danger/20'
                                        : 'bg-slate-100 text-muted border border-border'
                            }`}
                        >
                            {t(`opsMarketplace.studio.verification.${verificationStatus}`)}
                        </span>
                    </div>
                )}

                <div className="flex-1">{children}</div>
            </div>
        </OperationsPage>
    );
}
