'use client';

import {useState} from 'react';
import Link from 'next/link';
import {AlertCircle, Bell, Check, CheckCheck, CheckCircle2, Info, Search, ShieldAlert} from 'lucide-react';
import {
    Alert,
    Button,
    Spinner,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTablePagination,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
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
    const [pageIndex, setPageIndex] = useState<number>(0);
    const [pageSize, setPageSize] = useState<number>(10);

    const filtered = notifications.filter(n => {
        if (filterType !== 'ALL' && n.type !== filterType) return false;
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            return n.title.toLowerCase().includes(q) || n.message.toLowerCase().includes(q);
        }
        return true;
    });

    const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
    const safePageIndex = Math.min(pageIndex, pageCount - 1);
    const pagedItems = filtered.slice(safePageIndex * pageSize, (safePageIndex + 1) * pageSize);

    const markAllLabel = t('opsMissions.notifications.markAll', {count: unreadCount});

    return (
        <OperationsPage permission={null} activeResource="notifications">
            <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 bg-transparent">
                    <label className="relative flex min-w-[12.5rem] max-w-sm flex-1 items-center">
                        <span className="sr-only">{t('opsMissions.notifications.searchLabel')}</span>
                        <Search size={15} className="pointer-events-none absolute left-3 text-slate-400" aria-hidden="true"/>
                        <input
                            id="ops-notif-search"
                            type="search"
                            placeholder={t('opsMissions.notifications.searchPlaceholder')}
                            aria-label={t('opsMissions.notifications.searchLabel')}
                            value={searchQuery}
                            onChange={e => {
                                setSearchQuery(e.target.value);
                                setPageIndex(0);
                            }}
                            className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] pl-9 pr-3 text-[0.8125rem] text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                        />
                    </label>
                    <label className="inline-flex items-center">
                        <span className="sr-only">{t('opsMissions.notifications.col.type')}</span>
                        <select
                            id="ops-notif-type"
                            aria-label={t('opsMissions.notifications.col.type')}
                            value={filterType}
                            onChange={e => {
                                setFilterType(e.target.value);
                                setPageIndex(0);
                            }}
                            className="h-9 rounded-control border-0 bg-slate-900/[0.04] px-3 text-xs font-medium text-foreground outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                        >
                            {['ALL', 'ALERT', 'WARNING', 'INFO', 'SUCCESS'].map(id => (
                                <option key={id} value={id}>
                                    {id === 'ALL'
                                        ? `${t('opsMissions.notifications.col.type')}: ${t(`opsMissions.notifications.filter.${id}`)}`
                                        : t(`opsMissions.notifications.filter.${id}`)}
                                </option>
                            ))}
                        </select>
                    </label>
                    <div className="ml-auto flex items-center gap-2">
                        <UserNotificationPreferencesCard variant="button"/>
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

                <SystemTable
                    label={t('opsMissions.notifications.title')}
                    minWidthClass="min-w-[47.5rem]"
                    footer={
                        !loading && filtered.length > 0 ? (
                            <SystemTablePagination
                                pageIndex={safePageIndex}
                                pageCount={pageCount}
                                pageSize={pageSize}
                                totalCount={filtered.length}
                                visibleCount={pagedItems.length}
                                onPageChange={setPageIndex}
                                onPageSizeChange={size => {
                                    setPageSize(size);
                                    setPageIndex(0);
                                }}
                                labels={{
                                    showing: t('console.table.showing'),
                                    rowsPerPage: t('console.table.rowsPerPage'),
                                    previous: t('console.table.previous'),
                                    next: t('console.table.next'),
                                }}
                            />
                        ) : undefined
                    }
                >
                    <SystemTableHead>
                        <tr>
                            {(['type', 'title', 'message', 'time', 'status'] as const).map(col => (
                                <SystemTableTh
                                    key={col}
                                    align={col === 'type' ? 'center' : col === 'status' ? 'right' : 'left'}
                                    className={col === 'type' ? 'w-14' : col === 'status' ? 'w-16' : undefined}
                                >
                                    {t(`opsMissions.notifications.col.${col}`)}
                                </SystemTableTh>
                            ))}
                        </tr>
                    </SystemTableHead>
                    <SystemTableBody>
                        {loading ? (
                            <tr>
                                <SystemTableTd colSpan={5} align="center" className="px-4 py-10">
                                    <Spinner size="sm" label={t('opsMissions.notifications.loading')}/>
                                </SystemTableTd>
                            </tr>
                        ) : !error && filtered.length === 0 ? (
                            <tr>
                                <SystemTableTd colSpan={5} align="center" className="px-4 py-12">
                                    <Bell size={30} className="mx-auto mb-2 text-slate-300" aria-hidden="true"/>
                                    <p className="m-0 font-bold text-slate-600">{t('opsMissions.notifications.emptyTitle')}</p>
                                </SystemTableTd>
                            </tr>
                        ) : (
                            pagedItems.map(item => {
                                const tone = typeTone[item.type] ?? typeTone.INFO;
                                const Icon = tone.icon;
                                const typeText = t(`opsMissions.notifications.filter.${item.type}`);
                                const targetHref = resolveNotificationClickHref('operations', item);
                                return (
                                    <SystemTableRow key={item.id}>
                                        <SystemTableTd align="center">
                                            <span
                                                title={typeText}
                                                aria-label={typeText}
                                                className={`inline-flex h-7 w-7 items-center justify-center rounded-control border ${tone.cls}`}
                                            >
                                                <Icon size={14} aria-hidden="true"/>
                                            </span>
                                        </SystemTableTd>
                                        <SystemTableTd className={`text-[0.8125rem] ${item.isRead ? 'font-medium text-foreground/80' : 'font-semibold text-foreground'}`}>
                                            <span className="inline-flex items-center gap-2">
                                                {!item.isRead && (
                                                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true"/>
                                                )}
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
                                            </span>
                                        </SystemTableTd>
                                        <SystemTableTd className="max-w-[28.75rem] truncate text-slate-600" title={item.message}>
                                            {item.message}
                                        </SystemTableTd>
                                        <SystemTableTd className="whitespace-nowrap tabular-nums text-slate-500">
                                            {formatDate(item.createdAt, {dateStyle: 'short', timeStyle: 'short'})}
                                        </SystemTableTd>
                                        <SystemTableTd align="right" className="whitespace-nowrap">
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
                                                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border-0 bg-slate-900/[0.04] text-primary transition-colors hover:bg-primary hover:text-white disabled:opacity-50"
                                                >
                                                    <Check size={14} aria-hidden="true"/>
                                                </button>
                                            )}
                                        </SystemTableTd>
                                    </SystemTableRow>
                                );
                            })
                        )}
                    </SystemTableBody>
                </SystemTable>
            </div>
        </OperationsPage>
    );
}
