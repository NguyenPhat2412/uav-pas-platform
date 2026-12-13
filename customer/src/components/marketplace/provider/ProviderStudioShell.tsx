'use client';

import type {ReactNode} from 'react';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {
    Building2,
    ExternalLink,
    FileSpreadsheet,
    Package,
    Plane,
    ShieldCheck,
    Wallet,
} from 'lucide-react';
import {PageGuard} from '@/components/customer/CustomerLayout';
import {useMyProviderProfile} from '@/hooks/useMarketplace';
import {verificationStatusLabel} from '@/forms/marketplace-forms';

const STUDIO_TABS = [
    {href: '/customer/provider/onboarding', label: 'Hồ sơ Đối tác', icon: Building2},
    {href: '/customer/provider/listings', label: 'Dịch vụ niêm yết', icon: Package},
    {href: '/customer/provider/fleet', label: 'Đội bay & Thiết bị', icon: Plane},
    {href: '/customer/provider/orders', label: 'Đơn điều phối', icon: FileSpreadsheet},
    {href: '/customer/provider/wallet', label: 'Ví doanh thu', icon: Wallet},
] as const;

export function ProviderStudioShell({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    const pathname = usePathname();
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;

    return (
        <PageGuard permission={null}>
            <div className="flex flex-1 flex-col bg-background">
                <header className="border-b border-border bg-card px-4 pt-4 sm:px-6">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-3">
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-badge bg-uav-red-light px-2.5 py-0.5 text-[11px] font-bold text-primary">
                                    <ShieldCheck size={13} aria-hidden="true"/>
                                    Kênh Đối tác UAV
                                </span>
                                {profile && (
                                    <span
                                        className={`rounded-badge px-2.5 py-0.5 text-[11px] font-bold ${
                                            profile.verificationStatus === 'VERIFIED'
                                                ? 'bg-slate-900 text-white'
                                                : profile.verificationStatus === 'PENDING_REVIEW'
                                                  ? 'bg-uav-red-light text-primary'
                                                  : profile.verificationStatus === 'REJECTED'
                                                    ? 'bg-rose-100 text-danger'
                                                    : 'bg-slate-100 text-slate-700'
                                        }`}
                                    >
                                        {verificationStatusLabel(profile.verificationStatus)}
                                    </span>
                                )}
                            </div>
                            <h1 className="m-0 mt-1.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">{title}</h1>
                        </div>

                        {profile?.slug && profile.verificationStatus === 'VERIFIED' && (
                            <Link
                                href="/services"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex h-9 items-center gap-1.5 rounded-control border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:border-primary hover:text-primary"
                            >
                                Xem gian hàng công khai
                                <ExternalLink size={13} aria-hidden="true"/>
                            </Link>
                        )}
                    </div>

                    <nav className="flex gap-1 overflow-x-auto" aria-label="Điều hướng Kênh Đối tác">
                        {STUDIO_TABS.map(tab => {
                            const Icon = tab.icon;
                            const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
                            return (
                                <Link
                                    key={tab.href}
                                    href={tab.href}
                                    aria-current={active ? 'page' : undefined}
                                    className={`-mb-px inline-flex min-h-10 shrink-0 items-center gap-1.5 border-b-2 px-3 text-xs font-bold transition-colors ${
                                        active
                                            ? 'border-primary text-primary'
                                            : 'border-transparent text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    <Icon size={14} aria-hidden="true"/>
                                    {tab.label}
                                </Link>
                            );
                        })}
                    </nav>
                </header>

                <div className="flex-1 p-4 sm:p-6">{children}</div>
            </div>
        </PageGuard>
    );
}
