'use client';
import Image from 'next/image';
import {useSidebarController} from '@/hooks/useSidebarController';
import {WelcomeBack} from '@/components/shared/WelcomeBack';
import {UnifiedFloatingLauncher} from '@/components/shared/UnifiedFloatingLauncher';
import {AssistantWidget} from '@/components/assistant/widget/AssistantWidget';
import {OperationsSupportQuickDock} from '@/components/support/OperationsSupportQuickDock';
import React from 'react';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {
    Activity,
    ClipboardList,
    Crown,
    LayoutDashboard,
    Menu,
    Plane,
    PanelLeftClose,
    PanelLeftOpen,
    X
} from 'lucide-react';
import {useAuth} from '@/providers/AuthContext';
import {LanguageSwitcher} from '@/components/ui/LanguageSwitcher';
import {NotificationBell} from '@/components/notification/inbox/NotificationBell';
import {AccountMenu} from '@/components/layout/AccountMenu';
import {
    CollapsedNavFlyoutPortal,
    CollapsedNavGroupTrigger,
    useCollapsedNavFlyout,
} from '@/components/layout/CollapsedNavFlyout';
import {PortalSwitcher} from '@/components/layout/PortalSwitcher';
import {HeaderSearch} from '@/components/layout/HeaderSearch';
import {useI18n} from '@/providers/I18nContext';
import {
    OPERATIONS_SIDEBAR_GROUPS,
    OPERATIONS_SIDEBAR_ROUTES,
    resolveSidebarActiveItem,
} from '@/config/sidebar-routes';
import {cn} from '@/lib/utils';
import type {LucideIcon} from 'lucide-react';
import {FoldingNavGroup, foldedLinkClass, useFoldedNavGroups} from '@/components/layout/FoldingNavGroup';
import {useMyQuota} from '@/hooks/useUserQuota';
import {OPERATIONS_RECENT_PAGES_KEY, rememberRecentPage} from '@/lib/recent-pages';
import {hasPlanAccess, type RequiredPlanTier} from '@/utils/plan-entitlement';

// Cấu hình routes của Sidebar Điều hành (bao gồm /sar-cockpit [key: 'sar'], /notifications, v.v.)
// được tách riêng và quản lý tập trung tại `@/config/sidebar-routes.ts`.
const nav = OPERATIONS_SIDEBAR_ROUTES;
const navGroups = OPERATIONS_SIDEBAR_GROUPS;

const GROUP_ICONS: Partial<Record<(typeof OPERATIONS_SIDEBAR_GROUPS)[number], LucideIcon>> = {
    command: LayoutDashboard,
    missions: ClipboardList,
    assets: Plane,
    monitoring: Activity,
};

const ShellSlot = React.createContext<((activeResource?: string) => void) | null>(null);

/**
 * Keeps one operations shell mounted for the whole portal layout, so the sidebar, header and assistant
 * stay put between pages. Pages still render <AppShell>; inside the host it only reports the active item.
 */
export function OperationsShellHost({children}: { children: React.ReactNode }) {
    const [activeResource, setActiveResource] = React.useState<string>();
    return <ShellSlot.Provider value={setActiveResource}>
        <OperationsShell activeResource={activeResource}>{children}</OperationsShell>
    </ShellSlot.Provider>;
}

export function AppShell({children, activeResource}: { children: React.ReactNode; activeResource?: string }) {
    const report = React.useContext(ShellSlot);
    React.useLayoutEffect(() => {
        report?.(activeResource);
    }, [report, activeResource]);
    if (report) return <>{children}</>;
    return <OperationsShell activeResource={activeResource}>{children}</OperationsShell>;
}

