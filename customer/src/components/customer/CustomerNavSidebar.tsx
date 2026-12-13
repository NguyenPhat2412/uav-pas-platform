'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
    Bell as BellIcon,
    CircleHelp,
    Crown,
    LayoutDashboard,
    Plane,
    ReceiptText,
    Store,
    X,
    type LucideIcon,
} from 'lucide-react';
import {
    CollapsedNavFlyoutPortal,
    CollapsedNavGroupTrigger,
    useCollapsedNavFlyout,
} from '@/components/layout/CollapsedNavFlyout';
import {FoldingNavGroup, foldedLinkClass, useFoldedNavGroups} from '@/components/layout/FoldingNavGroup';
import {HeaderSearch} from '@/components/layout/HeaderSearch';
import {PortalSwitcher} from '@/components/layout/PortalSwitcher';
import {Badge, Button} from '@/components/ui';
import {LanguageSwitcher} from '@/components/ui/LanguageSwitcher';
import {CUSTOMER_SIDEBAR_GROUPS, type CUSTOMER_SIDEBAR_ROUTES, type CustomerNavGroup} from '@/config/sidebar-routes';
import {useMyQuota} from '@/hooks/useCustomerBilling';
import type {useSidebarController} from '@/hooks/useSidebarController';
import {useSidebarCounts} from '@/hooks/useSidebarCounts';
import {cn} from '@/lib/utils';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {hasPlanAccess, type RequiredPlanTier} from '@/utils/plan-entitlement';

type CustomerRouteItem = (typeof CUSTOMER_SIDEBAR_ROUTES)[number];
type SidebarController = ReturnType<typeof useSidebarController>;

const GROUP_ICONS: Partial<Record<CustomerNavGroup, LucideIcon>> = {
    overview: LayoutDashboard,
    missions: Plane,
    services: ReceiptText,
    partner: Store,
    support: CircleHelp,
};

const badgeText = (value: number) => (value > 99 ? '99+' : String(value));

export interface CustomerNavSidebarProps {
    sidebar: Pick<
        SidebarController,
        'open' | 'setOpen' | 'railCollapsed' | 'peeking' | 'peekProps' | 'toggleCollapsed' | 'shortcut' | 'rail' | 'navList'
    >;
    visibleNav: CustomerRouteItem[];
    activeNav?: CustomerRouteItem;
    searchItems: { href: string; label: string; group: string }[];
}

