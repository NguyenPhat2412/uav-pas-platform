'use client';

import {createContext, useContext, useEffect} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {usePathname, useRouter} from 'next/navigation';
import {Menu, ShieldAlert} from 'lucide-react';
import {AssistantWidget} from '@/components/assistant/widget/AssistantWidget';
import {CustomerAccountMenu} from '@/components/customer/CustomerAccountMenu';
import {CustomerNavSidebar} from '@/components/customer/CustomerNavSidebar';
import {PortalSwitcher} from '@/components/layout/PortalSwitcher';
import {NotificationBell} from '@/components/notification/inbox/NotificationBell';
import {PortalErrorView} from '@/components/shared/PortalErrorView';
import {UnifiedFloatingLauncher} from '@/components/shared/UnifiedFloatingLauncher';
import {WelcomeBack} from '@/components/shared/WelcomeBack';
import {PublicSupportWidget} from '@/components/support/PublicSupportWidget';
import {Alert, Button, LanguageSwitcher, PageSkeleton, UavLoader} from '@/components/ui';
import {CUSTOMER_SIDEBAR_ROUTES, resolveSidebarActiveItem} from '@/config/sidebar-routes';
import {useOwnProfile} from '@/hooks/useProfile';
import {useOrderRealtimeSync} from '@/hooks/useCustomerProjects';
import {useSidebarController} from '@/hooks/useSidebarController';
import {CUSTOMER_RECENT_PAGES_KEY, rememberRecentPage} from '@/lib/recent-pages';
import {cn} from '@/lib/utils';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {loginEntryForPage} from '@/utils/auth-entry';

// Cấu hình routes của Sidebar Khách hàng (bao gồm /billing, /notifications, v.v.)
// được tách riêng và quản lý tập trung tại `@/config/sidebar-routes.ts`.
const navItems = CUSTOMER_SIDEBAR_ROUTES;
const TOPBAR_NAV_KEYS = new Set(['dashboard', 'services', 'missions', 'weather']);

export function AppShell({children}: { children: React.ReactNode }) {
    const pathname = usePathname();
    const {user, can, permissionsReady} = useAuth();
    const {t} = useI18n();
    const profile = useOwnProfile();
    useOrderRealtimeSync(undefined, {notifyToast: true});
    const sidebar = useSidebarController('uav_customer_sidebar_collapsed');
    const {open, setOpen, menuButton} = sidebar;

    // Opts the customer portal into the shared shape and surface scale (see globals.css).
    useEffect(() => {
        const root = document.documentElement;
        root.dataset.portal = 'customer';
        return () => {
            delete root.dataset.portal;
        };
    }, []);

    const name = profile.data?.fullName || user?.fullName || user?.username || t('common.appTitle');
    const visibleNav = navItems.filter(item => !item.permission || (permissionsReady && can(item.permission)));
    const topbarNav = visibleNav.filter(item => TOPBAR_NAV_KEYS.has(item.key));
    const activeNav = resolveSidebarActiveItem(visibleNav, pathname);
    const searchItems = visibleNav.map(item => {
        const translated = t(`nav.${item.key}`);
        return {
            href: item.href,
            label: (translated && translated !== `nav.${item.key}` ? translated : item.defaultLabel) || item.key,
            group: t(`nav.groups.${item.group}`),
        };
    });

    // Feeds the dashboard's search "Recents"; only sidebar destinations are remembered.
    const activeHref = activeNav?.href;
    useEffect(() => {
        if (activeHref) rememberRecentPage(CUSTOMER_RECENT_PAGES_KEY, activeHref);
    }, [activeHref]);

    return (
        <div className="flex min-h-dvh flex-col bg-background text-foreground">
            <a
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
                href="#content"
            >
                {t('common.skipToContent')}
            </a>
            {/* Mobile-only slide-over drawer; desktop uses the clean horizontal topbar below. */}
            <CustomerNavSidebar
                sidebar={sidebar}
                visibleNav={visibleNav}
                activeNav={activeNav}
                searchItems={searchItems}
            />
            <div className="flex min-w-0 flex-1 flex-col" inert={open}>
                <header className="sticky top-0 z-30 border-b border-border bg-white/90 backdrop-blur-md">
                    <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
                        <div className="flex min-w-0 items-center gap-6">
                            <div className="flex shrink-0 items-center gap-2.5">
                                <Button
                                    ref={menuButton}
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="inline-flex h-8 w-8 border-0 bg-transparent p-0 text-slate-600 hover:bg-slate-100 hover:text-foreground lg:hidden"
                                    aria-label={t('shell.openNavigation')}
                                    aria-controls="customer-navigation"
                                    aria-expanded={open}
                                    onClick={() => setOpen(true)}
                                >
                                    <Menu size={18}/>
                                </Button>
                                <Link
                                    href="/customer/dashboard"
                                    className="flex shrink-0 items-center gap-2 whitespace-nowrap text-foreground"
                                    aria-label="UAV PAS"
                                >
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-control bg-primary/10 p-1">
                                        <Image src="/uav-pas-logo.svg" alt={t('shell.brandName')} width={20} height={20} className="h-5 w-5 object-contain"/>
                                    </span>
                                    <span className="text-[0.875rem] font-semibold tracking-tight text-foreground">UAV PAS</span>
                                </Link>
                            </div>

                            <nav aria-label={t('shell.customerSection')} className="hidden items-center gap-1 lg:flex">
                                {topbarNav.map(item => {
                                    const translated = t(`nav.${item.key}`);
                                    const label = (translated && translated !== `nav.${item.key}` ? translated : item.defaultLabel) || item.key;
                                    const active = item.href === activeNav?.href;
                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            aria-current={active ? 'page' : undefined}
                                            className={cn(
                                                'relative inline-flex shrink-0 items-center rounded-control px-2.5 py-1.5 text-[0.8125rem] font-medium whitespace-nowrap transition-colors',
                                                active
                                                    ? 'bg-slate-900/[0.06] font-semibold text-foreground'
                                                    : 'text-slate-600 hover:bg-slate-900/[0.04] hover:text-foreground',
                                            )}
                                        >
                                            {label}
                                            {active && (
                                                <span
                                                    aria-hidden="true"
                                                    className="absolute inset-x-2.5 -bottom-[0.6875rem] h-[2px] rounded-full bg-primary"
                                                />
                                            )}
                                        </Link>
                                    );
                                })}
                            </nav>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                            <PortalSwitcher currentPortal="customer" variant="header"/>
                            <LanguageSwitcher tone="light" iconOnly/>
                            <NotificationBell viewAllHref="/customer/notifications" tone="light"/>
                            <CustomerAccountMenu name={name} tone="light"/>
                        </div>
                    </div>
                </header>
                <div className="flex min-w-0 flex-1 flex-col bg-background overflow-x-clip">
                    <WelcomeBack/>
                    <main id="content" className="mx-auto flex w-full max-w-7xl flex-1 flex-col outline-none" tabIndex={-1}>
                        {children}
                    </main>
                    <PublicSupportWidget mode="portal" hideLauncher/>
                    <AssistantWidget portal="CUSTOMER" hideLauncher/>
                    <UnifiedFloatingLauncher/>
                </div>
            </div>
        </div>
    );
}