function OperationsShell({children, activeResource}: { children: React.ReactNode; activeResource?: string }) {
    const pathname = usePathname();
    const {can, permissionsReady, user} = useAuth();
    const quotaQuery = useMyQuota();
    const {t} = useI18n();
    const {open, setOpen, railCollapsed, toggleCollapsed, shortcut, menuButton, rail, navList} =
        useSidebarController('uav_sidebar_collapsed');
    const flyout = useCollapsedNavFlyout(railCollapsed);

    const renderCrownBadge = (requiredPlan?: RequiredPlanTier) => {
        if (!requiredPlan || quotaQuery.isPending) return null;
        const unlocked = hasPlanAccess({
            currentPlanCode: quotaQuery.data?.planCode,
            requiredPlan,
            role: user?.role,
            allowSarAi: quotaQuery.data?.allowSarAi,
            requiresSarAi: requiredPlan === 'PRO',
        });
        if (unlocked) return null;
        return (
            <span
                title={t('planGate.crownLabel', {plan: requiredPlan})}
                className="inline-flex shrink-0 items-center gap-0.5 rounded-badge border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-800"
            >
                <Crown size={11} className="fill-amber-400 text-amber-600" aria-hidden="true"/>
                <span>{requiredPlan === 'ENTERPRISE' ? 'ENT' : 'PRO'}</span>
            </span>
        );
    };

    const visibleNav = nav.filter(item => !item.permission || (permissionsReady && can(item.permission)));
    const activeNav = resolveSidebarActiveItem(visibleNav, pathname, activeResource);
    const {openGroups, toggleGroup} = useFoldedNavGroups('uav_ops_nav_open_groups', activeNav?.group);
    // Feeds the overview's search "Recents"; only sidebar destinations are remembered.
    const activeHref = activeNav?.href;
    React.useEffect(() => {
        if (activeHref) rememberRecentPage(OPERATIONS_RECENT_PAGES_KEY, activeHref);
    }, [activeHref]);
    const getNavLabel = (item: typeof nav[0]) => {
        const key = `operationsNav.${item.key}`;
        const translated = t(key);
        return translated !== key ? translated : (item.defaultLabel || item.key);
    };

    // Selects the Operations shape scale in globals.css; on <html> so portalled dialogs pick it up too.
    React.useEffect(() => {
        const root = document.documentElement;
        root.dataset.portal = 'operations';
        return () => {
            delete root.dataset.portal;
        };
    }, []);

    const brandLabel = `UAV PAS · ${t('shell.operationsTitle')}`;
    const toggleLabel = `${railCollapsed ? t('shell.expandSidebar') : t('shell.collapseSidebar')} (${shortcut})`;

    return (
        <div className="flex min-h-dvh bg-background text-foreground">
            <a
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-primary-foreground"
                href="#workspace"
            >
                {t('shell.skipToContent')}
            </a>
            <aside
                ref={rail}
                id="portal-navigation"
                className={cn(
                    'fixed inset-y-0 left-0 z-[60] flex shrink-0 flex-col border-r border-border bg-card py-2.5 transition-[width,transform] duration-200 lg:sticky lg:top-0 lg:z-40 lg:h-dvh',
                    railCollapsed ? 'w-[64px] px-1.5' : 'w-[min(280px,85vw)] px-2.5 lg:w-[220px]',
                    open ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0',
                )}
            >
                <div className={cn('mb-2 flex items-center border-b border-slate-100 pb-2', railCollapsed ? 'flex-col justify-center gap-1.5' : 'justify-between gap-1.5')}>
                    <Link
                        href="/operations/overview"
                        className={cn('flex items-center gap-2 p-0 min-w-0', railCollapsed && 'justify-center')}
                        onClick={() => setOpen(false)}
                        title={railCollapsed ? undefined : brandLabel}
                        {...flyout.tooltipTriggerProps('ops-brand', brandLabel)}
                    >
                        <span className="flex items-center justify-center bg-white p-0.5 rounded-control border border-rose-100 shadow-xs overflow-hidden shrink-0">
                            <Image src="/uav-pas-logo.svg" alt={t('shell.brandName')} width={26} height={26} className="w-[26px] h-[26px] object-contain"/>
                        </span>
                        {!railCollapsed && (
                            <span className="flex flex-col leading-tight truncate">
                                <strong className="text-[13.5px] font-bold text-slate-800 truncate">UAV PAS</strong>
                                <small className="text-[10.5px] text-slate-500 font-medium truncate">{t('shell.operationsTitle')}</small>
                            </span>
                        )}
                    </Link>
                    <button
                        type="button"
                        className="hidden lg:inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-control border border-[#ab2523]/20 bg-[#ab2523]/5 text-[#ab2523] hover:border-[#ab2523]/40 hover:bg-[#ab2523]/12 transition-colors cursor-pointer"
                        onClick={toggleCollapsed}
                        aria-label={railCollapsed ? t('shell.expandSidebar') : t('shell.collapseSidebar')}
                        aria-keyshortcuts="Control+B Meta+B"
                        title={railCollapsed ? undefined : toggleLabel}
                        {...flyout.tooltipTriggerProps('ops-toggle', toggleLabel)}
                    >
                        {railCollapsed ? <PanelLeftOpen size={14}/> : <PanelLeftClose size={14}/>}
                    </button>
                    <button
                        type="button"
                        className="rail-close lg:hidden inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-border text-slate-600 hover:bg-slate-100"
                        aria-label={t('shell.closeNavigation')}
                        onClick={() => setOpen(false)}
                    >
                        <X size={16}/>
                    </button>
                </div>
                <div className="mb-2 space-y-2 border-b border-slate-100 pb-2.5 md:hidden">
                    <PortalSwitcher currentPortal="operations" variant="drawer"/>
                    <HeaderSearch variant="drawer" items={visibleNav.map(item => ({href: item.href, label: getNavLabel(item), group: t(`operationsNavGroups.${item.group}`)}))}/>
                    <LanguageSwitcher variant="compact" className="sm:hidden"/>
                </div>
                <nav ref={navList} aria-label={t('shell.operationsSection')} className={cn('flex flex-1 flex-col overflow-y-auto', railCollapsed ? 'gap-1.5 py-1.5' : 'gap-0.5')}>
                    {navGroups.map(group => {
                        const items = visibleNav.filter(item => item.group === group);
                        if (!items.length) return null;
                        const GroupIcon = GROUP_ICONS[group] ?? LayoutDashboard;
                        const groupLabel = t(`operationsNavGroups.${group}`);
                        const groupActive = items.some(item => item.href === activeNav?.href);
                        if (railCollapsed) {
                            return (
                                <CollapsedNavGroupTrigger
                                    key={group}
                                    id={`ops-flyout-${group}`}
                                    label={groupLabel}
                                    icon={GroupIcon}
                                    active={groupActive}
                                    controller={flyout}
                                    onNavigate={() => setOpen(false)}
                                    items={items.map(item => ({
                                        href: item.href,
                                        label: getNavLabel(item),
                                        active: item.href === activeNav?.href,
                                        badge: renderCrownBadge(item.requiredPlan),
                                    }))}
                                />
                            );
                        }
                        return (
                            <FoldingNavGroup key={group} id={`ops-nav-${group}`} label={groupLabel} icon={GroupIcon}
                                             expanded={!!openGroups[group]} active={groupActive}
                                             onToggle={() => toggleGroup(group)}>
                                {items.map(item => {
                                    const active = item.href === activeNav?.href;
                                    const label = getNavLabel(item);
                                    const crown = renderCrownBadge(item.requiredPlan);
                                    return <li key={item.href}>
                                        <Link href={item.href} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined}
                                              aria-label={label} title={label} className={cn(foldedLinkClass(active), 'flex items-center justify-between gap-2')}>
                                            <span className="truncate">{label}</span>
                                            {crown}
                                        </Link>
                                    </li>;
                                })}
                            </FoldingNavGroup>
                        );
                    })}
                </nav>
                <CollapsedNavFlyoutPortal controller={flyout} onNavigate={() => setOpen(false)}/>
            </aside>
            {open && (
                <button
                    className="fixed inset-0 z-[55] bg-slate-900/40 backdrop-blur-xs lg:hidden"
                    aria-label={t('shell.closeNavigation')}
                    onClick={() => setOpen(false)}
                />
            )}
            <div className="flex min-w-0 flex-1 flex-col" inert={open}>
                <header className="sticky top-0 z-30 flex min-h-13 items-center justify-between gap-4 border-b border-border bg-card/90 px-4 sm:px-6 backdrop-blur-md">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <button
                            ref={menuButton}
                            aria-controls="portal-navigation"
                            className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-control border border-border text-slate-700 hover:bg-slate-100"
                            aria-label={t('shell.openNavigation')}
                            aria-expanded={open}
                            onClick={() => setOpen(true)}
                        >
                            <Menu size={18}/>
                        </button>
                        <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[13px] text-slate-500">
                            <span className="hidden xl:inline">UAV PAS</span>
                            <span className="hidden xl:inline">/</span>
                            <span className="hidden xl:inline">{t('shell.operationsSection')}</span>
                            {activeNav && (
                                <>
                                    <span className="hidden xl:inline">/</span>
                                    <strong className="truncate font-semibold text-slate-900">{getNavLabel(activeNav)}</strong>
                                </>
                            )}
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 xl:gap-3">
                        <HeaderSearch items={visibleNav.map(item => ({href: item.href, label: getNavLabel(item), group: t(`operationsNavGroups.${item.group}`)}))}/>
                        <PortalSwitcher currentPortal="operations"/>
                        <NotificationBell/>
                        <LanguageSwitcher variant="compact" className="hidden sm:inline-flex"/>
                        <AccountMenu portal="operations"/>
                    </div>
                </header>
                <WelcomeBack/>
                <main id="workspace" className="flex w-full flex-1 flex-col bg-white pb-20 outline-none" tabIndex={-1}>
                    {children}
                </main>
                <OperationsSupportQuickDock hideLauncher/>
                <AssistantWidget portal="OPERATIONS" hideLauncher/>
                <UnifiedFloatingLauncher/>
            </div>
        </div>
    );
}
