'use client';

import {type FormEvent, type ReactNode, useState} from 'react';
import {Trash2} from 'lucide-react';
import {Drawer} from '@/components/data/Drawer';
import {Pagination} from '@/components/data/Pagination';
import {EmptyState, QueryState} from '@/components/data/WorkspaceState';
import {Button, SystemTable, SystemTableBody, SystemTableHead, SystemTableRow, SystemTableTd, SystemTableTh} from '@/components/ui';
import {FilterSelect} from '@/components/shared/FilterSelect';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import {useAssistantConversation, useAssistantConversations, useDeleteConversation} from '@/hooks/useAssistant';
import {type ConversationFilter} from '@/types/assistant.types';
import type {AssistantConversation, AssistantPortal} from '@/types/assistant.types';
import {ChatMessages} from '@/components/assistant/widget/ChatMessages';
import {cn} from '@/lib/utils';

const PORTALS: AssistantPortal[] = ['CUSTOMER', 'OPERATIONS', 'ADMIN'];
const PAGE_SIZE = 20;
const portalTone: Record<AssistantPortal, string> = {
    CUSTOMER: 'bg-uav-blue-light text-uav-blue',
    OPERATIONS: 'bg-amber-50 text-amber-700',
    ADMIN: 'bg-uav-red-light text-primary',
};