const PortalFrame = createContext(false);

/**
 * The customer portal layout's frame: signs the user in once and keeps one shell (sidebar, header,
 * assistant) mounted while the user moves between pages. Pages still wrap themselves in PageGuard.
 */
export function CustomerPortalFrame({children}: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const {isAuthenticated, isLoading, isUnreachable, authError, retryAuth} = useAuth();
    const {t} = useI18n();
    useEffect(() => {
        if (!isLoading && !isAuthenticated && !isUnreachable) {
            router.replace(loginEntryForPage(pathname, '/customer/dashboard'));
        }
    }, [router, pathname, isLoading, isAuthenticated, isUnreachable]);
    if (!isLoading && !isAuthenticated && isUnreachable) {
        return <PortalErrorView error={authError ?? undefined} reset={() => retryAuth?.()} area="customer" homeHref="/customer/dashboard"/>;
    }
    if (isLoading || !isAuthenticated) {
        return <UavLoader fullScreen label={t('common.authenticating')}/>;
    }
    return <PortalFrame.Provider value={true}><AppShell>{children}</AppShell></PortalFrame.Provider>;
}

export function PageGuard({children, permission = 'MISSION_VIEW'}: {
    children: React.ReactNode;
    permission?: string | null;
}) {
    const router = useRouter();
    const pathname = usePathname();
    const {isAuthenticated, isLoading, isUnreachable, authError, retryAuth, permissionsReady, permissionError, refreshPermissions, can} = useAuth();
    const {t} = useI18n();
    const inFrame = useContext(PortalFrame);
    useEffect(() => {
        if (!inFrame && !isLoading && !isAuthenticated && !isUnreachable) {
            router.replace(loginEntryForPage(pathname, '/customer/dashboard'));
        }
    }, [router, pathname, inFrame, isLoading, isAuthenticated, isUnreachable]);
    if (!inFrame && !isLoading && !isAuthenticated && isUnreachable) {
        return <PortalErrorView error={authError ?? undefined} reset={() => retryAuth?.()} area="customer" homeHref="/customer/dashboard"/>;
    }
    if (!inFrame && (isLoading || !isAuthenticated)) {
        return <UavLoader fullScreen label={t('common.authenticating')}/>;
    }
    const content = (
        <>
            {permission && permissionError ? (
                <div className="m-auto w-full max-w-lg p-6">
                    <Alert variant="error">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <span>{t('common.permissionError')}</span>
                            <Button size="sm" onClick={() => void refreshPermissions()}>{t('common.retry')}</Button>
                        </div>
                    </Alert>
                </div>
            ) : permission && !permissionsReady ? (
                <PageSkeleton label={t('common.checkingPermissions')}/>
            ) : permission && !can(permission) ? (
                <div className="m-auto w-full max-w-lg p-6">
                    <div className="flex flex-col items-center justify-center gap-2 rounded-panel border border-border bg-slate-50 p-8 text-center text-slate-700" role="status" data-permission={permission}>
                        <ShieldAlert size={24} className="text-primary"/>
                        <h3 className="text-base font-bold text-slate-900">{t('errorPage.forbiddenTitle')}</h3>
                        <p className="max-w-md text-sm text-slate-600">{t('common.permissionDenied')}</p>
                        {pathname !== '/customer/dashboard' && (
                            <Button size="sm" variant="outline" className="mt-2" onClick={() => router.push('/customer/dashboard')}>
                                {t('errorPage.home')}
                            </Button>
                        )}
                    </div>
                </div>
            ) : (
                children
            )}
        </>
    );
    // Inside the portal layout the shell already exists; on its own a page still gets one.
    return inFrame ? content : <AppShell>{content}</AppShell>;
}
