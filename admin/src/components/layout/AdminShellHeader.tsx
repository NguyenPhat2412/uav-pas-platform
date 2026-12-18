'use client';

import type {RefObject} from 'react';
import {Menu} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';
import {AccountMenu} from '@/components/layout/AccountMenu';
import {AdminAlertsPopover} from '@/components/layout/AdminAlertsPopover';
import {NotificationBell} from '@/components/notification/inbox/NotificationBell';
import type {ADMIN_SIDEBAR_ROUTES} from '@/config/sidebar-routes';

type AdminNavItem = (typeof ADMIN_SIDEBAR_ROUTES)[number];

interface AdminShellHeaderProps {
    menuButton: RefObject<HTMLButtonElement | null>;
    open: boolean;
    onOpenMenu: () => void;
    activeNav?: AdminNavItem;
    activeTabLabel?: string;
    pageTitle?: string;
    searchItems?: { href: string; label: string; group: string }[];
    getNavLabel: (item: AdminNavItem) => string;
    getSubGroupLabel: (subKey: NonNullable<AdminNavItem['subGroup']>) => string;
}

export function AdminShellHeader({
    menuButton,
    open,
    onOpenMenu,
    activeNav,
    activeTabLabel,
    pageTitle,
    getNavLabel,
    getSubGroupLabel,
}: AdminShellHeaderProps) {
    const {t} = useI18n();

    return (
        <header className="relative z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-white/90 px-4 text-foreground backdrop-blur-md sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <button
                    ref={menuButton}
                    aria-controls="portal-navigation"
                    className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-control text-slate-600 hover:bg-slate-900/[0.05] hover:text-foreground"
                    aria-label={t('shell.openNavigation')}
                    aria-expanded={open}
                    onClick={onOpenMenu}
                >
                    <Menu size={18}/>
                </button>
                <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[0.8125rem] text-muted">
                    <span className="hidden 2xl:inline">UAV PAS</span>
                    <span className="hidden 2xl:inline text-slate-300">/</span>
                    <span className="hidden xl:inline">{activeNav ? t(`adminNavGroups.${activeNav.group}`) : t('shell.adminSection')}</span>
                    {activeNav?.subGroup && (
                        <>
                            <span className="hidden 2xl:inline text-slate-300">/</span>
                            <span className="hidden 2xl:inline">{getSubGroupLabel(activeNav.subGroup)}</span>
                        </>
                    )}
                    {(activeNav || pageTitle) && (
                        <>
                            <span className="hidden xl:inline text-slate-300">/</span>
                            <strong className="truncate font-semibold text-foreground">
                                {activeTabLabel || (activeNav ? getNavLabel(activeNav) : pageTitle)}
                            </strong>
                        </>
                    )}
                </div>
            </div>
            <div className="flex shrink-0 items-center justify-end gap-1.5">
                <AdminAlertsPopover tone="light"/>
                <NotificationBell viewAllHref="/admin/notifications" tone="light"/>
                <AccountMenu portal="admin" tone="light"/>
            </div>
        </header>
    );
}
