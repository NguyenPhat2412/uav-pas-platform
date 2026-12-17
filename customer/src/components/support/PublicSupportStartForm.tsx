'use client';

import {useState, type FormEvent} from 'react';
import {Edit2, Loader2, Send} from 'lucide-react';
import {RequiredMark} from '@/components/ui';
import {cn} from '@/lib/utils';
import type {SupportQuickTopicOption, SupportStartDraft} from '@/types/support.types';

export interface PublicSupportStartFormProps {
    quickTopics: readonly SupportQuickTopicOption[];
    startDraft: SupportStartDraft;
    isCreating: boolean;
    errorText: string | null;
    onStartDraftChange: (patch: Partial<SupportStartDraft>) => void;
    onSelectTopicChip: (option: SupportQuickTopicOption) => void;
    onCreateSubmit: (event: FormEvent) => void;
}

const inputCls =
    'w-full rounded-control border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none';

export function PublicSupportStartForm({
    quickTopics,
    startDraft,
    isCreating,
    errorText,
    onStartDraftChange,
    onSelectTopicChip,
    onCreateSubmit,
}: PublicSupportStartFormProps) {
    const hasPrefill = Boolean(startDraft.fullName.trim() && startDraft.contactInfo.trim());
    const [editingIdentity, setEditingIdentity] = useState(false);
    const showIdentityFields = !hasPrefill || editingIdentity;
    const canStart = Boolean(
        startDraft.fullName.trim() && startDraft.contactInfo.trim() && startDraft.message.trim(),
    );

    return (
        <form noValidate onSubmit={onCreateSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chủ đề hỗ trợ">
                    {quickTopics.map((item) => (
                        <button
                            key={item.topic}
                            type="button"
                            onClick={() => onSelectTopicChip(item)}
                            className={cn(
                                'cursor-pointer rounded-full border px-2.5 py-1 text-[0.6875rem] font-semibold transition-colors',
                                startDraft.topic === item.topic
                                    ? 'border-primary bg-primary text-white'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-primary/40 hover:text-primary',
                            )}
                        >
                            {item.chipLabel}
                        </button>
                    ))}
                </div>

                {showIdentityFields ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                            <label htmlFor="support-name" className="mb-0.5 block text-[0.6875rem] font-bold text-slate-700">
                                Họ và tên<RequiredMark/>
                            </label>
                            <input
                                id="support-name"
                                type="text"
                                aria-required
                                value={startDraft.fullName}
                                placeholder="Nguyễn Văn A"
                                className={inputCls}
                                onChange={(e) => onStartDraftChange({fullName: e.target.value})}
                            />
                        </div>
                        <div>
                            <label htmlFor="support-contact" className="mb-0.5 block text-[0.6875rem] font-bold text-slate-700">
                                Email / SĐT<RequiredMark/>
                            </label>
                            <input
                                id="support-contact"
                                type="text"
                                aria-required
                                value={startDraft.contactInfo}
                                placeholder="09xx... / email@..."
                                className={inputCls}
                                onChange={(e) => onStartDraftChange({contactInfo: e.target.value})}
                            />
                        </div>
                    </div>
                ) : (
                    <div className="flex items-center justify-between gap-2 rounded-control border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[0.6875rem] text-slate-700">
                        <span className="truncate font-medium">
                            <strong className="text-slate-900">{startDraft.fullName}</strong> · {startDraft.contactInfo}
                        </span>
                        <button
                            type="button"
                            onClick={() => setEditingIdentity(true)}
                            aria-label="Sửa thông tin liên hệ"
                            title="Sửa thông tin liên hệ"
                            className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-control text-slate-400 hover:bg-white hover:text-primary"
                        >
                            <Edit2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                    </div>
                )}

                <div>
                    <label htmlFor="support-msg" className="sr-only">
                        Tin nhắn hỗ trợ
                    </label>
                    <textarea
                        id="support-msg"
                        rows={2}
                        aria-required
                        value={startDraft.message}
                        className={inputCls}
                        placeholder="Nhập nội dung cần hỗ trợ..."
                        onChange={(e) => onStartDraftChange({message: e.target.value})}
                    />
                </div>
            </div>

            <div className="shrink-0 space-y-2 border-t border-slate-200 bg-white px-3 py-2.5">
                {errorText && (
                    <p role="alert" className="rounded-control border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[0.6875rem] font-medium text-rose-800">
                        {errorText}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={!canStart || isCreating}
                    className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-control bg-primary px-3 text-xs font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50"
                >
                    {isCreating ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                        <>
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Bắt đầu trò chuyện</span>
                        </>
                    )}
                </button>
            </div>
        </form>
    );
}
