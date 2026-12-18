'use client';

import {useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent} from 'react';
import {Building2, CheckCircle2, Clock, Mail, Phone, RotateCcw, Send, Settings2, Trash2, User} from 'lucide-react';
import {ErrorNotice, QueryState} from '@/components/data/WorkspaceState';
import {SupportMessageStatusRow} from '@/components/support/SupportMessageStatusRow';
import {Button} from '@/components/ui';
import {personalizeQuickReply, useDeleteSupportThread, useReplySupportThread, useSupportThreadDetail, useUpdateSupportStatus} from '@/hooks/useAdminSupport';
import {useSupportOutbox} from '@/hooks/useSupportOutbox';
import {cn} from '@/lib/utils';
import {useAuth} from '@/providers/AuthContext';
import {confirmDialog} from '@/providers/ConfirmContext';
import {toast} from '@/providers/ToastContext';
import type {SupportQuickReply, SupportThreadStatus} from '@/types/support.types';
import {mergeMessagesWithOutbox, resolveSupportMessageReceipt} from '@/utils/message-status';
import {formatSupportSource, formatSupportTime, formatSupportTopic, prioritizeQuickReplies, resolveContactHref, SUPPORT_STATUS_META} from '@/utils/support-format';

interface SupportThreadConversationPaneProps {
    threadId: number;
    quickReplies: readonly SupportQuickReply[];
    visitorTypingName?: string;
    onAdminTyping?: (typing: boolean) => void;
    onOpenQuickReplies: () => void;
    onDeleted: () => void;
}

