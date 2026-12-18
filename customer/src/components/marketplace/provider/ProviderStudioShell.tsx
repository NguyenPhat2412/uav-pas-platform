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
            <div className="flex flex-1 flex-col bg-transparent">
                <header className="border-b border-border bg-transparent pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-[0.75rem] pb-[0.5rem]">
                        <div className="flex flex-wrap items-center gap-[0.5rem]">
                            <h1 className="m-0 text-[1rem] font-bold tracking-tight text-foreground">{title}</h1>
                            {profile && (
                                <span
                                    className={`inline-flex items-center gap-[0.25rem] rounded-badge px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold ${
                                        profile.verificationStatus === 'VERIFIED'
                                            ? 'bg-slate-900 text-white'
                                            : profile.verificationStatus === 'PENDING_REVIEW'
                                              ? 'bg-uav-red-light text-primary'
                                              : profile.verificationStatus === 'REJECTED'
                                                ? 'bg-rose-100 text-danger'
                                                : 'bg-slate-200/70 text-slate-700'
                                    }`}
                                >
                                    <ShieldCheck size={12} aria-hidden="true"/>
                                    {verificationStatusLabel(profile.verificationStatus)}
                                </span>
                            )}
                        </div>

                        {profile?.slug && profile.verificationStatus === 'VERIFIED' && (
                            <Link
                                href="/services"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex h-[2rem] items-center gap-[0.375rem] rounded-control border border-border-input bg-card px-[0.75rem] text-[0.75rem] font-semibold text-slate-700 hover:border-primary hover:text-primary"
                            >
                                Xem gian hàng công khai
                                <ExternalLink size={12} aria-hidden="true"/>
                            </Link>
                        )}
                    </div>

                    <nav className="flex gap-[0.25rem] overflow-x-auto" aria-label="Điều hướng Kênh Đối tác">
                        {STUDIO_TABS.map(tab => {
                            const Icon = tab.icon;
                            const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
                            return (
                                <Link
                                    key={tab.href}
                                    href={tab.href}
                                    aria-current={active ? 'page' : undefined}
                                    className={`-mb-px inline-flex min-h-[2.25rem] shrink-0 items-center gap-[0.375rem] border-b-2 px-[0.75rem] text-[0.75rem] font-semibold transition-colors ${
                                        active
                                            ? 'border-primary text-primary'
                                            : 'border-transparent text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    <Icon size={13} aria-hidden="true"/>
                                    {tab.label}
                                </Link>
                            );
                        })}
                    </nav>
                </header>

                <div className="flex-1 pt-[1rem]">{children}</div>
            </div>
        </PageGuard>
    );
}
