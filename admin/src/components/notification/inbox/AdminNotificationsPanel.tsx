'use client';

import Link from 'next/link';
import {useRef, useState, type FormEvent} from 'react';
import {Check, CheckCheck, Mail, MailOpen, Search, Send, SlidersHorizontal, X} from 'lucide-react';
import {UserNotificationPreferencesCard} from '@/components/notification/policy/UserNotificationPreferencesCard';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {
    Alert,
    Button,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {ErrorNotice, QueryState} from '@/components/data/WorkspaceState';
import {Pagination} from '@/components/data/Pagination';
import {resolvePortalHref} from '@/utils/auth-entry';
import {cn} from '@/lib/utils';
import {useDialogFocusTrap} from '@/hooks/useDialogFocusTrap';
import {useDebouncedValue} from '@/hooks/useDebouncedValue';
import {useNotificationPage, useNotificationReadActions, useRecipientSearch, useSendNotification} from '@/hooks/useNotifications';
import {
    canSubmitSendNotification,
    emptySendNotificationDraft,
    notificationFieldErrors,
    toSendNotificationPayload,
} from '@/forms/notification-form';
import {RequiredMark} from '@/components/shared/RequiredMark';
import {FilterSelect} from '@/components/shared/FilterSelect';
import {notificationTypes, type NotificationRecord, type NotificationType} from '@/types/notification.types';

const PAGE_SIZE = 20;

const typeTone: Record<NotificationType, string> = {
    MISSION_ASSIGNED: 'bg-slate-100 text-slate-800 ring-slate-300',
    MISSION_STATUS_CHANGED: 'bg-slate-100 text-slate-800 ring-slate-200',
    SAR_TARGET_FOUND: 'bg-uav-red-light text-primary ring-primary/25',
    QUOTA_WARNING: 'bg-uav-red-light text-primary ring-primary/25',
    PAYMENT: 'bg-slate-900 text-white ring-slate-900',
    SYSTEM: 'bg-slate-100 text-slate-700 ring-slate-200',
};

/** Where a notification's reference opens; unknown reference types are shown as text only. */
function referenceHref(n: NotificationRecord) {
    if (n.referenceType === 'SUPPORT') return '/admin/support';
    if (!n.referenceId) return null;
    switch (n.referenceType) {
        case 'MISSION':
            return `/operations/missions/${n.referenceId}`;
        case 'INVOICE':
            return '/admin/billing/invoices';
        case 'USER':
            return `/admin/users/${n.referenceId}`;
        case 'SUPPORT':
            return '/admin/support';
        default:
            return null;
    }
}

export function AdminNotificationsPanel() {
    const {can} = useAuth();
    const {t, formatDate} = useI18n();
    const [page, setPage] = useState(0);
    const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all');
    const [type, setType] = useState<NotificationType | ''>('');
    const [search, setSearch] = useState('');
    const [composing, setComposing] = useState(false);
    const [notice, setNotice] = useState('');
    const query = useNotificationPage(page, PAGE_SIZE);
    const {markOne, markAll} = useNotificationReadActions();

    const term = search.trim().toLowerCase();
    const rows = (query.data?.content ?? []).filter(n =>
        (readFilter === 'all' || (readFilter === 'unread' ? !n.isRead : n.isRead))
        && (!type || n.type === type)
        && (!term || `${n.title} ${n.content}`.toLowerCase().includes(term)));
    const unreadOnPage = (query.data?.content ?? []).filter(n => !n.isRead).length;
    const typeLabel = (value: NotificationType | null) => t(`admin.notifications.types.${value ?? 'SYSTEM'}`);

    return <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
            <FilterSelect label={t('admin.notifications.col.status')} value={readFilter} onChange={setReadFilter}
                          options={(['all', 'unread', 'read'] as const).map(value => ({
                              value, label: t(`admin.notifications.filter.${value}`),
                              count: value === 'unread' && unreadOnPage > 0 ? unreadOnPage : undefined,
                          }))}/>
            <label className="relative">
                <span className="sr-only">{t('admin.notifications.search')}</span>
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true"/>
                <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={t('admin.notifications.search')}
                       className="h-9 w-60 rounded-control border-0 bg-slate-900/[0.04] pl-9 pr-3 text-[0.8125rem] text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"/>
            </label>
            <FilterSelect<NotificationType | ''> label={t('admin.notifications.type')} value={type} onChange={setType}
                                                 options={[{value: '', label: t('admin.notifications.allTypes')},
                                                     ...notificationTypes.map(value => ({value, label: typeLabel(value)}))]}/>
            <div className="ml-auto flex items-center gap-2">
                <UserNotificationPreferencesCard variant="button"/>
                <Link href="/admin/notifications/modules"
                      title={t('notificationCenter.openModulesBtn')}
                      aria-label={t('notificationCenter.openModulesBtn')}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors duration-150 hover:bg-slate-900/[0.05] hover:text-foreground">
                    <SlidersHorizontal size={15} aria-hidden="true"/>
                </Link>
                <button type="button"
                        title={t('admin.notifications.markAll')}
                        aria-label={t('admin.notifications.markAll')}
                        disabled={markAll.isPending || !unreadOnPage}
                        onClick={() => markAll.mutate()}
                        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors duration-150 hover:bg-slate-900/[0.05] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50">
                    <CheckCheck size={16} aria-hidden="true"/>
                </button>
                {can('USER_MANAGE') && (
                    <button type="button"
                            title={t('admin.notifications.send')}
                            aria-label={t('admin.notifications.send')}
                            onClick={() => setComposing(true)}
                            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-control bg-primary text-white transition-colors duration-150 hover:bg-primary/90">
                        <Send size={15} aria-hidden="true"/>
                    </button>
                )}
            </div>
        </div>

        {notice && <Alert variant="success">{notice}</Alert>}
        <ErrorNotice error={markOne.error || markAll.error}/>

        <section className="overflow-hidden bg-transparent">
            <QueryState query={query}>{query.data && (
                <SystemTable
                    label={t('admin.notifications.table')}
                    tabIndex={0}
                    minWidthClass="min-w-[51.25rem]"
                    isEmpty={!rows.length}
                    empty={
                        <div className="px-6 py-12 text-center">
                            <MailOpen size={28} className="mx-auto text-slate-300" aria-hidden="true"/>
                            <p className="mt-3 font-semibold text-slate-700">{t(query.data.totalElements ? 'admin.notifications.noMatch' : 'admin.notifications.empty')}</p>
                        </div>
                    }
                    footer={<Pagination page={page} totalPages={query.data.totalPages} total={query.data.totalElements} onChange={setPage}/>}
                >
                    <SystemTableHead>
                        <tr>
                            <SystemTableTh align="center" className="w-14">{t('admin.notifications.col.status')}</SystemTableTh>
                            <SystemTableTh>{t('admin.notifications.col.content')}</SystemTableTh>
                            <SystemTableTh className="w-40">{t('admin.notifications.col.type')}</SystemTableTh>
                            <SystemTableTh className="w-36">{t('admin.notifications.col.reference')}</SystemTableTh>
                            <SystemTableTh className="w-36">{t('admin.notifications.col.time')}</SystemTableTh>
                            <SystemTableTh align="right" className="w-16">{t('admin.notifications.col.actions')}</SystemTableTh>
                        </tr>
                    </SystemTableHead>
                    <SystemTableBody>
                        {rows.map(n => {
                            const href = referenceHref(n);
                            const statusLabel = t(n.isRead ? 'admin.notifications.read' : 'admin.notifications.unread');
                            return (
                                <SystemTableRow key={n.id} className={cn(!n.isRead && 'bg-rose-50/40')}>
                                    <SystemTableTd align="center">
                                        <span title={statusLabel} aria-label={statusLabel}
                                              className={cn('inline-flex h-7 w-7 items-center justify-center rounded-control', n.isRead ? 'text-slate-400' : 'bg-uav-red-light text-primary')}>
                                            {n.isRead ? <MailOpen size={14} aria-hidden="true"/> : <Mail size={14} aria-hidden="true"/>}
                                        </span>
                                    </SystemTableTd>
                                    <SystemTableTd className="max-w-[26.25rem]">
                                        <strong className={cn('block truncate text-slate-900', !n.isRead && 'font-bold')}>{n.title}</strong>
                                        <span className="mt-0.5 block truncate text-xs text-slate-500" title={n.content}>{n.content}</span>
                                    </SystemTableTd>
                                    <SystemTableTd>
                                        <span className={cn('inline-flex rounded-badge px-2 py-0.5 text-xs font-semibold ring-1 ring-inset', typeTone[n.type ?? 'SYSTEM'])}>
                                            {typeLabel(n.type)}</span>
                                    </SystemTableTd>
                                    <SystemTableTd className="text-slate-600">{n.referenceType ? (href ? (
                                        href.startsWith('/admin')
                                            ? <Link href={href} className="font-semibold text-primary hover:underline">{n.referenceId != null ? `${n.referenceType} #${n.referenceId}` : n.referenceType}</Link>
                                            : <a href={resolvePortalHref(href)} className="font-semibold text-primary hover:underline">{n.referenceId != null ? `${n.referenceType} #${n.referenceId}` : n.referenceType}</a>
                                    ) : `${n.referenceType}${n.referenceId ? ` #${n.referenceId}` : ''}`) : '—'}</SystemTableTd>
                                    <SystemTableTd className="whitespace-nowrap tabular-nums text-slate-500">
                                        <time dateTime={n.createdAt}>{formatDate(n.createdAt, {dateStyle: 'short', timeStyle: 'short'})}</time>
                                    </SystemTableTd>
                                    <SystemTableTd align="right">{!n.isRead &&
                                        <button type="button" disabled={markOne.isPending} onClick={() => markOne.mutate(n.id)}
                                                title={t('admin.notifications.markRead')}
                                                aria-label={t('admin.notifications.markRead')}
                                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground disabled:opacity-50">
                                            <Check size={14} aria-hidden="true"/></button>}</SystemTableTd>
                                </SystemTableRow>
                            );
                        })}
                    </SystemTableBody>
                </SystemTable>
            )}</QueryState>
        </section>

        {composing && <SendDialog onClose={() => setComposing(false)} onSent={name => {
            setComposing(false);
            setNotice(t('admin.notifications.sent', {name}));
        }}/>}
    </div>;
}

function SendDialog({onClose, onSent}: { onClose: () => void; onSent: (name: string) => void }) {
    const {t} = useI18n();
    const dialogRef = useRef<HTMLFormElement | null>(null);
    const [keyword, setKeyword] = useState('');
    const debouncedKeyword = useDebouncedValue(keyword, 250);
    const [draft, setDraft] = useState(emptySendNotificationDraft);
    const users = useRecipientSearch(debouncedKeyword, !draft.recipient);
    const send = useSendNotification();
    const fieldErrors = notificationFieldErrors(send.error);
    useDialogFocusTrap(dialogRef, true, send.isPending ? undefined : onClose);
    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (send.isPending || !canSubmitSendNotification(draft)) return;
        try {
            const recipientName = draft.recipient?.name ?? '';
            await send.mutateAsync(toSendNotificationPayload(draft));
            onSent(recipientName);
        } catch {/* The error is shown in the dialog. */
        }
    };
    const field = 'mt-1 w-full rounded-control border border-border px-3 py-2 text-[0.8125rem] font-normal focus:border-primary focus:outline-none aria-[invalid=true]:border-danger';
    return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4" role="presentation"
                onMouseDown={e => e.target === e.currentTarget && !send.isPending && onClose()}>
        <form ref={dialogRef} noValidate role="dialog" aria-modal="true" aria-labelledby="send-notification-title" onSubmit={e => void submit(e)}
              className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-overlay bg-card p-6 shadow-2xl outline-none">
            <header className="flex items-center justify-between">
                <h2 id="send-notification-title" className="text-lg font-bold">{t('admin.notifications.sendTitle')}</h2>
                <button type="button" onClick={onClose} aria-label={t('admin.notifications.cancel')}
                        className="rounded-control p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18}/></button>
            </header>
            <div className="text-[0.8125rem] font-semibold text-slate-600">{t('admin.notifications.recipient')}<RequiredMark/>
                {draft.recipient ? <div className="mt-1 flex items-center justify-between rounded-panel bg-primary/10 px-3 py-2 text-primary">
                    <span>{draft.recipient.name}</span>
                    <button type="button" onClick={() => setDraft(prev => ({...prev, recipient: null}))} className="text-xs font-semibold hover:underline">
                        {t('admin.notifications.change')}</button>
                </div> : <>
                    <input autoFocus value={keyword} onChange={e => setKeyword(e.target.value)} className={field}
                           placeholder={t('admin.notifications.recipientSearch')} aria-label={t('admin.notifications.recipient')}/>
                    {users.data?.content.length ? <ul className="mt-1 max-h-48 overflow-y-auto rounded-panel border border-border">
                        {users.data.content.map(u => <li key={u.id}>
                            <button type="button" onClick={() => setDraft(prev => ({...prev, recipient: {id: u.id, name: u.fullName || u.username}}))}
                                    className="flex w-full justify-between px-3 py-2 text-left font-normal hover:bg-slate-50">
                                <span>{u.fullName || u.username}</span><small className="text-slate-400">@{u.username}</small>
                            </button>
                        </li>)}
                    </ul> : keyword.trim().length >= 2 && users.isFetched &&
                        <p className="mt-1 text-xs font-normal text-slate-500">{t('admin.notifications.noRecipient')}</p>}
                </>}
                {fieldErrors?.userId && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.userId}</span>}
            </div>
            <label className="text-[0.8125rem] font-semibold text-slate-600">{t('admin.notifications.type')}<RequiredMark/>
                <select value={draft.type} onChange={e => setDraft(prev => ({...prev, type: e.target.value as NotificationType}))} className={field}>
                    {notificationTypes.map(value => <option key={value} value={value}>{t(`admin.notifications.types.${value}`)}</option>)}
                </select></label>
            <label className="text-[0.8125rem] font-semibold text-slate-600">{t('admin.notifications.titleField')}<RequiredMark/>
                <input aria-required aria-invalid={Boolean(fieldErrors?.title)} value={draft.title} onChange={e => setDraft(prev => ({...prev, title: e.target.value}))} className={field}/>
                {fieldErrors?.title && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.title}</span>}</label>
            <label className="text-[0.8125rem] font-semibold text-slate-600">{t('admin.notifications.contentField')}<RequiredMark/>
                <textarea aria-required aria-invalid={Boolean(fieldErrors?.content || fieldErrors?.message)} rows={4} value={draft.content} onChange={e => setDraft(prev => ({...prev, content: e.target.value}))} className={field}/>
                {(fieldErrors?.content || fieldErrors?.message) && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors?.content || fieldErrors?.message}</span>}</label>
            {send.error && !fieldErrors && <ErrorNotice error={send.error}/>}
            <footer className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={onClose}>{t('admin.notifications.cancel')}</Button>
                <Button type="submit" disabled={!canSubmitSendNotification(draft) || send.isPending}>{t('admin.notifications.submit')}</Button>
            </footer>
        </form>
    </div>;
}
