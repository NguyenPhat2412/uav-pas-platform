'use client';

import {CheckCircle2} from 'lucide-react';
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
            <ol className="m-0 grid list-none grid-cols-3 gap-2 rounded-panel border border-slate-200 bg-white p-2">
                {STEP_KEYS.map((key, idx) => {
                    const id = (idx + 1) as OnboardingStep;
                    const active = step === id;
                    return (
                        <li key={key}>
                            <button
                                type="button"
                                aria-current={active ? 'step' : undefined}
                                disabled={id > 1 && !canNavigate}
                                onClick={() => onSelect(id)}
                                className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-control px-2 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                    active
                                        ? 'bg-primary text-white'
                                        : done[idx]
                                          ? 'bg-uav-red-light text-primary'
                                          : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                                }`}
                            >
                                <span
                                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                                        active ? 'bg-white/20' : 'bg-white'
                                    }`}
                                >
                                    {done[idx] && !active ? <CheckCircle2 size={13} aria-hidden="true"/> : id}
                                </span>
                                <span className="leading-tight">
                                    <span className="hidden sm:inline">{t('opsMarketplace.onboarding.steps.prefix', {n: id})} · </span>
                                    {t(`opsMarketplace.onboarding.steps.${key}`)}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
