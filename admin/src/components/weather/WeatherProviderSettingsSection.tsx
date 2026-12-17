'use client';

import {type FormEvent, useState} from 'react';
import {CloudSun, KeyRound, Save} from 'lucide-react';
import {FieldLabelMark, RequiredMark, Switch} from '@/components/ui';
import {ErrorNotice, QueryState} from '@/components/data/WorkspaceState';
import {useAuth} from '@/providers/AuthContext';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import {cn} from '@/lib/utils';
import {useUpdateWeatherProvider, useWeatherProvider} from '@/hooks/useWeather';
import {
    canSubmitWeatherProvider,
    toWeatherProviderPayload,
    WEATHER_PROVIDERS,
    weatherProviderDraftFromSettings,
    weatherProviderFieldErrors,
    type WeatherProviderFormDraft,
} from '@/forms/weather-provider-form';
import type {WeatherProviderSettings, WeatherProviderType} from '@/types/weather.types';

/**
 * Weather source for flight-safety checks: Open-Meteo (no key) or OpenWeatherMap with a key the
 * server encrypts at rest, the forecast cache lifetime and whether NO_GO blocks a take-off.
 */
export function WeatherProviderSettingsSection() {
    const {can, permissionsReady} = useAuth();
    const query = useWeatherProvider();
    if (!permissionsReady || !can('USER_PERMISSION_MANAGE')) return null;
    return <QueryState query={query}>{query.data &&
        <ProviderForm key={`${query.data.updatedAt ?? ''}-${query.data.provider}`} settings={query.data}/>}</QueryState>;
}

function ProviderForm({settings}: { settings: WeatherProviderSettings }) {
    const {t, formatDate} = useI18n();
    const [draft, setDraft] = useState<WeatherProviderFormDraft>(() => weatherProviderDraftFromSettings(settings));
    const set = (patch: Partial<WeatherProviderFormDraft>) => setDraft(prev => ({...prev, ...patch}));
    const save = useUpdateWeatherProvider({
        onSuccess: () => {
            set({apiKey: ''});
            toast.success(t('weather.provider.saved'));
        },
    });
    const fieldErrors = weatherProviderFieldErrors(save.error);
    const canSubmit = canSubmitWeatherProvider(draft);
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!canSubmit) return;
        save.mutate(toWeatherProviderPayload(draft));
    };
    const removeKey = async () => {
        if (await confirmDialog(t('weather.provider.removeKeyConfirm')))
            save.mutate(toWeatherProviderPayload(draft, {removeKey: true, fallbackTtl: settings.cacheTtlMinutes}));
    };
    const field = 'mt-1.5 h-9 w-full rounded-control border border-border-input bg-card px-3 text-[0.8125rem] font-normal text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none';
    return <form noValidate onSubmit={submit} className="flex flex-col gap-3.5 rounded-panel border border-border bg-card p-4 sm:p-5" aria-labelledby="weather-provider-title">
        <h3 id="weather-provider-title" className="m-0 flex items-center gap-2 border-b border-border/70 pb-2.5 text-sm font-semibold text-foreground">
            <CloudSun size={16} className="text-uav-blue" aria-hidden="true"/>{t('weather.provider.title')}</h3>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <label className="text-xs font-medium text-foreground">{t('weather.provider.source')}<RequiredMark/>
                <select value={draft.provider} onChange={e => set({provider: e.target.value as WeatherProviderType})} className={field}>
                    {WEATHER_PROVIDERS.map(item => <option key={item} value={item}>{t(`weather.preflight.provider.${item}`)}</option>)}
                </select>
                {fieldErrors?.provider && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.provider}</span>}
            </label>
            <label className="text-xs font-medium text-foreground">{t('weather.provider.cacheTtl')}<RequiredMark/>
                <input type="number" step={1} value={draft.cacheTtlMinutes} onChange={e => set({cacheTtlMinutes: e.target.value})}
                       aria-invalid={Boolean(fieldErrors?.cacheTtlMinutes)} className={cn(field, 'tabular-nums', fieldErrors?.cacheTtlMinutes && 'border-danger')}/>
                {fieldErrors?.cacheTtlMinutes && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.cacheTtlMinutes}</span>}
            </label>
            <label className="text-xs font-medium text-foreground">
                <span className="inline-flex items-center gap-1">
                    <KeyRound size={12} aria-hidden="true"/>{t('weather.provider.apiKey')}
                    <FieldLabelMark
                        required={draft.provider !== 'OPEN_METEO' && !settings.apiKeyConfigured}
                        optional={draft.provider === 'OPEN_METEO' || settings.apiKeyConfigured}
                    />
                </span>
                <input type="password" autoComplete="off" value={draft.apiKey} onChange={e => set({apiKey: e.target.value})} maxLength={256}
                       placeholder={settings.apiKeyConfigured ? t('weather.provider.apiKeyKeep') : t('weather.provider.apiKeyPlaceholder')}
                       aria-invalid={Boolean(fieldErrors?.apiKey)} className={cn(field, 'font-mono', fieldErrors?.apiKey && 'border-danger')}/>
                {fieldErrors?.apiKey
                    ? <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.apiKey}</span>
                    : <span className="mt-1 block truncate text-[0.6875rem] font-normal text-muted">
                        {settings.apiKeyConfigured ? t('weather.provider.keyStored') : t('weather.provider.keyMissing')}</span>}
            </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-slate-900/[0.03] px-3.5 py-2.5">
            <div className="min-w-0">
                <p className="m-0 text-xs font-semibold text-foreground">{t('weather.provider.block')}</p>
                <p className="m-0 text-[0.6875rem] text-muted">{t('weather.provider.blockHint')}</p>
            </div>
            <Switch checked={draft.enforcePreflightBlock} onCheckedChange={next => set({enforcePreflightBlock: next})} aria-label={t('weather.provider.block')}/>
        </div>
        {save.error && !fieldErrors && <ErrorNotice error={save.error}/>}
        <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-xs text-muted">{settings.updatedBy
                ? t('weather.provider.updated', {name: settings.updatedBy, time: settings.updatedAt ? formatDate(settings.updatedAt) : '—'})
                : null}</p>
            <div className="flex flex-wrap gap-2">
                {settings.apiKeyConfigured && <button type="button" onClick={() => void removeKey()} disabled={save.isPending}
                    className="rounded-control px-3 py-2 text-xs font-bold text-danger hover:bg-red-50 disabled:opacity-60">{t('weather.provider.removeKey')}</button>}
                <button type="submit" disabled={save.isPending || !canSubmit}
                        className="inline-flex items-center gap-1.5 rounded-control bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary-hover disabled:opacity-60">
                    <Save size={14} aria-hidden="true"/>{save.isPending ? t('weather.provider.saving') : t('weather.provider.save')}</button>
            </div>
        </div>
    </form>;
}
