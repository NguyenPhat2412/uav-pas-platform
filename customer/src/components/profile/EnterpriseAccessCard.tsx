'use client';

import {ChevronDown, ShieldCheck} from 'lucide-react';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {displayLabel, permissionLabel, planName} from '@/lib/presentation';
import {useMyQuota} from '@/hooks/useCustomerBilling';

/** Current plan and the permissions the signed-in account actually holds. */
export function EnterpriseAccessCard() {
    const {t} = useI18n();
    const {user, permissions} = useAuth();
    const quota = useMyQuota();
    return <section className="flex h-full flex-col bg-card" aria-labelledby="access-title">
        <header className="border-b border-slate-200 bg-slate-50/70 px-4 py-3">
            <h2 id="access-title" className="m-0 flex items-center gap-2 text-sm font-bold text-slate-800">
                <ShieldCheck size={17} className="text-primary" aria-hidden="true"/>{t('enterprise.accessTitle')}</h2>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4">
            <dl className="m-0 grid grid-cols-3 gap-3 text-sm">
                <div><dt className="text-xs text-slate-500">{t('enterprise.role')}</dt><dd className="m-0 mt-0.5 font-semibold">{displayLabel(user?.role)}</dd></div>
                <div><dt className="text-xs text-slate-500">{t('enterprise.plan')}</dt>
                    <dd className="m-0 mt-0.5 font-semibold">{quota.data?.planName ? planName(quota.data.planName) : '—'}</dd></div>
                <div><dt className="text-xs text-slate-500">{t('enterprise.hours')}</dt>
                    <dd className="m-0 mt-0.5 font-semibold tabular-nums">{quota.data ? `${quota.data.flightHoursUsed} / ${quota.data.flightHoursLimit} h` : '—'}</dd></div>
            </dl>
            <details className="rounded-control border border-border bg-slate-50/60 px-3 py-2 text-xs">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold text-slate-600">
                    <span>{t('enterprise.permissions', {count: permissions.length})}</span>
                    <ChevronDown size={14} className="shrink-0 text-slate-400" aria-hidden="true"/>
                </summary>
                <ul className="m-0 mt-2.5 flex max-h-44 list-none flex-wrap gap-1.5 overflow-auto border-t border-border/70 p-0 pt-2.5">
                    {permissions.map(code => <li key={code} className="rounded-badge border border-border bg-white px-2 py-0.5 text-[0.6875rem] text-slate-700" title={code}>{permissionLabel(code)}</li>)}
                </ul>
            </details>
        </div>
    </section>;
}
