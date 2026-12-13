'use client';

import {useEffect, useRef, type FormEvent, type KeyboardEvent} from 'react';
import Image from 'next/image';
import {Loader2, RotateCcw, Send, ShieldCheck, X} from 'lucide-react';
import {cn} from '@/lib/utils';
import {PublicSupportStartForm} from '@/components/support/PublicSupportStartForm';
import {SupportMessageStatusRow} from '@/components/support/SupportMessageStatusRow';
import {ZaloBrandIcon} from '@/components/support/ZaloBrandIcon';
import {formatPhoneDisplay, toZaloChatUrl} from '@/utils/contact-format';
import {resolveSupportMessageReceipt} from '@/utils/message-status';
import type {
    PublicSupportThreadSession,
    SupportAdminTypingState,
    SupportQuickTopicOption,
    SupportStartDraft,
    SupportWidgetMode,
} from '@/types/support.types';

export interface PublicSupportChatPanelProps {
    mode?: SupportWidgetMode;
    hasSession: boolean;
    session: PublicSupportThreadSession | null | undefined;
    wsConnected: boolean;
    adminTyping: SupportAdminTypingState;
    isSessionLoading: boolean;
    isCreating: boolean;
    isSending?: boolean;
    errorText: string | null;
    quickTopics: readonly SupportQuickTopicOption[];
    followUpChips: readonly string[];
    startDraft: SupportStartDraft;
    replyDraft: string;
    zaloPhone?: string | null;
    onStartDraftChange: (patch: Partial<SupportStartDraft>) => void;
    onSelectTopicChip: (option: SupportQuickTopicOption) => void;
    onCreateSubmit: (event: FormEvent) => void;
    onReplyDraftChange: (value: string) => void;
    onSendReply: () => void;
    onRetryMessage?: (clientKey: string) => void;
    onResetSession: () => void;
    onClose: () => void;
}

function formatChatTime(iso: string): string {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('vi-VN', {hour: '2-digit', minute: '2-digit'});
}

