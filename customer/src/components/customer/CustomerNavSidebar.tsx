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
    const {open, setOpen, rail, navList} = sidebar;
    const {openGroups, toggleGroup} = useFoldedNavGroups('uav_customer_nav_open_groups', activeNav?.group);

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
                className="inline-flex shrink-0 items-center gap-0.5 rounded-badge border border-primary/25 bg-uav-red-light px-1.5 py-0.5 text-[0.625rem] font-bold leading-none text-primary"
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
                        ? 'absolute -top-1 -right-1 min-w-4 justify-center border-0 bg-primary px-1 py-0 text-[0.5938rem] leading-4 text-primary-foreground'
                        : 'min-w-5 justify-center border-0 bg-primary px-1.5 py-0 text-[0.6875rem] leading-5 text-primary-foreground tabular-nums'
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
                    'fixed inset-y-0 left-0 z-[60] flex w-[min(17.5rem,85vw)] shrink-0 flex-col border-r border-border bg-white px-3 py-3 text-foreground transition-transform duration-200 lg:hidden',
                    open ? 'translate-x-0 shadow-2xl' : 'invisible pointer-events-none -translate-x-full',
                )}
            >
                <div className="mb-2 flex items-center justify-between gap-2 border-b border-border pb-2.5">
                    <Link
                        href="/customer/dashboard"
                        className="flex min-w-0 items-center gap-2 text-foreground"
                        onClick={() => setOpen(false)}
                        aria-label="UAV PAS"
                        title={brandLabel}
                    >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-control bg-primary/10 p-1">
                            <Image src="/uav-pas-logo.svg" alt={t('shell.brandName')} width={20} height={20} className="h-5 w-5 object-contain"/>
                        </span>
                        <span className="flex flex-col truncate leading-tight">
                            <strong className="truncate text-[0.8125rem] font-semibold text-foreground">UAV PAS</strong>
                            <small className="truncate text-[0.6875rem] font-medium text-muted">{t('shell.customerTitle')}</small>
                        </span>
                    </Link>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="rail-close inline-flex h-8 w-8 shrink-0 rounded-control border-0 bg-transparent p-0 text-slate-500 hover:bg-slate-100 hover:text-foreground"
                        aria-label={t('shell.closeNavigation')}
                        onClick={() => setOpen(false)}
                    >
                        <X size={15}/>
                    </Button>
                </div>
                <div className="mb-2 border-b border-border pb-2.5 md:hidden">
                    <HeaderSearch variant="drawer" tone="light" items={searchItems}/>
                </div>
                <nav ref={navList} aria-label={t('shell.customerSection')} className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
                    {CUSTOMER_SIDEBAR_GROUPS.map(group => {
                        const items = visibleNav.filter(item => item.group === group);
                        if (!items.length) return null;
                        const GroupIcon = GROUP_ICONS[group] ?? BellIcon;
                        const groupLabel = t(`nav.groups.${group}`);
                        const groupActive = items.some(item => item.href === activeNav?.href);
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
                <div className="mt-2 shrink-0 flex flex-col gap-1.5 border-t border-border pt-2">
                    <PortalSwitcher currentPortal="customer" variant="drawer"/>
                    <LanguageSwitcher tone="light" placement="up" align="left" className="w-full"/>
                </div>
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