/** Admin review of stored assistant chats from all three portals: search, filter, read and delete. */
export function AssistantConversations({actions}: { actions?: ReactNode } = {}) {
    const {t, formatDate, formatNumber} = useI18n();
    const [draft, setDraft] = useState('');
    const [filter, setFilter] = useState<ConversationFilter>({portal: '', q: '', page: 0, size: PAGE_SIZE});
    const [openId, setOpenId] = useState<number | null>(null);
    const list = useAssistantConversations(filter);
    const search = (event: FormEvent) => {
        event.preventDefault();
        setFilter(f => ({...f, q: draft.trim(), page: 0}));
    };
    const filtered = !!filter.q || !!filter.portal;
    const when = (iso: string) => formatDate(iso, {dateStyle: 'short', timeStyle: 'short'});

    return <div className="min-w-0 overflow-hidden bg-transparent">
        <form onSubmit={search} aria-label={t('admin.assistantChats.filters')}
              className="flex flex-wrap items-end gap-2.5 pb-4">
            <label className="flex min-w-[13.75rem] max-w-sm flex-1 flex-col gap-1 text-xs font-semibold text-muted">{t('admin.assistantChats.search')}
                <input type="search" value={draft} onChange={e => setDraft(e.target.value)} placeholder={t('admin.assistantChats.searchPlaceholder')}
                       className="h-9 rounded-control border-0 bg-slate-900/[0.04] px-3 text-[0.8125rem] font-normal text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"/></label>
            <FilterSelect<AssistantPortal | ''> label={t('admin.assistantChats.portal')} value={filter.portal}
                                                onChange={portal => setFilter(f => ({...f, portal, page: 0}))}
                                                options={(['', ...PORTALS] as const).map(p => ({
                                                    value: p, label: t(p ? `admin.assistantChats.portals.${p}` : 'admin.assistantChats.allPortals'),
                                                }))}/>
            <Button type="submit" size="sm">{t('admin.assistantChats.apply')}</Button>
            {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
        </form>
        <QueryState query={list}>
            <SystemTable
                label={t('admin.assistantChats.table')}
                tabIndex={0}
                minWidthClass="min-w-[47.5rem]"
                maxHeightClass="max-h-[calc(100dvh-18.125rem)]"
                isEmpty={!list.data?.content.length}
                empty={<EmptyState title={t(filtered ? 'admin.assistantChats.noMatch' : 'admin.assistantChats.empty')}
                                   detail={filtered ? undefined : t('admin.assistantChats.emptyDetail')}/>}
                footer={list.data ? <Pagination page={filter.page} totalPages={list.data.totalPages} total={list.data.totalElements}
                                                onChange={page => setFilter(f => ({...f, page}))}/> : undefined}
            >
                <SystemTableHead>
                    <tr>
                        <SystemTableTh>{t('admin.assistantChats.col.user')}</SystemTableTh>
                        <SystemTableTh>{t('admin.assistantChats.col.portal')}</SystemTableTh>
                        <SystemTableTh>{t('admin.assistantChats.col.title')}</SystemTableTh>
                        <SystemTableTh align="right">{t('admin.assistantChats.col.messages')}</SystemTableTh>
                        <SystemTableTh align="right">{t('admin.assistantChats.col.tokens')}</SystemTableTh>
                        <SystemTableTh>{t('admin.assistantChats.col.updated')}</SystemTableTh>
                    </tr>
                </SystemTableHead>
                <SystemTableBody>
                    {(list.data?.content ?? []).map(c => (
                        <SystemTableRow key={c.id} className="cursor-pointer" onClick={() => setOpenId(c.id)}>
                            <SystemTableTd className="align-top text-foreground">
                                <span className="block font-semibold">{c.fullName || c.username}</span>
                                <span className="block text-xs text-slate-500">@{c.username}</span>
                            </SystemTableTd>
                            <SystemTableTd className="align-top"><PortalBadge portal={c.portal}/></SystemTableTd>
                            <SystemTableTd className="max-w-[22.5rem] align-top text-foreground">
                                <button type="button" onClick={e => {
                                    e.stopPropagation();
                                    setOpenId(c.id);
                                }} className="line-clamp-2 text-left font-medium text-foreground hover:text-primary hover:underline">{c.title}</button>
                            </SystemTableTd>
                            <SystemTableTd align="right" className="align-top tabular-nums text-foreground">{formatNumber(c.messageCount)}</SystemTableTd>
                            <SystemTableTd align="right" className="align-top tabular-nums text-foreground">{formatNumber(c.totalTokens)}</SystemTableTd>
                            <SystemTableTd className="whitespace-nowrap align-top tabular-nums text-slate-600">
                                <time dateTime={c.updatedAt}>{when(c.updatedAt)}</time>
                            </SystemTableTd>
                        </SystemTableRow>
                    ))}
                </SystemTableBody>
            </SystemTable>
        </QueryState>
        {openId != null && <ConversationDrawer id={openId} onClose={() => setOpenId(null)}/>}
    </div>;
}

function PortalBadge({portal}: { portal: AssistantPortal }) {
    const {t} = useI18n();
    return <span className={cn('inline-block whitespace-nowrap rounded-badge px-2 py-1 text-xs font-semibold', portalTone[portal])}>
        {t(`admin.assistantChats.portals.${portal}`)}</span>;
}

function ConversationDrawer({id, onClose}: { id: number; onClose: () => void }) {
    const {t, formatDate, formatNumber} = useI18n();
    const detail = useAssistantConversation(id);
    const remove = useDeleteConversation(id, {
        onSuccess: () => {
            toast.success(t('admin.assistantChats.deleted'));
            onClose();
        },
        onError: () => toast.error(t('admin.assistantChats.deleteFailed')),
    });
    const c: AssistantConversation | undefined = detail.data?.conversation;
    return <Drawer title={t('admin.assistantChats.detailTitle')} onClose={onClose} wide>
        <QueryState query={detail}>{c && detail.data && <div className="space-y-4 p-6">
            <dl className="m-0 grid grid-cols-2 gap-px border border-slate-200 bg-slate-200 text-sm sm:grid-cols-4">
                <Fact label={t('admin.assistantChats.col.user')} value={`${c.fullName || c.username} (@${c.username})`}/>
                <Fact label={t('admin.assistantChats.col.portal')} value={<PortalBadge portal={c.portal}/>}/>
                <Fact label={t('admin.assistantChats.col.messages')} value={formatNumber(c.messageCount)}/>
                <Fact label={t('admin.assistantChats.col.tokens')} value={formatNumber(c.totalTokens)}/>
            </dl>
            <p className="m-0 text-xs text-slate-500">{t('admin.assistantChats.started', {at: formatDate(c.createdAt, {dateStyle: 'medium', timeStyle: 'short'})})}</p>
            <section className="space-y-2.5 rounded-control bg-slate-50/60 p-3" aria-label={t('admin.assistantChats.transcript')}>
                <ChatMessages messages={detail.data.messages.map(m => ({
                    role: m.role,
                    content: m.content,
                    at: Date.parse(m.createdAt),
                    images: m.attachments.map(a => ({kind: a.kind, name: a.name, src: a.dataUrl, thumb: a.dataUrl})),
                    note: [m.model, m.latencyMs != null ? t('admin.assistantChats.latency', {ms: m.latencyMs}) : null].filter(Boolean).join(' · ') || undefined,
                }))}/>
            </section>
            <div className="flex justify-end border-t border-border pt-4">
                <Button type="button" variant="outline" size="sm" disabled={remove.isPending}
                        onClick={() => void (async () => {
                            if (await confirmDialog(t('admin.assistantChats.deleteConfirm'))) remove.mutate();
                        })()}>
                    <Trash2 size={14} aria-hidden="true"/>{t('admin.assistantChats.delete')}</Button>
            </div>
        </div>}</QueryState>
    </Drawer>;
}

function Fact({label, value}: { label: string; value: ReactNode }) {
    return <div className="bg-white px-3 py-2.5">
        <dt className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-500">{label}</dt>
        <dd className="m-0 mt-1 truncate font-semibold text-slate-900">{value}</dd>
    </div>;
}
