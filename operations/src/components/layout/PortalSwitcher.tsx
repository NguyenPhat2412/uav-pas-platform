'use client';

import Link from 'next/link';
import {Briefcase, Radar, ShieldCheck} from 'lucide-react';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {resolvePortalHref} from '@/utils/auth-entry';
import {availablePortalsForRole, type Portal} from '@/utils/portal';
import {cn} from '@/lib/utils';

const PORTAL_META: Record<
    Portal,
    {
        labelKey: string;
        href: string;
        Icon: typeof ShieldCheck;
    }
> = {
    admin: {
        labelKey: 'shell.portalSwitcher.admin',
        href: '/admin/dashboard',
        Icon: ShieldCheck,
    },
    operations: {
        labelKey: 'shell.portalSwitcher.operations',
        href: '/operations/overview',
        Icon: Radar,
    },
    customer: {
        labelKey: 'shell.portalSwitcher.customer',
        href: '/customer/dashboard',
        Icon: Briefcase,
    },
};

export function PortalSwitcher({
    currentPortal,
    variant = 'header',
    collapsed = false,
}: {
    currentPortal: Portal;
    variant?: 'header' | 'drawer' | 'sidebar';
    collapsed?: boolean;
}) {
    const inDrawer = variant === 'drawer';
    const inSidebar = variant === 'sidebar';
    const {user} = useAuth();
    const {t} = useI18n();
    const portals = availablePortalsForRole(user?.role);

    if (portals.length <= 1) {
        return null;
    }

    return (
        <nav
            aria-label={t('shell.portalSwitcher.ariaLabel')}
            className={cn(
                'items-center gap-0.5 rounded-control p-0.5',
                inSidebar
                    ? cn('flex w-full bg-transparent', collapsed && 'flex-col gap-1')
                    : inDrawer
                      ? 'flex w-full bg-transparent md:hidden'
                      : 'hidden shrink-0 bg-slate-100/90 md:inline-flex',
            )}
        >
            {portals.map((portal) => {
                const {labelKey, href, Icon} = PORTAL_META[portal];
                const label = t(labelKey);
                const active = portal === currentPortal;
                const linkClass = cn(
                    'inline-flex items-center justify-center rounded-control transition-colors',
                    inSidebar
                        ? collapsed
                            ? 'h-8 w-full'
                            : 'h-8 flex-1'
                        : inDrawer
                          ? 'h-8 flex-1'
                          : 'h-7 w-7',
                    inSidebar || inDrawer
                        ? active
                            ? 'bg-primary/10 text-primary shadow-none'
                            : 'text-slate-500 hover:bg-slate-900/[0.05] hover:text-slate-900'
                        : active
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-500 hover:bg-white/80 hover:text-slate-900',
                );
                if (!active) {
                    return (
                        <a
                            key={portal}
                            href={resolvePortalHref(href)}
                            aria-label={label}
                            title={label}
                            className={linkClass}
                        >
                            <Icon size={inSidebar || inDrawer ? 15 : 14} aria-hidden="true" />
                            <span className="sr-only">{label}</span>
                        </a>
                    );
                }
                return (
                    <Link
                        key={portal}
                        href={href}
                        aria-current="page"
                        aria-label={label}
                        title={label}
                        className={linkClass}
                    >
                        <Icon size={inSidebar || inDrawer ? 15 : 14} aria-hidden="true" />
                        <span className="sr-only">{label}</span>
                    </Link>
                );
            })}
        </nav>
    );
}
