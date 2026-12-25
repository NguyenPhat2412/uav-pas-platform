'use client';

import type {Dispatch, SetStateAction} from 'react';
import {OptionalMark, RequiredMark} from '@/components/ui';
import {ProviderUavSelectField} from '@/components/marketplace/provider/ProviderUavSelectField';
import {normalizeUavStatusCardKey, PILOT_STATUS_CODES} from '@/forms/marketplace-forms';
import {useI18n} from '@/providers/I18nContext';
import type {PilotLicenseClass, ProviderPilotStatus, ProviderPilotUpsertInput, ProviderUav} from '@/types/marketplace.types';

const INPUT_CLASS =
    'h-[2.25rem] w-full rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20';

export function ProviderPilotFormFields({form, uavs, onChange}: {
    form: ProviderPilotUpsertInput;
    uavs: ProviderUav[];
    onChange: Dispatch<SetStateAction<ProviderPilotUpsertInput>>;
}) {
    const {t} = useI18n();
    return (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
                <span>
                    {t('opsMarketplace.fleet.pilots.fullName')}
                    <RequiredMark/>
                </span>
                <input
                    required
                    className={INPUT_CLASS}
                    value={form.fullName}
                    onChange={e => onChange(s => ({...s, fullName: e.target.value}))}
                    placeholder={t('opsMarketplace.fleet.pilots.fullNamePlaceholder')}
                />
            </label>

            <label className="grid gap-1 text-xs font-semibold text-slate-700">
                <span>
                    {t('opsMarketplace.fleet.pilots.phone')}
                    <OptionalMark/>
                </span>
                <input
                    className={INPUT_CLASS}
                    value={form.phone ?? ''}
                    onChange={e => onChange(s => ({...s, phone: e.target.value}))}
                />
            </label>

            <label className="grid gap-1 text-xs font-semibold text-slate-700">
                <span>
                    {t('opsMarketplace.fleet.pilots.email')}
                    <OptionalMark/>
                </span>
                <input
                    type="email"
                    className={INPUT_CLASS}
                    value={form.email ?? ''}
                    onChange={e => onChange(s => ({...s, email: e.target.value}))}
                />
                <span className="font-normal text-slate-500">{t('opsMarketplace.fleet.pilots.emailHint')}</span>
            </label>

            <label className="grid gap-1 text-xs font-semibold text-slate-700">
                <span>
                    {t('opsMarketplace.fleet.pilots.licenseNumber')}
                    <RequiredMark/>
                </span>
                <input
                    aria-required
                    className={INPUT_CLASS}
                    value={form.licenseNumber ?? ''}
                    onChange={e => onChange(s => ({...s, licenseNumber: e.target.value}))}
                    placeholder={t('opsMarketplace.fleet.pilots.licensePlaceholder')}
                />
            </label>

            <label className="grid gap-1 text-xs font-semibold text-slate-700">
                <span>
                    {t('opsMarketplace.fleet.pilots.licenseClass')}
                    <RequiredMark/>
                </span>
                <select
                    required
                    className={INPUT_CLASS}
                    value={form.licenseClass ?? ''}
                    onChange={e =>
                        onChange(s => ({...s, licenseClass: (e.target.value || undefined) as PilotLicenseClass | undefined}))
                    }
                >
                    <option value="">{t('opsMarketplace.fleet.pilots.licenseClassPlaceholder')}</option>
                    <option value="A">{t('opsMarketplace.fleet.pilots.licenseClassA')}</option>
                    <option value="B">{t('opsMarketplace.fleet.pilots.licenseClassB')}</option>
                </select>
            </label>

            <label className="grid gap-1 text-xs font-semibold text-slate-700">
                <span>
                    {t('opsMarketplace.fleet.pilots.licenseExpiresOn')}
                    <RequiredMark/>
                </span>
                <input
                    required
                    type="date"
                    className={INPUT_CLASS}
                    value={form.licenseExpiresOn ?? ''}
                    onChange={e => onChange(s => ({...s, licenseExpiresOn: e.target.value}))}
                />
            </label>

            <label className="grid gap-1 text-xs font-semibold text-slate-700">
                <span>
                    {t('opsMarketplace.fleet.pilots.specialization')}
                    <OptionalMark/>
                </span>
                <input
                    className={INPUT_CLASS}
                    value={form.specialization ?? ''}
                    onChange={e => onChange(s => ({...s, specialization: e.target.value}))}
                    placeholder={t('opsMarketplace.fleet.pilots.specializationPlaceholder')}
                />
            </label>

            <div className="grid gap-1 text-xs font-semibold text-slate-700">
                <span>
                    {t('opsMarketplace.fleet.pilots.assignedUav')}
                    <OptionalMark/>
                </span>
                <ProviderUavSelectField
                    uavs={uavs}
                    value={form.assignedUavId ?? ''}
                    onChange={nextUavId =>
                        onChange(s => ({
                            ...s,
                            assignedUavId: typeof nextUavId === 'number' ? nextUavId : null,
                        }))
                    }
                    unassignedLabel={t('opsMarketplace.fleet.pilots.noUav')}
                    ariaLabel={t('opsMarketplace.fleet.pilots.assignedUav')}
                />
            </div>

            <label className="grid gap-1 text-xs font-semibold text-slate-700">
                <span>
                    {t('opsMarketplace.fleet.pilots.status')}
                    <OptionalMark/>
                </span>
                <select
                    className={INPUT_CLASS}
                    value={form.status ?? 'AVAILABLE'}
                    onChange={e =>
                        onChange(s => ({...s, status: e.target.value as ProviderPilotStatus}))
                    }
                >
                    {PILOT_STATUS_CODES.map(code => {
                        const cardKey = normalizeUavStatusCardKey(code);
                        return (
                            <option key={code} value={code}>
                                {t(`opsMarketplace.fleet.status.${cardKey}`)}
                            </option>
                        );
                    })}
                </select>
            </label>
        </div>
    );
}
