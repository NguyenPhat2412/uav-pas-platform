'use client';

import {MapPin} from 'lucide-react';
import {ProvinceSelect} from '@/components/shared/ProvinceSelect';
import {OptionalMark, RequiredMark} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import type {ProviderOnboardingInput} from '@/types/marketplace.types';

const INPUT_CLASS =
    'h-[2.25rem] w-full rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20';

/** Service area & payout bank fields, rendered inside onboarding step 1. */
interface ProviderOnboardingAreaStepProps {
    form: ProviderOnboardingInput;
    defaultServiceRadiusKm: number;
    onFormChange: (updater: (prev: ProviderOnboardingInput) => ProviderOnboardingInput) => void;
}

export function ProviderOnboardingAreaStep({
    form,
    defaultServiceRadiusKm,
    onFormChange,
}: ProviderOnboardingAreaStepProps) {
    const {t} = useI18n();

    return (
        <div className="space-y-[0.875rem] border-t border-border/80 pt-[1rem]">
            <div className="flex items-center gap-2">
                <MapPin size={18} className="text-primary" aria-hidden="true"/>
                <h3 className="m-0 text-sm font-semibold text-slate-900">
                    {t('opsMarketplace.onboarding.areaTitle')}
                </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                    <span>
                        {t('opsMarketplace.onboarding.fields.province')}
                        <RequiredMark/>
                    </span>
                    <ProvinceSelect
                        required
                        className={INPUT_CLASS}
                        value={form.province}
                        onChange={province => onFormChange(s => ({...s, province}))}
                        placeholder={t('opsMarketplace.onboarding.fields.provincePlaceholder')}
                    />
                </label>

                <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                    <span>
                        {t('opsMarketplace.onboarding.fields.serviceRadiusKm')}
                        <OptionalMark/>
                    </span>
                    <input
                        type="number"
                        min={5}
                        max={2000}
                        className={INPUT_CLASS}
                        value={form.serviceRadiusKm ?? defaultServiceRadiusKm}
                        onChange={e => onFormChange(s => ({...s, serviceRadiusKm: Number(e.target.value)}))}
                    />
                </label>

                <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                    <span>
                        {t('opsMarketplace.onboarding.fields.bankName')}
                        <RequiredMark/>
                    </span>
                    <input
                        required
                        className={INPUT_CLASS}
                        value={form.bankName ?? ''}
                        onChange={e => onFormChange(s => ({...s, bankName: e.target.value}))}
                    />
                </label>

                <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                    <span>
                        {t('opsMarketplace.onboarding.fields.bankAccountNumber')}
                        <RequiredMark/>
                    </span>
                    <input
                        required
                        className={INPUT_CLASS}
                        value={form.bankAccountNumber ?? ''}
                        onChange={e => onFormChange(s => ({...s, bankAccountNumber: e.target.value}))}
                    />
                </label>

                <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                    <span>
                        {t('opsMarketplace.onboarding.fields.bankAccountHolder')}
                        <RequiredMark/>
                    </span>
                    <input
                        required
                        className={INPUT_CLASS}
                        value={form.bankAccountHolder ?? ''}
                        onChange={e => onFormChange(s => ({...s, bankAccountHolder: e.target.value}))}
                    />
                </label>
            </div>
        </div>
    );
}
