'use client';

import {ArrowRight, CheckCircle2} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';

export type OnboardingStep = 1 | 2 | 3;

const STEP_KEYS = ['profile', 'documents', 'review'] as const;

/** Three-step provider onboarding stepper: partner info → documents → review & submit. */
export function ProviderVerificationStepper({
    step,
    done,
    canNavigate,
    onSelect,
}: {
    step: OnboardingStep;
    done: readonly boolean[];
    /** Steps 2-3 need a saved provider profile. */
    canNavigate: boolean;
    onSelect: (step: OnboardingStep) => void;
}) {
    const {t} = useI18n();
    return (
        <nav aria-label={t('opsMarketplace.onboarding.steps.navLabel')}>
            <ol className="m-0 flex list-none items-center gap-[0.375rem] bg-transparent p-0 sm:gap-[0.5rem]">
                {STEP_KEYS.map((key, idx) => {
                    const id = (idx + 1) as OnboardingStep;
                    const active = step === id;
                    return (
                        <li key={key} className="flex min-w-0 flex-1 items-center gap-[0.375rem] sm:gap-[0.5rem]">
                            <button
                                type="button"
                                aria-current={active ? 'step' : undefined}
                                disabled={id > 1 && !canNavigate}
                                onClick={() => onSelect(id)}
                                className={`flex min-h-[2.125rem] min-w-0 flex-1 cursor-pointer items-center justify-center gap-[0.5rem] rounded-control border px-[0.625rem] py-[0.3125rem] text-[0.75rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                    active
                                        ? 'border-slate-900 bg-slate-900 text-white'
                                        : done[idx]
                                          ? 'border-border bg-card text-foreground hover:border-foreground/30'
                                          : 'border-border bg-transparent text-muted hover:bg-card hover:text-foreground'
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
                                    {t(`opsMarketplace.onboarding.steps.${key}`)}
                                </span>
                            </button>
                            {idx < STEP_KEYS.length - 1 && (
                                <ArrowRight size={13} aria-hidden="true" className={`shrink-0 ${done[idx] ? 'text-foreground' : 'text-slate-300'}`}/>
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
