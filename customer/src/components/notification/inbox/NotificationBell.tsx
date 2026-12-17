'use client';

import React, {useEffect, useRef, useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {AlertCircle, Bell, CheckCheck, CheckCircle2, ChevronRight, Info, ShieldAlert} from 'lucide-react';
import {Alert, Badge, Button, Card, Spinner} from '@/components/ui';
import {resolveNotificationClickHref} from '@/forms/notification-policy-form';
import {type NotificationItem, useNotifications} from '@/hooks/useNotifications';
import {useI18n} from '@/providers/I18nContext';

/** Top-bar notifications popover; viewAllHref points at the portal's own notifications page. */
export function NotificationBell({viewAllHref = '/operations/notifications', tone = 'light'}: { viewAllHref?: string; tone?: 'light' | 'dark' }) {
    const isDark = tone === 'dark';
    const {t, formatDate} = useI18n();
    const [isOpen, setIsOpen] = useState(false);
    const {
        notifications,
        unreadCount,
        loading,
        busy,
        error,
        reload,
        markAllRead: markAllAsRead,
        markOneRead: markAsRead,
    } = useNotifications();
    const dropdownRef = useRef<HTMLDivElement>(null);
    const router = useRouter();
    const area = viewAllHref.startsWith('/customer') ? 'customer' : viewAllHref.startsWith('/admin') ? 'admin' : 'operations';

    const openItem = (item: NotificationItem) => {
        if (!busy && !item.isRead) markAsRead(item.id);
        const href = resolveNotificationClickHref(area, item);
        if (href) {
            setIsOpen(false);
            router.push(href);
        }
    };

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={dropdownRef}>
            <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsOpen(!isOpen)}
                className={isDark
                    ? 'relative h-9 w-9 border-0 bg-transparent px-0 text-white/85 hover:bg-white/12 hover:text-white'
                    : 'relative h-9 w-9 border-0 bg-transparent px-0 text-slate-600 hover:bg-slate-100 hover:text-slate-900'}
                aria-label={t('opsMissions.notifications.title')}
                aria-expanded={isOpen}
                title={t('opsMissions.notifications.center')}
            >
                <Bell size={18}/>
                {unreadCount > 0 && (
                    <span className={`absolute -top-1 -right-1 flex h-[1.125rem] min-w-[1.125rem] animate-pulse items-center justify-center rounded-panel bg-primary px-1 text-[0.625rem] leading-none font-bold whitespace-nowrap text-primary-foreground ring-2 ${isDark ? 'ring-[var(--uav-sidebar-bg)]' : 'ring-white'}`}>
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </Button>

            {isOpen && (
                <Card
                    variant="glass"
                    className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-overlay border-slate-200 bg-white/95 text-slate-800 shadow-2xl sm:w-96"
                >
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">{t('opsMissions.notifications.title')}</span>
                            {unreadCount > 0 && (
                                <Badge variant="primary" size="sm" pulse>
                                    {t('opsMissions.notifications.bell.newCount', {count: unreadCount})}
                                </Badge>
                            )}
                        </div>
                        {unreadCount > 0 && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={markAllAsRead}
                                disabled={busy || loading}
                                aria-label={t('opsMissions.notifications.bell.readAll')}
                                title={t('opsMissions.notifications.bell.readAll')}
                                className="h-8 w-8 p-0"
                            >
                                <CheckCheck size={15} aria-hidden="true"/>
                            </Button>
                        )}
                    </div>

                    <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                        {loading && (
                            <div className="p-4 text-center">
                                <Spinner size="sm" label={t('opsMissions.notifications.loading')}/>
                            </div>
                        )}
                        {error && (
                            <div className="p-3">
                                <Alert variant="error" className="p-3 text-xs">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span>{error}</span>
                                        <Button type="button" variant="ghost" size="sm" onClick={reload} className="h-7 px-2 text-xs font-bold">
                                            {t('opsMissions.notifications.retry')}
                                        </Button>
                                    </div>
                                </Alert>
                            </div>
                        )}
                        {!loading && !error && notifications.length === 0 ? (
                            <div className="py-8 text-center text-xs text-slate-400">
                                {t('opsMissions.notifications.bell.empty')}
                            </div>
                        ) : (
                            notifications.map(item => (
                                <div
                                    key={item.id}
                                    role="button"
                                    tabIndex={busy ? -1 : 0}
                                    aria-disabled={busy || (item.isRead && !resolveNotificationClickHref(area, item))}
                                    onKeyDown={event => {
                                        if (event.key === 'Enter' || event.key === ' ') {
                                            event.preventDefault();
                                            openItem(item);
                                        }
                                    }}
                                    onClick={() => openItem(item)}
                                    className={`flex cursor-pointer gap-3 p-3.5 transition hover:bg-slate-50 ${!item.isRead ? 'bg-uav-red-light/40' : ''}`}
                                >
                                    <div className="mt-0.5 shrink-0">
                                        {item.type === 'ALERT' && <ShieldAlert size={16} className="text-primary"/>}
                                        {item.type === 'WARNING' && <AlertCircle size={16} className="text-amber-500"/>}
                                        {item.type === 'SUCCESS' && <CheckCircle2 size={16} className="text-success"/>}
                                        {item.type === 'INFO' && <Info size={16} className="text-sky-500"/>}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-1">
                                            <p className={`truncate text-xs font-bold ${!item.isRead ? 'text-slate-900' : 'text-slate-600'}`}>
                                                {item.title}
                                            </p>
                                            {!item.isRead && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"/>}
                                        </div>
                                        <p className="mt-0.5 line-clamp-2 text-[0.6875rem] leading-relaxed text-slate-500">
                                            {item.message}
                                        </p>
                                        <span className="mt-1 block text-[0.625rem] text-slate-400">
                                            {formatDate(item.createdAt, {hour: '2-digit', minute: '2-digit'})}
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <div className="border-t border-slate-100 bg-slate-50 p-2.5 text-center">
                        <Link
                            href={viewAllHref}
                            onClick={() => setIsOpen(false)}
                            className="inline-flex items-center gap-1 py-1 text-xs font-bold text-slate-600 transition hover:text-primary"
                        >
                            {t('opsMissions.notifications.bell.viewAll')} <ChevronRight size={13}/>
                        </Link>
                    </div>
                </Card>
            )}
        </div>
    );
}
