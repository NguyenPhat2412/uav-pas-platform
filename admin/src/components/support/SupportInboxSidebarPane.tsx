'use client';

import {useState} from 'react';
import {Building2, CheckCircle2, Clock, Mail, MessageSquare, Phone, SlidersHorizontal, User, Zap} from 'lucide-react';
import {cn} from '@/lib/utils';
import type {
    SupportAdminSummary,
    SupportQuickReply,
    SupportThread,
    SupportThreadStatus,
} from '@/types/support.types';
import {
    formatSupportSource,
    formatSupportTime,
    formatSupportTopic,
    resolveContactHref,
    SUPPORT_STATUS_META,
    SUPPORT_TOPIC_OPTIONS,
} from '@/utils/support-format';

export type SupportStatusTab = 'ALL' | 'UNREAD' | SupportThreadStatus;

interface SupportInboxSidebarPaneProps {
    statusTab: SupportStatusTab;
    onStatusTabChange: (tab: SupportStatusTab) => void;
    topic: string;
    onTopicChange: (topic: string) => void;
    summary?: SupportAdminSummary;
    activeThread: SupportThread | null;
    quickReplies: readonly SupportQuickReply[];
    onOpenQuickReplies: () => void;
}

export function SupportInboxSidebarPane({
    statusTab,
    onStatusTabChange,
    topic,
    onTopicChange,
    summary,
    activeThread,
    quickReplies,
    onOpenQuickReplies,
}: SupportInboxSidebarPaneProps) {
    const [paneTab, setPaneTab] = useState<'filter' | 'info'>('filter');
    const contactLink = activeThread ? resolveContactHref(activeThread.contactInfo) : null;

    const quickFilters: readonly {id: SupportStatusTab; label: string; count?: number; icon: typeof Clock}[] = [
        {id: 'UNREAD', label: 'Chưa đọc', count: summary?.unreadThreads, icon: MessageSquare},
        {id: 'OPEN', label: 'Chờ xử lý', count: summary?.openThreads, icon: Clock},
        {id: 'IN_PROGRESS', label: 'Đang xử lý', count: summary?.inProgressThreads, icon: SlidersHorizontal},
        {id: 'RESOLVED', label: 'Đã hoàn tất', count: summary?.resolvedThreads, icon: CheckCircle2},
    ];

    return (
        <aside className="hidden xl:flex xl:w-[18.25rem] shrink-0 flex-col border-l border-border bg-white">
            <div className="grid grid-cols-2 border-b border-border px-2">
                <button
                    type="button"
                    onClick={() => setPaneTab('filter')}
                    className={cn(
                        'inline-flex h-11 items-center justify-center gap-1.5 border-b-2 text-xs font-semibold transition-colors cursor-pointer',
                        paneTab === 'filter'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-slate-500 hover:text-slate-800',
                    )}
                >
                    <SlidersHorizontal size={14} aria-hidden="true"/>
                    <span>Bộ lọc</span>
                </button>
                <button
                    type="button"
                    onClick={() => setPaneTab('info')}
                    className={cn(
                        'inline-flex h-11 items-center justify-center gap-1.5 border-b-2 text-xs font-semibold transition-colors cursor-pointer',
                        paneTab === 'info'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-slate-500 hover:text-slate-800',
                    )}
                >
                    <User size={14} aria-hidden="true"/>
                    <span>Thông tin</span>
                </button>
            </div>

            {paneTab === 'filter' ? (
                <div className="flex-1 space-y-5 overflow-y-auto p-4">
                    <section className="space-y-2">
                        <h3 className="m-0 text-xs font-semibold text-slate-700">Bộ lọc hội thoại</h3>
                        <div className="grid grid-cols-2 gap-1.5">
                            {quickFilters.map(item => {
                                const Icon = item.icon;
                                const active = statusTab === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => onStatusTabChange(active ? 'ALL' : item.id)}
                                        className={cn(
                                            'flex items-center justify-between gap-1.5 rounded-control border px-2.5 py-2 text-left text-[0.7188rem] font-medium transition-colors cursor-pointer',
                                            active
                                                ? 'border-primary bg-rose-50/70 text-primary'
                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                                        )}
                                    >
                                        <span className="inline-flex min-w-0 items-center gap-1.5">
                                            <Icon size={13} className="shrink-0" aria-hidden="true"/>
                                            <span className="truncate">{item.label}</span>
                                        </span>
                                        {typeof item.count === 'number' && (
                                            <span className="shrink-0 text-[0.6875rem] font-bold tabular-nums text-slate-400">
                                                {item.count}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    <section className="space-y-1.5">
                        <label htmlFor="support-topic-filter" className="block text-xs font-semibold text-slate-700">
                            Chủ đề hỗ trợ
                        </label>
                        <select
                            id="support-topic-filter"
                            aria-label="Lọc theo chủ đề hỗ trợ"
                            value={topic}
                            onChange={e => onTopicChange(e.target.value)}
                            className="h-9 w-full rounded-control border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-primary focus:outline-none"
                        >
                            <option value="">Tất cả chủ đề</option>
                            {SUPPORT_TOPIC_OPTIONS.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </section>

                    <section className="space-y-2 border-t border-slate-100 pt-4">
                        <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                                <Zap size={13} className="text-primary" aria-hidden="true"/>
                                Mẫu trả lời nhanh
                            </span>
                            <span className="text-[0.6875rem] font-semibold tabular-nums text-slate-400">
                                {quickReplies.length} mẫu
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={onOpenQuickReplies}
                            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-control border border-slate-200 bg-slate-50/70 px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-primary hover:bg-white hover:text-primary cursor-pointer"
                        >
                            <Zap size={13} aria-hidden="true"/>
                            <span>Quản lý mẫu trả lời</span>
                        </button>
                    </section>
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto p-4">
                    {activeThread ? (
                        <dl className="m-0 space-y-3 text-xs">
                            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                                    {activeThread.fullName.trim().slice(0, 2).toUpperCase()}
                                </span>
                                <div className="min-w-0">
                                    <div className="truncate font-bold text-slate-900">{activeThread.fullName}</div>
                                    <div className="text-[0.6875rem] text-slate-400">{activeThread.code}</div>
                                </div>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <dt className="text-slate-500">Trạng thái</dt>
                                <dd className="m-0">
                                    <span className={cn('rounded-badge px-2 py-0.5 text-[0.6875rem] font-semibold ring-1 ring-inset', SUPPORT_STATUS_META[activeThread.status].badgeClass)}>
                                        {SUPPORT_STATUS_META[activeThread.status].label}
                                    </span>
                                </dd>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <dt className="text-slate-500">Liên hệ</dt>
                                <dd className="m-0 min-w-0 truncate font-medium text-slate-800">
                                    {contactLink ? (
                                        <a href={contactLink.href} className="inline-flex items-center gap-1 text-primary hover:underline">
                                            {contactLink.isEmail ? <Mail size={12}/> : <Phone size={12}/>}
                                            <span className="truncate">{activeThread.contactInfo}</span>
                                        </a>
                                    ) : activeThread.contactInfo}
                                </dd>
                            </div>
                            {activeThread.organization && (
                                <div className="flex items-center justify-between gap-2">
                                    <dt className="text-slate-500">Đơn vị</dt>
                                    <dd className="m-0 inline-flex min-w-0 items-center gap-1 font-medium text-slate-800">
                                        <Building2 size={12} className="shrink-0 text-slate-400"/>
                                        <span className="truncate">{activeThread.organization}</span>
                                    </dd>
                                </div>
                            )}
                            <div className="flex items-center justify-between gap-2">
                                <dt className="text-slate-500">Chủ đề</dt>
                                <dd className="m-0 font-medium text-slate-800">{formatSupportTopic(activeThread.topic)}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <dt className="text-slate-500">Nguồn</dt>
                                <dd className="m-0 font-medium text-slate-800">{formatSupportSource(activeThread.source)}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <dt className="text-slate-500">Cập nhật</dt>
                                <dd className="m-0 tabular-nums text-slate-600">{formatSupportTime(activeThread.updatedAt)}</dd>
                            </div>
                        </dl>
                    ) : (
                        <p className="py-10 text-center text-xs text-slate-400">
                            Chọn một hội thoại để xem thông tin khách hàng.
                        </p>
                    )}
                </div>
            )}
        </aside>
    );
}
