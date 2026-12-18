'use client';

import Link from 'next/link';
import {Bot, CheckCircle2, CircleSlash, Lock, ShieldAlert, XCircle} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';
import {Alert, SystemTable, SystemTableBody, SystemTableHead, SystemTableRow, SystemTableTd, SystemTableTh} from '@/components/ui';
import {QueryState} from '@/components/data/WorkspaceState';
import {cn} from '@/lib/utils';
import {useSecuritySecrets} from '@/hooks/useSecurity';
import {WarningList} from '@/components/security/SecurityShared';
import type {SecretHealth, SecretsOverview} from '@/types/security.types';

const healthStyle: Record<SecretHealth, { text: string; icon: typeof CheckCircle2 }> = {
    OK: {text: 'text-uav-blue', icon: CheckCircle2},
    NOT_REQUIRED: {text: 'text-slate-500', icon: CircleSlash},
    TOO_SHORT: {text: 'text-amber-700', icon: ShieldAlert},
    KNOWN_DEFAULT: {text: 'text-red-700', icon: XCircle},
    MISSING: {text: 'text-red-700', icon: XCircle},
};

export function SecuritySecretsPanel() {
    const {t} = useI18n();
    const query = useSecuritySecrets();
    return <div className="space-y-4">
        <Alert variant="info" icon={<Lock size={18} className="shrink-0 text-slate-600"/>} title={t('adminSecurity.secrets.notice.title')}>
            {t('adminSecurity.secrets.notice.body')}</Alert>
        <QueryState query={query}>{query.data && <Body data={query.data}/>}</QueryState>
    </div>;
}

function Body({data}: { data: SecretsOverview }) {
    const {t, formatDate} = useI18n();
    const rotationKeys = [...new Set(data.secrets.map(s => s.rotationKey))];
    return <>
        <WarningList warnings={data.warnings} okKey="adminSecurity.secrets.allGood"/>
        <SystemTable minWidthClass="min-w-[51.25rem]" maxHeightClass="max-h-[calc(100dvh-18.125rem)]">
            <SystemTableHead>
                <tr>
                    <SystemTableTh scope="col">{t('adminSecurity.secrets.columns.secret')}</SystemTableTh>
                    <SystemTableTh scope="col">{t('adminSecurity.secrets.columns.status')}</SystemTableTh>
                    <SystemTableTh scope="col">{t('adminSecurity.secrets.columns.configured')}</SystemTableTh>
                    <SystemTableTh scope="col">{t('adminSecurity.secrets.columns.length')}</SystemTableTh>
                    <SystemTableTh scope="col">{t('adminSecurity.secrets.columns.default')}</SystemTableTh>
                    <SystemTableTh scope="col">{t('adminSecurity.secrets.columns.managedIn')}</SystemTableTh>
                </tr>
            </SystemTableHead>
            <SystemTableBody>
                {data.secrets.map(s => {
                    const style = healthStyle[s.status] ?? healthStyle.NOT_REQUIRED;
                    const Icon = style.icon;
                    return (
                        <SystemTableRow key={s.property} className="align-top">
                            <SystemTableTd>
                                <strong className="block text-slate-900">{t(`adminSecurity.secrets.names.${s.property.replace(/[.-]/g, '_')}`)}</strong>
                                <code className="block text-[0.7188rem] text-slate-500">{s.envVar}</code>
                                <code className="block text-[0.6875rem] text-slate-400">{s.property}</code>
                                {s.note && <span className="mt-1 block text-xs text-slate-500">{t(`adminSecurity.secrets.notes.${s.note}`)}</span>}
                            </SystemTableTd>
                            <SystemTableTd>
                                <span className={cn('inline-flex items-center gap-1 text-xs font-semibold', style.text)}>
                                    <Icon size={14} aria-hidden="true"/>{t(`adminSecurity.secrets.status.${s.status}`)}</span>
                                <span className="mt-0.5 block text-[0.7188rem] text-slate-500">{t(s.required ? 'adminSecurity.secrets.required' : 'adminSecurity.secrets.optional')}</span>
                            </SystemTableTd>
                            <SystemTableTd>{t(s.configured ? 'adminSecurity.common.yes' : 'adminSecurity.common.no')}</SystemTableTd>
                            <SystemTableTd>{s.configured
                                ? <span className={s.meetsMinimumLength ? 'text-slate-700' : 'font-semibold text-amber-700'}>
                                    {t(s.meetsMinimumLength ? 'adminSecurity.secrets.lengthOk' : 'adminSecurity.secrets.lengthShort', {min: s.minimumLength})}</span>
                                : <span className="text-slate-400">—</span>}</SystemTableTd>
                            <SystemTableTd>{s.configured
                                ? <span className={s.usesKnownDefault ? 'font-semibold text-red-700' : 'text-slate-700'}>
                                    {t(s.usesKnownDefault ? 'adminSecurity.secrets.defaultYes' : 'adminSecurity.secrets.defaultNo')}</span>
                                : <span className="text-slate-400">—</span>}</SystemTableTd>
                            <SystemTableTd><code className="text-[0.75rem] text-slate-700">{s.managedIn}</code></SystemTableTd>
                        </SystemTableRow>
                    );
                })}
            </SystemTableBody>
        </SystemTable>

        <section className="flex flex-wrap items-center gap-3 border border-slate-200 bg-white px-4 py-3" aria-labelledby="ai-provider-key">
            <Bot size={18} className="text-slate-500" aria-hidden="true"/>
            <div className="min-w-0 flex-1">
                <h3 id="ai-provider-key" className="m-0 text-[0.875rem] font-bold text-slate-900">{t('adminSecurity.secrets.aiKey.title')}</h3>
                <p className="m-0 text-[0.7812rem] text-slate-600">{data.aiProviderKey.configured
                    ? (data.aiProviderKey.updatedAt
                        ? t('adminSecurity.secrets.aiKey.configuredAt', {time: formatDate(data.aiProviderKey.updatedAt), name: data.aiProviderKey.updatedBy ?? '—'})
                        : t('adminSecurity.secrets.aiKey.configured'))
                    : t('adminSecurity.secrets.aiKey.missing')}</p>
            </div>
            <Link href="/admin/ai-router" className="text-[0.8125rem] font-semibold text-primary">{t('adminSecurity.secrets.aiKey.manage')}</Link>
        </section>

        <section className="border border-slate-200 bg-white" aria-labelledby="rotation-guide">
            <h3 id="rotation-guide" className="m-0 border-b border-slate-100 px-4 py-3 text-[0.875rem] font-bold text-slate-900">{t('adminSecurity.secrets.rotation.title')}</h3>
            <p className="m-0 px-4 pt-3 text-[0.7812rem] text-slate-600">{t('adminSecurity.secrets.rotation.general')}</p>
            <dl className="m-0 space-y-2 px-4 py-3 text-[0.8125rem]">{rotationKeys.map(key => <div key={key}>
                <dt className="font-semibold text-slate-900">{t(`adminSecurity.secrets.rotation.items.${key}.title`)}</dt>
                <dd className="m-0 text-slate-600">{t(`adminSecurity.secrets.rotation.items.${key}.body`)}</dd>
            </div>)}</dl>
        </section>
    </>;
}