export function PublicSupportChatPanel({
    mode = 'public',
    hasSession,
    session,
    wsConnected,
    adminTyping,
    isSessionLoading,
    isCreating,
    errorText,
    quickTopics,
    followUpChips,
    startDraft,
    replyDraft,
    zaloPhone,
    onStartDraftChange,
    onSelectTopicChip,
    onCreateSubmit,
    onReplyDraftChange,
    onSendReply,
    onRetryMessage,
    onResetSession,
    onClose,
}: PublicSupportChatPanelProps) {
    const scrollRef = useRef<HTMLDivElement>(null);
    const replyInputRef = useRef<HTMLInputElement>(null);
    const messageCount = session?.messages?.length ?? 0;
    const isAdminTyping = adminTyping.isTyping;
    const zaloUrl = toZaloChatUrl(zaloPhone);
    const zaloDisplay = formatPhoneDisplay(zaloPhone);
    const isPortal = mode === 'portal';

    useEffect(() => {
        if (hasSession && scrollRef.current) {
            scrollRef.current.scrollTo({top: scrollRef.current.scrollHeight, behavior: 'smooth'});
        }
    }, [hasSession, messageCount, isAdminTyping]);

    const handleReplyKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            onSendReply();
        }
    };

    return (
        <section
            role="dialog"
            aria-label="Hỗ trợ & Điều phối UAV PAS"
            className={cn(
                'fixed right-5 z-50 flex w-[min(390px,calc(100vw-2.5rem))] origin-bottom-right flex-col overflow-hidden rounded-overlay border border-slate-200 bg-white shadow-2xl animate-[assistant-pop_220ms_cubic-bezier(0.2,0.9,0.3,1.15)] motion-reduce:animate-none',
                isPortal
                    ? 'bottom-20 max-h-[min(600px,calc(100dvh-6.5rem))]'
                    : 'bottom-24 max-h-[min(600px,calc(100dvh-7.5rem))]',
            )}
        >
            <div className="flex items-start justify-between gap-2.5 bg-slate-950 px-4 py-3.5 text-white">
                <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white p-0.5 ring-2 ring-primary/40">
                        <Image src="/uav-pas-logo.svg" alt="" width={32} height={32} className="h-8 w-8 object-contain" />
                    </div>
                    <div className="min-w-0">
                        <h2 className="truncate text-xs font-extrabold tracking-tight text-white">Hỗ trợ &amp; Điều phối UAV PAS</h2>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                            <span className="relative flex h-2 w-2 shrink-0">
                                {wsConnected && (
                                    <span className="absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75 animate-ping motion-reduce:animate-none" />
                                )}
                                <span
                                    className={cn(
                                        'relative inline-flex h-2 w-2 rounded-full',
                                        wsConnected ? 'bg-sky-400' : 'bg-amber-400',
                                    )}
                                />
                            </span>
                            <span>{wsConnected ? 'Trực tuyến · Thời gian thực' : 'Đang đồng bộ tự động'}</span>
                            {session?.code && (
                                <span className="rounded-badge bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
                                    {session.code}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                    {hasSession && (
                        <button
                            type="button"
                            onClick={onResetSession}
                            title="Tạo yêu cầu mới"
                            className="inline-flex items-center gap-1 rounded-control border border-white/15 bg-white/10 px-2 py-1 text-[10px] font-bold text-slate-200 transition-colors hover:bg-white/20 hover:text-white"
                        >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            <span>Tạo yêu cầu mới</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng khung hỗ trợ trực tuyến"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-control text-slate-300 transition-colors hover:bg-white/15 hover:text-white"
                    >
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>
            </div>

            {zaloUrl && (
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px]">
                    <span className="font-medium text-slate-600">Cần trao đổi nhanh qua Zalo?</span>
                    <a
                        href={zaloUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-800 shadow-2xs transition-colors hover:border-primary/40 hover:text-primary"
                    >
                        <ZaloBrandIcon className="h-3.5 w-3.5 shrink-0" />
                        <span className="whitespace-nowrap">Zalo · {zaloDisplay} ↗</span>
                    </a>
                </div>
            )}

            {!hasSession ? (
                <PublicSupportStartForm
                    quickTopics={quickTopics}
                    startDraft={startDraft}
                    isCreating={isCreating}
                    errorText={errorText}
                    onStartDraftChange={onStartDraftChange}
                    onSelectTopicChip={onSelectTopicChip}
                    onCreateSubmit={onCreateSubmit}
                />
            ) : (
                <>
                    <div className="border-b border-slate-200 bg-rose-50/60 px-4 py-2 text-[11px] font-medium text-slate-700">
                        Tin nhắn đã chuyển tới Quản trị viên — phản hồi sẽ hiển thị trực tiếp tại đây.
                    </div>

                    <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4">
                        {isSessionLoading && !session ? (
                            <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
                                <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                                <span>Đang đồng bộ phiên trò chuyện...</span>
                            </div>
                        ) : (
                            <>
                                {(session?.messages ?? []).map((msg, idx, list) => {
                                    const isAdmin = msg.senderRole === 'ADMIN';
                                    const receipt = resolveSupportMessageReceipt(list, idx, 'VISITOR');
                                    const isSendingMsg = msg.deliveryStatus === 'sending';
                                    return (
                                        <div key={msg.clientKey ?? msg.id} className={cn('flex flex-col', isAdmin ? 'items-start' : 'items-end')}>
                                            {isAdmin && (
                                                <span className="mb-1 inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                                                    <ShieldCheck className="h-3 w-3 text-rose-300" aria-hidden="true" />
                                                    Quản trị viên · Admin
                                                </span>
                                            )}
                                            <div
                                                className={cn(
                                                    'max-w-[86%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs transition-opacity',
                                                    isAdmin
                                                        ? 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'
                                                        : 'rounded-br-sm bg-primary text-white',
                                                    isSendingMsg && 'opacity-70',
                                                )}
                                            >
                                                {msg.content}
                                            </div>
                                            <span className="mt-1 text-[10px] text-slate-400">
                                                {isAdmin ? msg.senderName : 'Bạn'} · {formatChatTime(msg.createdAt)}
                                            </span>
                                            <SupportMessageStatusRow
                                                receipt={receipt}
                                                onRetry={
                                                    msg.clientKey && onRetryMessage
                                                        ? () => onRetryMessage(msg.clientKey!)
                                                        : undefined
                                                }
                                            />
                                        </div>
                                    );
                                })}

                                {isAdminTyping && (
                                    <div className="flex flex-col items-start" role="status" aria-live="polite">
                                        <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2 text-[11px] font-medium text-slate-600 shadow-2xs">
                                            <span className="inline-flex items-center gap-1" aria-hidden="true">
                                                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" />
                                                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:150ms]" />
                                                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:300ms]" />
                                            </span>
                                            <span>Admin đang nhập phản hồi...</span>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>

                    <div className="space-y-2 border-t border-slate-200 bg-white p-3">
                        <div className="flex flex-wrap gap-1.5">
                            {followUpChips.map((chip) => (
                                <button
                                    key={chip}
                                    type="button"
                                    onClick={() => {
                                        onReplyDraftChange(chip);
                                        replyInputRef.current?.focus();
                                    }}
                                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-600 transition-colors hover:border-primary/40 hover:text-primary"
                                >
                                    {chip}
                                </button>
                            ))}
                        </div>
                        {errorText && <p role="alert" className="text-[11px] font-medium text-rose-700">{errorText}</p>}
                        <div className="flex items-center gap-2">
                            <input
                                ref={replyInputRef}
                                type="text"
                                value={replyDraft}
                                onKeyDown={handleReplyKeyDown}
                                onChange={(e) => onReplyDraftChange(e.target.value)}
                                placeholder="Nhập tin nhắn gửi Quản trị viên (Enter để gửi)..."
                                className="flex-1 rounded-control border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none"
                            />
                            <button
                                type="button"
                                onClick={onSendReply}
                                disabled={!replyDraft.trim()}
                                aria-label="Gửi tin nhắn"
                                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-primary text-white shadow-xs transition-colors hover:bg-primary-hover disabled:opacity-50"
                            >
                                <Send className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>
                    </div>
                </>
            )}
        </section>
    );
}
