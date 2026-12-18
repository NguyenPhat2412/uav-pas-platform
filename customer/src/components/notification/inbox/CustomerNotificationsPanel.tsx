'use client';

import React, {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {AlertCircle, Bell, Check, CheckCheck, CheckCircle2, Info, ShieldAlert, SlidersHorizontal} from 'lucide-react';
import {PageGuard} from "@/components/customer/CustomerLayout";
import {Button, Panel} from "@/components/customer/CustomerUi";
import {
    PageSkeleton,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTablePagination,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from "@/components/ui";
import {resolveNotificationClickHref} from '@/forms/notification-policy-form';
import {type NotificationItem, useNotifications} from '@/hooks/useNotifications';
import {useI18n} from '@/providers/I18nContext';
import {FilterSelect} from '@/components/shared/FilterSelect';

export default function CustomerNotificationsPage() {
    const {notifications, unreadCount, loading, busy, error, reload, markAllRead, markOneRead} = useNotifications();
    const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(10);
    const {t, formatDate} = useI18n();
    const router = useRouter();

    const openItem = (item: NotificationItem) => {
        if (!busy && !item.isRead) markOneRead(item.id);
        const href = resolveNotificationClickHref('customer', item);
        if (href) router.push(href);
    };

    const visibleItems = filter === 'UNREAD' ? notifications.filter(n => !n.isRead) : notifications;
    const pageCount = Math.max(1, Math.ceil(visibleItems.length / pageSize));
    const safePageIndex = Math.min(pageIndex, pageCount - 1);
    const pagedItems = visibleItems.slice(safePageIndex * pageSize, (safePageIndex + 1) * pageSize);

    const getBadgeStyle = (type: NotificationItem['type']) => {
        switch (type) {
            case 'ALERT':
                return {className: 'bg-rose-50 border-rose-200 text-primary', label: t('notificationsPage.urgent')};
            case 'WARNING':
                return {className: 'bg-slate-100 border-slate-300 text-slate-800', label: t('notificationsPage.warning')};
            case 'SUCCESS':
                return {className: 'bg-slate-900 border-slate-900 text-white', label: t('notificationsPage.done')};
            default:
                return {className: 'bg-slate-100 border-slate-200 text-slate-700', label: t('notificationsPage.system')};
        }
    };

    const markAllLabel = t('notificationsPage.markRead', {count: unreadCount});
    const prefsLabel = t('notificationCenter.prefsExpand');

    return (
        <PageGuard permission={null}>
            {loading && <PageSkeleton label={t('notificationsPage.loading')} rows={4}/>}
            {error && (
                <div role="alert" className="border-b border-rose-200 bg-rose-50 px-4 py-3 text-danger text-[0.8125rem] flex items-center justify-between gap-3 flex-wrap">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={reload}
                        className="text-primary font-bold hover:underline bg-transparent border-0 p-0 cursor-pointer"
                    >
                        {t('common.retry')}
                    </button>
                </div>
            )}
            <Panel
                title={t('notificationsPage.recent')}
                className="flex-1 border-0 [&>div]:p-0"
                action={
                    <div className="flex items-center gap-2">
                        <FilterSelect label={t('notificationsPage.filter')} value={filter} onChange={v => {
                            setFilter(v);
                            setPageIndex(0);
                        }}
                                      options={[
                                          {value: 'ALL', label: t('notificationsPage.all', {count: notifications.length})},
                                          {value: 'UNREAD', label: t('notificationsPage.unread', {count: unreadCount})},
                                      ]}/>
                        {unreadCount > 0 && (
                            <button
                                type="button"
                                onClick={markAllRead}
                                disabled={busy || loading}
                                title={markAllLabel}
                                aria-label={markAllLabel}
                                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <CheckCheck size={16} aria-hidden="true"/>
                            </button>
                        )}
                        <Link
                            href="/customer/profile#notifications"
                            title={prefsLabel}
                            aria-label={prefsLabel}
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground"
                        >
                            <SlidersHorizontal size={15} aria-hidden="true"/>
                        </Link>
                    </div>
                }
            >
                {!loading && !error && visibleItems.length === 0 ? (
                    <div role="status" className="flex flex-col items-center justify-center gap-2.5 p-10 text-center">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-uav-red-light text-primary">
                            <Bell size={20} aria-hidden="true"/>
                        </span>
                        <p className="m-0 text-sm text-slate-600">{t('notificationsPage.empty')}</p>
                        {filter === 'UNREAD' ? (
                            <Button type="button" variant="secondary" onClick={() => setFilter('ALL')}>
                                {t('notificationsPage.all', {count: notifications.length})}
                            </Button>
                        ) : (
                            <Link
                                href="/customer/services"
                                className="inline-flex min-h-9 items-center justify-center rounded-control border border-slate-200 bg-white px-3.5 text-xs font-semibold whitespace-nowrap text-primary transition-colors hover:bg-slate-50"
                            >
                                {t('marketplaceShop.exploreCatalogCta')}
                            </Link>
                        )}
                    </div>
                ) : (
                    <SystemTable
                        label={t('notificationsPage.recent')}
                        maxHeightClass="max-h-none"
                        minWidthClass="min-w-[37.5rem]"
                        footer={
                            <SystemTablePagination
                                pageIndex={safePageIndex}
                                pageCount={pageCount}
                                pageSize={pageSize}
                                totalCount={visibleItems.length}
                                visibleCount={pagedItems.length}
                                onPageChange={setPageIndex}
                                onPageSizeChange={size => {
                                    setPageSize(size);
                                    setPageIndex(0);
                                }}
                            />
                        }
                    >
                        <SystemTableHead>
                            <tr>
                                <SystemTableTh align="center" className="w-[3.5rem]">
                                    {t('notificationsPage.colType')}
                                </SystemTableTh>
                                <SystemTableTh>
                                    {t('notificationsPage.colContent')}
                                </SystemTableTh>
                                <SystemTableTh className="w-[10rem]">
                                    {t('notificationsPage.colTime')}
                                </SystemTableTh>
                                <SystemTableTh align="right" className="w-[5.5rem]">
                                    {t('notificationsPage.colStatus')}
                                </SystemTableTh>
                            </tr>
                        </SystemTableHead>
                        <SystemTableBody>
                            {pagedItems.map(item => {
                                const badge = getBadgeStyle(item.type);
                                const clickable = !item.isRead || Boolean(resolveNotificationClickHref('customer', item));
                                return (
                                    <SystemTableRow
                                        key={item.id}
                                        role="button"
                                        tabIndex={busy ? -1 : 0}
                                        aria-disabled={busy || !clickable}
                                        onKeyDown={event => {
                                            if (event.key === 'Enter' || event.key === ' ') {
                                                event.preventDefault();
                                                openItem(item);
                                            }
                                        }}
                                        onClick={() => openItem(item)}
                                        className={`duration-150 ${
                                            !item.isRead
                                                ? 'cursor-pointer bg-primary/[0.04] hover:bg-primary/[0.08]'
                                                : clickable
                                                  ? 'cursor-pointer bg-transparent hover:bg-slate-900/[0.03]'
                                                  : 'cursor-default bg-transparent hover:bg-transparent'
                                        }`}
                                    >
                                        <SystemTableTd align="center">
                                            <span
                                                title={badge.label}
                                                aria-label={badge.label}
                                                className={`inline-flex h-7 w-7 items-center justify-center rounded-control border ${badge.className}`}
                                            >
                                                {item.type === 'ALERT' && <ShieldAlert size={14} aria-hidden="true"/>}
                                                {item.type === 'WARNING' && <AlertCircle size={14} aria-hidden="true"/>}
                                                {item.type === 'SUCCESS' && <CheckCircle2 size={14} aria-hidden="true"/>}
                                                {item.type === 'INFO' && <Info size={14} aria-hidden="true"/>}
                                            </span>
                                        </SystemTableTd>
                                        <SystemTableTd className="max-w-[28.75rem]">
                                            <div className={`truncate text-[0.8125rem] ${!item.isRead ? 'font-bold text-slate-900' : 'font-semibold text-slate-700'}`}>
                                                {item.title}
                                            </div>
                                            <p className="m-0 mt-0.5 truncate text-xs text-slate-500" title={item.message}>
                                                {item.message}
                                            </p>
                                        </SystemTableTd>
                                        <SystemTableTd className="whitespace-nowrap tabular-nums text-slate-500">
                                            {formatDate(item.createdAt)}
                                        </SystemTableTd>
                                        <SystemTableTd align="right">
                                            {!item.isRead ? (
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    title={t('notificationsPage.clickHint')}
                                                    aria-label={t('notificationsPage.clickHint')}
                                                    onClick={event => {
                                                        event.stopPropagation();
                                                        if (!busy) markOneRead(item.id);
                                                    }}
                                                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border-0 bg-primary/10 text-primary transition-colors hover:bg-primary hover:text-white disabled:opacity-50"
                                                >
                                                    <Check size={14} aria-hidden="true"/>
                                                </button>
                                            ) : (
                                                <span
                                                    title={t('notificationsPage.read')}
                                                    aria-label={t('notificationsPage.read')}
                                                    className="inline-flex h-8 w-8 items-center justify-center text-slate-400"
                                                >
                                                    <CheckCheck size={14} aria-hidden="true"/>
                                                </span>
                                            )}
                                        </SystemTableTd>
                                    </SystemTableRow>
                                );
                            })}
                        </SystemTableBody>
                    </SystemTable>
                )}
            </Panel>
        </PageGuard>
    );
}
