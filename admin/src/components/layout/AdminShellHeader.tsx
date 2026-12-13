'use client';

import type {RefObject} from 'react';
import {Menu} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';
import {AccountMenu} from '@/components/layout/AccountMenu';
import {AdminAlertsPopover} from '@/components/layout/AdminAlertsPopover';
import {NotificationBell} from '@/components/notification/inbox/NotificationBell';
import {HeaderSearch} from '@/components/layout/HeaderSearch';
import type {ADMIN_SIDEBAR_ROUTES} from '@/config/sidebar-routes';

type AdminNavItem = (typeof ADMIN_SIDEBAR_ROUTES)[number];

interface AdminShellHeaderProps {
    menuButton: RefObject<HTMLButtonElement | null>;
    open: boolean;
    onOpenMenu: () => void;
    activeNav?: AdminNavItem;
    pageTitle?: string;
    searchItems: { href: string; label: string; group: string }[];
    getNavLabel: (item: AdminNavItem) => string;
    getSubGroupLabel: (subKey: NonNullable<AdminNavItem['subGroup']>) => string;
}

export function AdminShellHeader({
    menuButton,
    open,
    onOpenMenu,
    activeNav,
    pageTitle,
    searchItems,
    getNavLabel,
    getSubGroupLabel,
}: AdminShellHeaderProps) {
    const {t} = useI18n();

    return (
        <header className="relative z-20 flex min-h-[3.25rem] items-center justify-between gap-3 bg-[var(--uav-sidebar-bg)] px-3 text-white sm:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <button
                    ref={menuButton}
                    aria-controls="portal-navigation"
                    className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-control text-white/85 hover:bg-white/10"
                    aria-label={t('shell.openNavigation')}
                    aria-expanded={open}
                    onClick={onOpenMenu}
                >
                    <Menu size={18}/>
                </button>
                <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[13px] text-white/75">
                    <span className="hidden 2xl:inline">UAV PAS</span>
                    <span className="hidden 2xl:inline">/</span>
                    <span className="hidden xl:inline">{activeNav ? t(`adminNavGroups.${activeNav.group}`) : t('shell.adminSection')}</span>
                    {activeNav?.subGroup && (
                        <>
                            <span className="hidden 2xl:inline">/</span>
                            <span className="hidden 2xl:inline">{getSubGroupLabel(activeNav.subGroup)}</span>
                        </>
                    )}
                    {(activeNav || pageTitle) && (
                        <>
                            <span className="hidden xl:inline">/</span>
                            <strong className="truncate font-semibold text-white">{activeNav ? getNavLabel(activeNav) : pageTitle}</strong>
                        </>
                    )}
                </div>
            </div>
            <div className="hidden min-w-0 flex-1 justify-center md:flex">
                <HeaderSearch items={searchItems} tone="dark"/>
            </div>
            <div className="flex shrink-0 flex-1 items-center justify-end gap-2">
                <AdminAlertsPopover tone="dark"/>
                <NotificationBell viewAllHref="/admin/notifications" tone="dark"/>
                <AccountMenu portal="admin" tone="dark"/>
            </div>
        </header>
    );
}
