'use client';

import {ArrowRight, CheckCircle2} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';

export type MissionDetailStep = 1 | 2 | 3;

const STEP_KEYS = ['overview', 'dispatch', 'execution'] as const;

/** Three-step mission detail stepper matching ProviderVerificationStepper: 1 → 2 → 3. */
export function MissionDetailStepper({
    step,
    done,
    onSelect,
}: {
    step: MissionDetailStep;
    done: readonly boolean[];
    onSelect: (step: MissionDetailStep) => void;
}) {
    const {t} = useI18n();
    return (
        <nav aria-label={t('opsMissions.detail.steps.navLabel')}>
            <ol className="m-0 flex list-none items-center gap-[0.375rem] bg-transparent p-0 sm:gap-[0.5rem]">
                {STEP_KEYS.map((key, idx) => {
                    const id = (idx + 1) as MissionDetailStep;
                    const active = step === id;
                    return (
                        <li key={key} className="flex min-w-0 flex-1 items-center gap-[0.375rem] sm:gap-[0.5rem]">
                            <button
                                type="button"
                                aria-current={active ? 'step' : undefined}
                                onClick={() => onSelect(id)}
                                className={`flex min-h-[2.25rem] min-w-0 flex-1 cursor-pointer items-center justify-center gap-[0.5rem] rounded-control border px-[0.625rem] py-[0.375rem] text-[0.75rem] font-semibold transition-colors ${
                                    active
                                        ? 'border-primary bg-primary text-primary-foreground'
                                        : done[idx]
                                          ? 'border-border bg-card text-foreground hover:border-foreground/30'
                                          : 'border-border bg-card/70 text-muted hover:bg-card hover:text-foreground'
                                }`}
                            >
                                <span
                                    className={`flex h-[1.25rem] w-[1.25rem] shrink-0 items-center justify-center rounded-full text-[0.6875rem] font-semibold tabular-nums ${
                                        active ? 'bg-white/20 text-white' : 'border border-border bg-card text-foreground'
                                    }`}
                                >
                                    {done[idx] && !active ? <CheckCircle2 size={12} aria-hidden="true"/> : id}
                                </span>
                                <span className="truncate leading-tight">
                                    {t(`opsMissions.detail.steps.${key}`)}
                                </span>
                            </button>
                            {idx < STEP_KEYS.length - 1 && (
                                <ArrowRight
                                    size={13}
                                    aria-hidden="true"
                                    className={`shrink-0 ${done[idx] ? 'text-foreground' : 'text-slate-300'}`}
                                />
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
