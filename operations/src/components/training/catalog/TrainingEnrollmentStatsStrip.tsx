'use client';

import type {ReactNode} from 'react';
import {CheckCircle2, Search, X} from 'lucide-react';
import {Badge, Button, Input} from '@/components/ui';

export interface TrainingEnrollmentStatsStripProps {
    manage: boolean;
    totalDocs: number;
    completedDocs: number;
    mandatoryDocs: number;
    mandatoryCompleted: number;
    totalMinutes: number;
    completedMinutes: number;
    allDocsCount: number;
    availableCategories: string[];
    selectedCategory: string;
    onSelectCategory: (category: string) => void;
    onlyMandatory: boolean;
    onToggleOnlyMandatory: () => void;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    getCategoryLabel: (categoryKey: string) => string;
    actions?: ReactNode;
}

export function TrainingEnrollmentStatsStrip({
    manage,
    totalDocs,
    completedDocs,
    mandatoryDocs,
    mandatoryCompleted,
    totalMinutes,
    completedMinutes,
    allDocsCount,
    availableCategories,
    selectedCategory,
    onSelectCategory,
    onlyMandatory,
    onToggleOnlyMandatory,
    searchQuery,
    onSearchChange,
    getCategoryLabel,
    actions,
}: TrainingEnrollmentStatsStripProps) {
    const completionPct = totalDocs > 0 ? Math.round((completedDocs / totalDocs) * 100) : 0;
    const isMandatoryCertified = mandatoryDocs > 0 && mandatoryCompleted >= mandatoryDocs;

    return (
        <div className="space-y-4 bg-transparent">
            {/* SUMMARY: separate flat white tiles on #fafafa canvas */}
            {manage ? (
                <div className="grid grid-cols-1 gap-3 tabular-nums sm:grid-cols-3">
                    <div className="rounded-panel border border-border bg-card p-3.5">
                        <span className="text-xs font-medium text-muted">Tài liệu</span>
                        <div className="mt-1 text-xl font-semibold text-foreground">{totalDocs}</div>
                    </div>
                    <div className="rounded-panel border border-border bg-card p-3.5">
                        <span className="text-xs font-medium text-muted">Bắt buộc</span>
                        <div className="mt-1 text-xl font-semibold text-foreground">{mandatoryDocs}</div>
                    </div>
                    <div className="rounded-panel border border-border bg-card p-3.5">
                        <span className="text-xs font-medium text-muted">Thời lượng học</span>
                        <div className="mt-1 flex items-baseline gap-1">
                            <strong className="text-xl font-semibold text-foreground">{totalMinutes}</strong>
                            <span className="text-xs text-muted">phút học</span>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-3 tabular-nums sm:grid-cols-3">
                    <div className="rounded-panel border border-border bg-card p-3.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-muted">
                            <span>Đã học <strong className="text-foreground">{completedDocs}/{totalDocs}</strong> bài</span>
                            <span className="font-semibold text-foreground">{completionPct}%</span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200/80">
                            <div
                                className="h-full w-full origin-left bg-primary transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
                                style={{transform: `scaleX(${Math.min(1, Math.max(0, completionPct / 100))})`}}
                            />
                        </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-panel border border-border bg-card p-3.5 text-sm text-muted">
                        <span>
                            {isMandatoryCertified ? (
                                'Đã xong các bài bắt buộc'
                            ) : (
                                <>
                                    Bắt buộc còn{' '}
                                    <strong className="text-foreground">{mandatoryDocs - mandatoryCompleted}</strong>
                                </>
                            )}
                        </span>
                        {isMandatoryCertified && (
                            <Badge className="inline-flex w-fit shrink-0 items-center gap-1 border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Đạt chuẩn
                            </Badge>
                        )}
                    </div>
                    <div className="rounded-panel border border-border bg-card p-3.5">
                        <span className="text-xs font-medium text-muted">Thời lượng đã học</span>
                        <div className="mt-1 flex items-baseline gap-1 text-sm text-muted">
                            <strong className="text-xl font-semibold text-foreground">{completedMinutes}/{totalMinutes}</strong>
                            <span className="text-xs">phút</span>
                        </div>
                    </div>
                </div>
            )}

            {/* FILTER & SEARCH BAR directly on #fafafa canvas */}
            <div className="flex flex-wrap items-center gap-2 bg-transparent">
                <div className="relative min-w-[12.5rem] max-w-sm flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 z-10 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                    <Input
                        type="search"
                        value={searchQuery}
                        onChange={e => onSearchChange(e.target.value)}
                        placeholder="Tìm bài học..."
                        aria-label="Tìm bài học"
                        className="h-9 border-0 bg-slate-900/[0.04] pr-8 pl-8 text-xs hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                    />
                    {searchQuery && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => onSearchChange('')}
                            aria-label="Xóa từ khóa"
                            className="absolute top-1/2 right-1 h-7 w-7 -translate-y-1/2 px-0"
                        >
                            <X className="h-3.5 w-3.5" />
                        </Button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                        type="button"
                        variant={selectedCategory === 'ALL' ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => onSelectCategory('ALL')}
                        className="h-8 px-2.5 text-xs"
                    >
                        Tất cả ({allDocsCount})
                    </Button>
                    {availableCategories.map(cat => {
                        const active = selectedCategory === cat;
                        return (
                            <Button
                                key={cat}
                                type="button"
                                variant={active ? 'primary' : 'outline'}
                                size="sm"
                                onClick={() => onSelectCategory(cat)}
                                className="h-8 px-2.5 text-xs"
                            >
                                {getCategoryLabel(cat)}
                            </Button>
                        );
                    })}
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onToggleOnlyMandatory}
                        className={`h-8 px-2.5 text-xs ${
                            onlyMandatory
                                ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : ''
                        }`}
                    >
                        Chỉ bài bắt buộc
                    </Button>
                </div>

                {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
            </div>
        </div>
    );
}