export function SupportThreadConversationPane({threadId, quickReplies, visitorTypingName, onAdminTyping, onOpenQuickReplies, onDeleted}: SupportThreadConversationPaneProps) {
    const {user} = useAuth();
    const detailQuery = useSupportThreadDetail(threadId);
    const replyMutation = useReplySupportThread();
    const statusMutation = useUpdateSupportStatus();
    const deleteMutation = useDeleteSupportThread();

    const [draft, setDraft] = useState('');
    const transcriptRef = useRef<HTMLDivElement>(null);
    const composerRef = useRef<HTMLTextAreaElement>(null);
    const stopTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const {outbox, enqueue, retry, clearScope} = useSupportOutbox(async (entry) => {
        await replyMutation.mutateAsync({id: Number(entry.scopeKey), content: entry.content, status: entry.requestedThreadStatus});
        if (entry.requestedThreadStatus === 'RESOLVED') toast.success('Đã gửi phản hồi & hoàn tất hội thoại.');
    });

    const thread = detailQuery.data?.thread;
    const messages = mergeMessagesWithOutbox(detailQuery.data?.messages ?? [], outbox, String(threadId));

    useEffect(() => {
        transcriptRef.current?.scrollTo({top: transcriptRef.current.scrollHeight, behavior: 'smooth'});
    }, [threadId, messages.length, visitorTypingName]);

    useEffect(() => () => {
        if (stopTypingTimerRef.current) clearTimeout(stopTypingTimerRef.current);
    }, []);

    const handleDraftChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
        const next = e.target.value;
        setDraft(next);
        if (!onAdminTyping) return;
        if (stopTypingTimerRef.current) clearTimeout(stopTypingTimerRef.current);
        if (next.trim().length > 0) {
            onAdminTyping(true);
            stopTypingTimerRef.current = setTimeout(() => onAdminTyping(false), 2600);
        } else {
            onAdminTyping(false);
        }
    };

    const sendMessage = (rawContent: string, nextStatus?: SupportThreadStatus, clearComposer = false) => {
        const trimmed = rawContent.trim();
        if (!trimmed || !thread) return;
        const status = nextStatus ?? (thread.status === 'OPEN' ? 'IN_PROGRESS' : thread.status);
        if (stopTypingTimerRef.current) clearTimeout(stopTypingTimerRef.current);
        onAdminTyping?.(false);
        if (clearComposer) setDraft('');
        enqueue({
            scopeKey: String(thread.id),
            senderRole: 'ADMIN',
            senderName: user?.fullName?.trim() || user?.username || 'Quản trị viên',
            content: trimmed,
            requestedThreadStatus: status,
        });
    };

    const handleStatusChange = async (status: SupportThreadStatus) => {
        if (!thread || statusMutation.isPending || thread.status === status) return;
        try {
            await statusMutation.mutateAsync({id: thread.id, status});
            toast.success(`Đã chuyển trạng thái sang "${SUPPORT_STATUS_META[status].label}".`);
        } catch {
            // Handled via ErrorNotice.
        }
    };

    const handleDeleteThread = async () => {
        if (!thread || deleteMutation.isPending) return;
        const ok = await confirmDialog({
            title: 'Xóa hội thoại hỗ trợ?',
            description: `Toàn bộ lịch sử trao đổi mã ${thread.code} của khách hàng "${thread.fullName}" sẽ bị xóa vĩnh viễn.`,
            confirmLabel: 'Xóa hội thoại',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await deleteMutation.mutateAsync(thread.id);
            clearScope(String(thread.id));
            toast.success(`Đã xóa hội thoại ${thread.code}.`);
            onDeleted();
        } catch {
            // Handled via ErrorNotice.
        }
    };

    const handleComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            void sendMessage(draft, undefined, true);
        }
    };

    const sortedQuickReplies = prioritizeQuickReplies(quickReplies, thread?.topic);
    const contactLink = thread ? resolveContactHref(thread.contactInfo) : null;

    return (
        <section className="flex h-full min-h-[32.5rem] flex-1 flex-col overflow-hidden bg-slate-50/40">
            <QueryState query={detailQuery}>
                {thread && <>
                    <header className="flex items-center justify-between gap-3 border-b border-border bg-white px-4 py-2.5">
                        <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-2">
                                <h2 className="m-0 truncate text-sm font-bold text-slate-900">{thread.fullName}</h2>
                                <span className="shrink-0 text-[0.6875rem] font-semibold text-slate-400">{thread.code}</span>
                                <span className={cn('shrink-0 rounded-badge px-1.5 py-0.5 text-[0.6562rem] font-semibold ring-1 ring-inset', SUPPORT_STATUS_META[thread.status].badgeClass)}>
                                    {SUPPORT_STATUS_META[thread.status].label}
                                </span>
                            </div>
                            <div className="flex items-center gap-2.5 truncate text-[0.7188rem] text-slate-500">
                                {thread.organization && (
                                    <span className="inline-flex shrink-0 items-center gap-1">
                                        <Building2 size={12} className="text-slate-400"/>{thread.organization}
                                    </span>
                                )}
                                {contactLink ? (
                                    <a href={contactLink.href} className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline">
                                        {contactLink.isEmail ? <Mail size={12}/> : <Phone size={12}/>}{thread.contactInfo}
                                    </a>
                                ) : (
                                    <span className="inline-flex shrink-0 items-center gap-1"><User size={12} className="text-slate-400"/>{thread.contactInfo}</span>
                                )}
                                <span className="truncate">{formatSupportTopic(thread.topic)} · {formatSupportSource(thread.source)}</span>
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                            {thread.status !== 'IN_PROGRESS' && (
                                <Button size="sm" variant="ghost" disabled={statusMutation.isPending}
                                        aria-label="Đang xử lý" title="Đang xử lý"
                                        className="h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                        onClick={() => void handleStatusChange('IN_PROGRESS')}>
                                    <Clock size={14} aria-hidden="true"/>
                                </Button>
                            )}
                            {thread.status !== 'RESOLVED' ? (
                                <Button size="sm" variant="ghost" disabled={statusMutation.isPending}
                                        aria-label="Hoàn tất" title="Hoàn tất"
                                        className="h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                        onClick={() => void handleStatusChange('RESOLVED')}>
                                    <CheckCircle2 size={14} aria-hidden="true"/>
                                </Button>
                            ) : (
                                <Button size="sm" variant="ghost" disabled={statusMutation.isPending}
                                        aria-label="Mở lại" title="Mở lại"
                                        className="h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                        onClick={() => void handleStatusChange('OPEN')}>
                                    <RotateCcw size={14} aria-hidden="true"/>
                                </Button>
                            )}
                            <button type="button" disabled={deleteMutation.isPending} onClick={() => void handleDeleteThread()}
                                    title="Xóa hội thoại" aria-label="Xóa hội thoại"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 hover:bg-rose-50 hover:text-danger disabled:opacity-50 cursor-pointer">
                                <Trash2 size={14}/>
                            </button>
                        </div>
                    </header>

                    <div ref={transcriptRef} className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                        {messages.length === 0 ? (
                            <p className="py-12 text-center text-xs text-slate-400">Chưa có tin nhắn nào trong hội thoại này.</p>
                        ) : messages.map((msg, idx) => {
                            const isAdmin = msg.senderRole === 'ADMIN';
                            const receipt = resolveSupportMessageReceipt(messages, idx, 'ADMIN');
                            return (
                                <div key={msg.clientKey ?? msg.id} className={cn('flex flex-col', isAdmin ? 'items-end' : 'items-start')}>
                                    <div className="mb-1 flex items-center gap-2 px-1 text-[0.6875rem] text-slate-400">
                                        <strong className={cn('font-semibold', isAdmin ? 'text-primary' : 'text-slate-600')}>{msg.senderName}</strong>
                                        <span>·</span>
                                        <time dateTime={msg.createdAt}>{formatSupportTime(msg.createdAt)}</time>
                                    </div>
                                    <div className={cn(
                                        'max-w-[85%] rounded-panel px-3.5 py-2.5 text-[0.8125rem] leading-relaxed whitespace-pre-wrap shadow-2xs transition-opacity',
                                        isAdmin ? 'rounded-tr-xs bg-primary text-primary-foreground' : 'rounded-tl-xs border border-slate-200 bg-white text-slate-800',
                                        msg.deliveryStatus === 'sending' && 'opacity-70',
                                    )}>
                                        {msg.content}
                                    </div>
                                    <SupportMessageStatusRow receipt={receipt} onRetry={msg.clientKey ? () => retry(msg.clientKey!) : undefined}/>
                                </div>
                            );
                        })}
                        {visitorTypingName && (
                            <div className="flex items-center gap-2 text-xs text-slate-500" role="status" aria-live="polite">
                                <span className="inline-flex items-center gap-1 rounded-panel border border-slate-200 bg-white px-3 py-2 shadow-2xs">
                                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary"/>
                                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:150ms]"/>
                                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:300ms]"/>
                                </span>
                                <span className="font-medium text-slate-600">{visitorTypingName} đang nhập tin nhắn...</span>
                            </div>
                        )}
                    </div>

                    {sortedQuickReplies.length > 0 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-200/70 bg-white px-4 py-2">
                            <button type="button" onClick={onOpenQuickReplies}
                                    aria-label="Quản lý mẫu" title="Quản lý mẫu"
                                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-slate-500 hover:bg-slate-100 hover:text-primary cursor-pointer">
                                <Settings2 size={13} aria-hidden="true"/>
                            </button>
                            {sortedQuickReplies.map(qr => {
                                const personalized = personalizeQuickReply(qr.content, thread.fullName);
                                const isTopicMatch = Boolean(qr.topic && qr.topic === thread.topic);
                                return (
                                    <div key={qr.id} className={cn(
                                        'inline-flex shrink-0 items-center overflow-hidden rounded-control border bg-white text-xs',
                                        isTopicMatch ? 'border-rose-300' : 'border-slate-200',
                                    )}>
                                        <button type="button" title={`Chèn vào khung soạn:\n${personalized}`}
                                                onClick={() => { setDraft(personalized); composerRef.current?.focus(); }}
                                                className="max-w-44 truncate px-2 py-1 font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 cursor-pointer">
                                            {qr.title}
                                        </button>
                                        <button type="button" title={`Gửi ngay lập tức:\n${personalized}`}
                                                onClick={() => sendMessage(personalized)}
                                                className="border-l border-slate-100 bg-rose-50/70 px-1.5 py-1 text-[0.6875rem] font-bold text-primary hover:bg-primary hover:text-white transition-colors cursor-pointer">
                                            ⚡ Gửi ngay
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    <footer className="space-y-2 border-t border-border bg-white px-4 py-3">
                        <ErrorNotice error={replyMutation.error || statusMutation.error || deleteMutation.error}/>
                        <textarea ref={composerRef} rows={2} value={draft} onChange={handleDraftChange} onKeyDown={handleComposerKeyDown}
                                  placeholder={`Nhập phản hồi tới ${thread.fullName}... (Enter để gửi, Shift+Enter xuống dòng)`}
                                  className="w-full resize-none rounded-control border border-slate-200 bg-slate-50/50 px-3 py-2 text-[0.8125rem] text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none"/>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                            <Button size="sm" variant="outline" disabled={!draft.trim()}
                                    leftIcon={<CheckCircle2 size={14}/>} onClick={() => sendMessage(draft, 'RESOLVED', true)}>
                                Gửi & Hoàn tất
                            </Button>
                            <Button size="sm" disabled={!draft.trim()}
                                    leftIcon={<Send size={14}/>} onClick={() => sendMessage(draft, undefined, true)}>
                                Gửi phản hồi
                            </Button>
                        </div>
                    </footer>
                </>}
            </QueryState>
        </section>
    );
}