export function CustomerNavSidebar({
    sidebar,
    visibleNav,
    activeNav,
    searchItems,
}: CustomerNavSidebarProps) {
    const {t} = useI18n();
    const {user} = useAuth();
    const quotaQuery = useMyQuota();
    const counts = useSidebarCounts();
    const {open, setOpen, railCollapsed, rail, navList} = sidebar;
    const {openGroups, toggleGroup} = useFoldedNavGroups('uav_customer_nav_open_groups', activeNav?.group);
    const flyout = useCollapsedNavFlyout(railCollapsed);

    const isRouteLocked = (requiredPlan?: RequiredPlanTier) => {
        if (!requiredPlan || quotaQuery.isPending) return false;
        return !hasPlanAccess({
            currentPlanCode: quotaQuery.data?.planCode,
            requiredPlan,
            role: user?.role,
            allowSarAi: quotaQuery.data?.allowSarAi,
        });
    };

    const renderCrownBadge = (requiredPlan?: RequiredPlanTier) =>
        requiredPlan && isRouteLocked(requiredPlan) ? (
            <span
                title={t('planGate.crownLabel', {plan: requiredPlan})}
                className="inline-flex shrink-0 items-center gap-0.5 rounded-badge border border-primary/25 bg-uav-red-light px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary"
            >
                <Crown size={11} className="text-primary" aria-hidden="true"/>
                <span>{requiredPlan === 'ENTERPRISE' ? 'ENT' : 'PRO'}</span>
            </span>
        ) : null;

    const renderBadge = (count: number, compact: boolean) =>
        count > 0 ? (
            <Badge
                variant="primary"
                size="sm"
                aria-hidden="true"
                className={
                    compact
                        ? 'absolute -top-1 -right-1 min-w-4 justify-center border-0 bg-primary px-1 py-0 text-[9.5px] leading-4 text-primary-foreground'
                        : 'min-w-5 justify-center border-0 bg-primary px-1.5 py-0 text-[11px] leading-5 text-primary-foreground tabular-nums'
                }
            >
                {badgeText(count)}
            </Badge>
        ) : null;

    const brandLabel = `UAV PAS · ${t('shell.customerTitle')}`;

    return (
        <>
            <aside
                ref={rail}
                id="customer-navigation"
                className={cn(
                    'fixed inset-y-0 left-0 z-[60] flex shrink-0 flex-col bg-[var(--uav-sidebar-bg)] py-[0.625rem] text-white transition-[width,transform] duration-200 lg:sticky lg:top-0 lg:z-40 lg:h-dvh',
                    railCollapsed ? 'w-[3.75rem] px-[0.375rem]' : 'w-[min(16.5rem,85vw)] px-[0.625rem] lg:w-[14rem]',
                    open ? 'translate-x-0 shadow-2xl' : 'invisible pointer-events-none -translate-x-full lg:visible lg:pointer-events-auto lg:translate-x-0',
                )}
            >
                <div className={cn('mb-[0.5rem] flex items-center border-b border-white/10 pb-[0.5rem]', railCollapsed ? 'flex-col justify-center gap-[0.375rem]' : 'justify-between gap-[0.375rem]')}>
                    <Link
                        href="/customer/dashboard"
                        className={cn('flex min-w-0 items-center gap-[0.5rem] text-white', railCollapsed && 'justify-center')}
                        onClick={() => setOpen(false)}
                        aria-label="UAV PAS"
                        title={railCollapsed ? undefined : brandLabel}
                        {...flyout.tooltipTriggerProps('customer-brand', brandLabel)}
                    >
                        <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-control bg-white p-[0.125rem] shadow-xs">
                            <Image src="/uav-pas-logo.svg" alt={t('shell.brandName')} width={24} height={24} className="h-[1.5rem] w-[1.5rem] object-contain"/>
                        </span>
                        {!railCollapsed && (
                            <span className="flex flex-col truncate leading-tight">
                                <strong className="truncate text-[0.8125rem] font-bold text-white">UAV PAS</strong>
                                <small className="truncate text-[0.6875rem] font-medium text-white/75">{t('shell.customerTitle')}</small>
                            </span>
                        )}
                    </Link>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="rail-close inline-flex h-[2rem] w-[2rem] shrink-0 rounded-control border-0 bg-transparent p-0 text-white/85 hover:bg-white/10 lg:hidden"
                        aria-label={t('shell.closeNavigation')}
                        onClick={() => setOpen(false)}
                    >
                        <X size={15}/>
                    </Button>
                </div>
                <div className="mb-[0.5rem] border-b border-white/10 pb-[0.625rem] md:hidden">
                    <HeaderSearch variant="drawer" tone="dark" items={searchItems}/>
                </div>
                <nav ref={navList} aria-label={t('shell.customerSection')} className={cn('flex flex-1 flex-col overflow-y-auto', railCollapsed ? 'gap-1.5 py-1.5' : 'gap-0.5')}>
                    {CUSTOMER_SIDEBAR_GROUPS.map(group => {
                        const items = visibleNav.filter(item => item.group === group);
                        if (!items.length) return null;
                        const GroupIcon = GROUP_ICONS[group] ?? BellIcon;
                        const groupLabel = t(`nav.groups.${group}`);
                        const groupActive = items.some(item => item.href === activeNav?.href);
                        if (railCollapsed) {
                            const groupBadgeTotal = items.reduce((sum, item) => sum + (item.badge ? counts[item.badge] : 0), 0);
                            return (
                                <CollapsedNavGroupTrigger
                                    key={group}
                                    id={`customer-flyout-${group}`}
                                    label={groupLabel}
                                    icon={GroupIcon}
                                    active={groupActive}
                                    controller={flyout}
                                    onNavigate={() => setOpen(false)}
                                    badge={renderBadge(groupBadgeTotal, true)}
                                    items={items.map(({href, key, defaultLabel, badge, requiredPlan}) => {
                                        const translated = t(`nav.${key}`);
                                        const label = (translated && translated !== `nav.${key}` ? translated : defaultLabel) || key;
                                        const active = href === activeNav?.href;
                                        const count = badge ? counts[badge] : 0;
                                        const accessibleLabel = count ? t(`nav.badges.${badge}`, {label, count}) : label;
                                        return {
                                            href,
                                            label,
                                            active,
                                            accessibleLabel,
                                            badge: renderBadge(count, false) ?? renderCrownBadge(requiredPlan),
                                        };
                                    })}
                                />
                            );
                        }
                        return (
                            <FoldingNavGroup
                                key={group}
                                id={`customer-nav-${group}`}
                                label={groupLabel}
                                icon={GroupIcon}
                                expanded={!!openGroups[group]}
                                active={groupActive}
                                onToggle={() => toggleGroup(group)}
                            >
                                {items.map(({href, key, defaultLabel, badge, requiredPlan}) => {
                                    const translated = t(`nav.${key}`);
                                    const label = (translated && translated !== `nav.${key}` ? translated : defaultLabel) || key;
                                    const active = href === activeNav?.href;
                                    const count = badge ? counts[badge] : 0;
                                    const accessibleLabel = count ? t(`nav.badges.${badge}`, {label, count}) : label;
                                    return (
                                        <li key={href}>
                                            <Link
                                                href={href}
                                                aria-current={active ? 'page' : undefined}
                                                aria-label={accessibleLabel}
                                                title={label}
                                                onClick={() => setOpen(false)}
                                                className={cn(foldedLinkClass(active), 'flex items-center justify-between gap-2')}
                                            >
                                                <span className="truncate">{label}</span>
                                                {renderBadge(count, false) ?? renderCrownBadge(requiredPlan)}
                                            </Link>
                                        </li>
                                    );
                                })}
                            </FoldingNavGroup>
                        );
                    })}
                </nav>
                <div className="mt-2 shrink-0 space-y-1.5 border-t border-white/10 pt-2">
                    <PortalSwitcher currentPortal="customer" variant="sidebar" collapsed={railCollapsed}/>
                    <LanguageSwitcher tone="dark" placement="up" align="left" iconOnly={railCollapsed} className="w-full"/>
                </div>
                <CollapsedNavFlyoutPortal controller={flyout} onNavigate={() => setOpen(false)}/>
            </aside>
            {open && (
                <Button
                    type="button"
                    variant="ghost"
                    className="fixed inset-0 z-[55] h-auto w-auto rounded-none bg-slate-900/40 p-0 backdrop-blur-xs hover:bg-slate-900/40 lg:hidden"
                    aria-label={t('shell.closeNavigation')}
                    onClick={() => setOpen(false)}
                />
            )}
        </>
    );
}
