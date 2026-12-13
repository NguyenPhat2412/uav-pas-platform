'use client';

import {useState} from 'react';
import Link from 'next/link';
import {AlertCircle, Bell, Check, CheckCheck, CheckCircle2, Info, Search, ShieldAlert} from 'lucide-react';
import {Alert, Button, FormField, Input, Select, Spinner} from '@/components/ui';
import {resolveNotificationClickHref} from '@/forms/notification-policy-form';
import {useNotifications} from '@/hooks/useNotifications';
import {OperationsPage} from '@/components/layout/OperationsPage';
import {useI18n} from '@/providers/I18nContext';
import {UserNotificationPreferencesCard} from '@/components/notification/policy/UserNotificationPreferencesCard';

const typeTone: Record<string, { icon: typeof Info; cls: string }> = {
    ALERT: {icon: ShieldAlert, cls: 'border-danger/25 bg-danger/10 text-danger'},
    WARNING: {icon: AlertCircle, cls: 'border-border bg-slate-100 text-foreground'},
    SUCCESS: {icon: CheckCircle2, cls: 'border-slate-900 bg-slate-900 text-white'},
    INFO: {icon: Info, cls: 'border-border bg-slate-100 text-muted'},
};

export default function NotificationsPage() {
    const {notifications, unreadCount, loading, busy, error, reload, markAllRead, markOneRead} = useNotifications();
    const {t, formatDate} = useI18n();
    const [filterType, setFilterType] = useState<string>('ALL');
    const [searchQuery, setSearchQuery] = useState<string>('');

    const filtered = notifications.filter(n => {
        if (filterType !== 'ALL' && n.type !== filterType) return false;
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            return n.title.toLowerCase().includes(q) || n.message.toLowerCase().includes(q);
        }
        return true;
    });

    const markAllLabel = t('opsMissions.notifications.markAll', {count: unreadCount});

    return (
        <OperationsPage permission={null} activeResource="notifications">
            <div className="space-y-4">
                <UserNotificationPreferencesCard/>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <FormField id="ops-notif-search" label={t('opsMissions.notifications.searchLabel')} optional={false} className="w-full min-w-[200px] sm:max-w-md flex-1">
                        <Input
                            id="ops-notif-search"
                            type="search"
                            placeholder={t('opsMissions.notifications.searchPlaceholder')}
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            leftIcon={<Search size={15} aria-hidden="true"/>}
                            className="h-9 border-0 bg-slate-900/[0.04] text-[0.8125rem] hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                        />
                    </FormField>
                    <FormField id="ops-notif-type" label={t('opsMissions.notifications.col.type')} optional={false} className="w-full sm:w-[13rem] lg:shrink-0">
                        <Select
                            id="ops-notif-type"
                            value={filterType}
                            onChange={e => setFilterType(e.target.value)}
                            className="h-[2.25rem] text-[0.8125rem]"
                        >
                            {['ALL', 'ALERT', 'WARNING', 'INFO', 'SUCCESS'].map(id => (
                                <option key={id} value={id}>{t(`opsMissions.notifications.filter.${id}`)}</option>
                            ))}
                        </Select>
                    </FormField>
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
                </div>

                {error && (
                    <Alert variant="error" className="text-[0.8125rem]">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <span>{error}</span>
                            <Button type="button" variant="ghost" size="sm" onClick={reload} className="h-7 px-2 text-xs font-bold">
                                {t('opsMissions.notifications.retry')}
                            </Button>
                        </div>
                    </Alert>
                )}

                <div className="max-h-[calc(100dvh-280px)] overflow-auto bg-transparent" tabIndex={0} aria-label={t('opsMissions.notifications.title')}>
                    <table className="w-full min-w-[760px] border-separate border-spacing-0 bg-transparent text-sm">
                        <thead>
                        <tr>
                            {(['type', 'title', 'message', 'time', 'status'] as const).map(col => (
                                <th
                                    key={col}
                                    className={`sticky top-0 z-10 whitespace-nowrap border-y border-border bg-background px-[0.75rem] py-[0.5rem] text-[0.6875rem] font-semibold text-muted ${
                                        col === 'type' ? 'w-14 text-center' : col === 'status' ? 'w-16 text-right' : 'text-left'
                                    }`}
                                >
                                    {t(`opsMissions.notifications.col.${col}`)}
                                </th>
                            ))}
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70">
                        {loading ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-10 text-center">
                                    <Spinner size="sm" label={t('opsMissions.notifications.loading')}/>
                                </td>
                            </tr>
                        ) : !error && filtered.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-12 text-center">
                                    <Bell size={30} className="mx-auto mb-2 text-slate-300" aria-hidden="true"/>
                                    <p className="m-0 font-bold text-slate-600">{t('opsMissions.notifications.emptyTitle')}</p>
                                </td>
                            </tr>
                        ) : (
                            filtered.map(item => {
                                const tone = typeTone[item.type] ?? typeTone.INFO;
                                const Icon = tone.icon;
                                const typeText = t(`opsMissions.notifications.filter.${item.type}`);
                                const targetHref = resolveNotificationClickHref('operations', item);
                                return (
                                    <tr key={item.id} className={item.isRead ? 'transition-colors hover:bg-slate-900/[0.03]' : 'bg-uav-red-light/40 transition-colors hover:bg-uav-red-light/70'}>
                                        <td className="px-3 py-2.5 text-center align-middle">
                                            <span
                                                title={typeText}
                                                aria-label={typeText}
                                                className={`inline-flex h-7 w-7 items-center justify-center rounded-control border ${tone.cls}`}
                                            >
                                                <Icon size={14} aria-hidden="true"/>
                                            </span>
                                        </td>
                                        <td className={`px-[0.75rem] py-[0.625rem] align-middle text-[0.8125rem] ${item.isRead ? 'font-medium text-foreground/80' : 'font-semibold text-foreground'}`}>
                                            {targetHref ? (
                                                <Link
                                                    href={targetHref}
                                                    onClick={() => !busy && !item.isRead && markOneRead(item.id)}
                                                    className="text-inherit underline-offset-2 hover:text-primary hover:underline"
                                                >
                                                    {item.title}
                                                </Link>
                                            ) : (
                                                item.title
                                            )}
                                        </td>
                                        <td className="max-w-[460px] truncate px-3 py-2.5 align-middle text-xs text-slate-600" title={item.message}>
                                            {item.message}
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-2.5 align-middle text-xs tabular-nums text-slate-500">
                                            {formatDate(item.createdAt, {dateStyle: 'short', timeStyle: 'short'})}
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-2.5 text-right align-middle">
                                            {item.isRead ? (
                                                <span
                                                    title={t('opsMissions.notifications.read')}
                                                    aria-label={t('opsMissions.notifications.read')}
                                                    className="inline-flex h-8 w-8 items-center justify-center text-slate-400"
                                                >
                                                    <CheckCheck size={14} aria-hidden="true"/>
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={() => markOneRead(item.id)}
                                                    title={t('opsMissions.notifications.markOne')}
                                                    aria-label={t('opsMissions.notifications.markOne')}
                                                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border-0 bg-uav-red-light/75 text-primary transition-colors hover:bg-primary hover:text-white disabled:opacity-50"
                                                >
                                                    <Check size={14} aria-hidden="true"/>
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                        </tbody>
                    </table>
                </div>
            </div>
        </OperationsPage>
    );
}
