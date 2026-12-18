'use client';

import {useState} from 'react';
import {Inbox, Mail, Search, Zap} from 'lucide-react';
import {Pagination} from '@/components/data/Pagination';
import {QueryState} from '@/components/data/WorkspaceState';
import {SupportInboxSidebarPane, type SupportStatusTab} from '@/components/support/SupportInboxSidebarPane';
import {SupportQuickRepliesDrawer} from '@/components/support/SupportQuickRepliesDrawer';
import {SupportThreadConversationPane} from '@/components/support/SupportThreadConversationPane';
import {
    useAdminSupportRealtime,
    useSupportQuickReplies,
    useSupportSummary,
    useSupportThreads,
} from '@/hooks/useAdminSupport';
import {useDebouncedValue} from '@/hooks/useDebouncedValue';
import {cn} from '@/lib/utils';
import {useAuth} from '@/providers/AuthContext';
import {formatSupportTime, SUPPORT_STATUS_META} from '@/utils/support-format';

const STATUS_TABS: readonly {id: SupportStatusTab; label: string}[] = [
    {id: 'ALL', label: 'Tất cả'},
    {id: 'UNREAD', label: 'Chưa đọc'},
    {id: 'OPEN', label: 'Chờ'},
    {id: 'RESOLVED', label: 'Xong'},
];

function initialsOf(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    return (parts[0] ?? 'KH').slice(0, 2).toUpperCase();
}

export function SupportInboxWorkspace() {
    const {can, permissionsReady} = useAuth();
    const allowed = permissionsReady && can('SUPPORT_MANAGE');
    const [statusTab, setStatusTab] = useState<SupportStatusTab>('ALL');
    const [topic, setTopic] = useState<string>('');
    const [search, setSearch] = useState<string>('');
    const [page, setPage] = useState<number>(0);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

    const {wsConnected, typingByThread, notifyAdminTyping} = useAdminSupportRealtime(allowed);
    const summaryQuery = useSupportSummary(allowed);
    const debouncedSearch = useDebouncedValue(search, 250);
    const threadsQuery = useSupportThreads({
        status: statusTab === 'ALL' || statusTab === 'UNREAD' ? '' : statusTab,
        unreadOnly: statusTab === 'UNREAD',
        topic: topic || undefined,
        q: debouncedSearch.trim() || undefined,
        page,
        size: 20,
    }, allowed);
    const quickRepliesQuery = useSupportQuickReplies(allowed);

    const summary = summaryQuery.data;
    const threads = threadsQuery.data?.content ?? [];
    const activeThread = threads.find(item => item.id === selectedId) ?? threads[0] ?? null;
    const activeThreadId = activeThread?.id ?? null;
    const unreadThreads = summary?.unreadThreads ?? 0;
    const totalThreads = summary?.totalThreads ?? threadsQuery.data?.totalElements ?? 0;

    return (
        <div
            data-full-bleed="true"
            className="flex min-h-[calc(100dvh-3.5rem)] lg:h-[calc(100dvh-3.5rem)] w-full flex-col lg:flex-row overflow-hidden bg-white"
        >
            <section className="flex w-full shrink-0 flex-col border-b border-border bg-white lg:w-[18.75rem] xl:w-[19.75rem] lg:border-r lg:border-b-0">
                <div className="flex items-center gap-1.5 px-3 pt-3 pb-2">
                    <label className="relative flex-1">
                        <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"/>
                        <input
                            type="search"
                            value={search}
                            onChange={e => { setSearch(e.target.value); setPage(0); }}
                            placeholder="Tìm mã SUP, họ tên, SĐT/email..."
                            className="h-8 w-full rounded-control border-0 bg-slate-900/[0.04] pl-8 pr-2.5 text-xs text-foreground placeholder:text-slate-400 transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15 focus:outline-none"
                        />
                    </label>
                    <span
                        title={wsConnected ? 'Trực tuyến · Cập nhật tức thì' : 'Đang đồng bộ dự phòng'}
                        aria-label={wsConnected ? 'Trực tuyến' : 'Đang đồng bộ'}
                        className="inline-flex h-8 w-6 shrink-0 items-center justify-center"
                    >
                        <span className={cn('h-2 w-2 rounded-full', wsConnected ? 'bg-primary' : 'bg-amber-500')}/>
                    </span>
                    <button
                        type="button"
                        onClick={() => setDrawerOpen(true)}
                        aria-label="Quản lý mẫu trả lời nhanh"
                        title="Quản lý mẫu trả lời nhanh"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground cursor-pointer"
                    >
                        <Zap size={14} aria-hidden="true"/>
                    </button>
                </div>

                <div
                    className="flex flex-nowrap items-center justify-between gap-0.5 overflow-x-auto border-b border-border px-2 pb-2"
                    role="tablist"
                    aria-label="Bộ lọc trạng thái hội thoại"
                >
                    {STATUS_TABS.map(tab => {
                        const active = statusTab === tab.id;
                        const count = tab.id === 'ALL' ? totalThreads : tab.id === 'UNREAD' ? unreadThreads : 0;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => { setStatusTab(tab.id); setPage(0); }}
                                className={cn(
                                    'inline-flex h-7 shrink-0 items-center gap-1 rounded-control px-2 text-[0.7188rem] font-semibold transition-colors cursor-pointer',
                                    active
                                        ? 'bg-rose-50 text-primary'
                                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800',
                                )}
                            >
                                <span>{tab.label}</span>
                                {count > 0 && (
                                    <span className={cn(
                                        'text-[0.6562rem] font-bold tabular-nums',
                                        tab.id === 'UNREAD' ? 'rounded-full bg-primary px-1.5 text-white' : 'text-slate-400',
                                    )}>
                                        {count}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                <div className="flex-1 overflow-y-auto">
                    <QueryState query={threadsQuery}>
                        {threads.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2 px-5 py-16 text-center">
                                <Inbox size={24} className="text-slate-300"/>
                                <p className="m-0 text-xs font-semibold text-slate-600">Không có hội thoại nào</p>
                            </div>
                        ) : (
                            <ul className="m-0 list-none divide-y divide-slate-100 p-0">
                                {threads.map(item => {
                                    const selected = item.id === activeThreadId;
                                    const unread = item.unreadForAdmin > 0;
                                    const typingName = typingByThread[item.id];
                                    return (
                                        <li key={item.id}>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedId(item.id)}
                                                className={cn(
                                                    'flex w-full items-start gap-2.5 border-l-2 px-3 py-2.5 text-left transition-colors cursor-pointer',
                                                    selected
                                                        ? 'border-l-primary bg-rose-50/45'
                                                        : unread
                                                            ? 'border-l-rose-300 bg-rose-50/20 hover:bg-slate-50'
                                                            : 'border-l-transparent hover:bg-slate-50',
                                                )}
                                            >
                                                <span className={cn(
                                                    'mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[0.6875rem] font-bold',
                                                    selected ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600',
                                                )}>
                                                    {initialsOf(item.fullName)}
                                                </span>
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <strong className="truncate text-[0.8125rem] font-semibold text-slate-900">
                                                            {item.fullName}
                                                        </strong>
                                                        <span className="shrink-0 text-[0.6562rem] tabular-nums text-slate-400">
                                                            {formatSupportTime(item.updatedAt)}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-2">
                                                        {typingName ? (
                                                            <p className="m-0 truncate text-[0.7188rem] font-semibold text-primary">
                                                                Đang nhập...
                                                            </p>
                                                        ) : (
                                                            <p className={cn(
                                                                'm-0 truncate text-[0.7188rem]',
                                                                unread ? 'font-semibold text-slate-800' : 'text-slate-500',
                                                            )}>
                                                                {item.lastSenderRole === 'ADMIN' ? 'Bạn: ' : ''}
                                                                {item.lastMessagePreview || item.code}
                                                            </p>
                                                        )}
                                                        {unread ? (
                                                            <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[0.625rem] font-bold text-white tabular-nums">
                                                                {item.unreadForAdmin}
                                                            </span>
                                                        ) : (
                                                            <span className={cn(
                                                                'shrink-0 rounded-badge px-1.5 py-0.5 text-[0.625rem] font-medium ring-1 ring-inset',
                                                                SUPPORT_STATUS_META[item.status].badgeClass,
                                                            )}>
                                                                {SUPPORT_STATUS_META[item.status].label}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </QueryState>
                </div>

                {(threadsQuery.data?.totalPages ?? 0) > 1 && threadsQuery.data && (
                    <div className="border-t border-slate-100 p-2">
                        <Pagination
                            page={page}
                            totalPages={threadsQuery.data.totalPages}
                            total={threadsQuery.data.totalElements}
                            onChange={setPage}
                        />
                    </div>
                )}
            </section>

            <div className="flex min-w-0 flex-1 flex-col bg-slate-50/50">
                {activeThreadId !== null ? (
                    <SupportThreadConversationPane
                        key={activeThreadId}
                        threadId={activeThreadId}
                        quickReplies={quickRepliesQuery.data ?? []}
                        visitorTypingName={typingByThread[activeThreadId]}
                        onAdminTyping={typing => notifyAdminTyping(activeThreadId, typing)}
                        onOpenQuickReplies={() => setDrawerOpen(true)}
                        onDeleted={() => setSelectedId(null)}
                    />
                ) : (
                    <section className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                        <div className="flex flex-col items-center gap-2 rounded-panel border border-slate-200/80 bg-white px-7 py-5 shadow-2xs">
                            <Mail size={20} className="text-slate-400"/>
                            <p className="m-0 text-xs font-medium text-slate-600">Chọn một hội thoại để bắt đầu.</p>
                        </div>
                    </section>
                )}
            </div>

            <SupportInboxSidebarPane
                statusTab={statusTab}
                onStatusTabChange={tab => { setStatusTab(tab); setPage(0); }}
                topic={topic}
                onTopicChange={next => { setTopic(next); setPage(0); }}
                summary={summary}
                activeThread={activeThread}
                quickReplies={quickRepliesQuery.data ?? []}
                onOpenQuickReplies={() => setDrawerOpen(true)}
            />

            <SupportQuickRepliesDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)}/>
        </div>
    );
}
