'use client';

import {GitCommitHorizontal, History, Lock, Server} from 'lucide-react';
import {Badge} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {QueryState} from '@/components/data/WorkspaceState';
import type {DeploymentInfo, TlsCertificateInfo} from '@/types/infrastructure.types';
import {Facts, formatDuration, Panel, Stat, StatGrid, StatusBanner, type Tone} from './InfraUi';
import {useDeploymentInfo} from '@/hooks/useInfrastructure';

export function tlsTone(tls: TlsCertificateInfo): Tone {
    if (tls.status === 'EXPIRED') return 'bad';
    if (tls.status === 'EXPIRING' || (tls.status === 'OK' && tls.trusted === false)) return 'warn';
    if (tls.status === 'OK') return 'good';
    return 'neutral';
}

export function DeploymentPanel() {
    const {formatDate} = useI18n();
    const query = useDeploymentInfo();
    return (
        <div className="space-y-4">
            <QueryState query={query}>
                {query.data && (
                    <Body
                        data={query.data}
                        checkedAt={formatDate(query.data.serverTime, {timeStyle: 'medium'})}
                    />
                )}
            </QueryState>
        </div>
    );
}

function Body({data, checkedAt}: { data: DeploymentInfo; checkedAt: string }) {
    const {t, formatDate, formatNumber} = useI18n();
    const date = (value: string | null) => value ? formatDate(value, {dateStyle: 'medium', timeStyle: 'short'}) : '—';
    const unknownBuild = data.gitCommit === 'unknown';
    const failed = data.migrations.filter(m => !m.success);
    const tone = tlsTone(data.tls);

    return (
        <>
            <StatusBanner
                tone={failed.length ? 'bad' : unknownBuild ? 'neutral' : 'good'}
                title={t('adminInfra.deployment.banner', {version: data.version})}
                detail={failed.length ? t('adminInfra.deployment.failedMigrations', {count: failed.length}) : undefined}
                checkedAt={checkedAt}
            />

            <section className="overflow-hidden rounded-panel border border-border bg-card">
                <StatGrid>
                    <Stat label={t('adminInfra.deployment.version')} value={data.version}/>
                    <Stat label={t('adminInfra.deployment.commit')} value={<code className="font-mono text-sm">{data.gitCommit}</code>} warn={data.gitCommit.endsWith('-dirty')}/>
                    <Stat label={t('adminInfra.deployment.uptime')} value={formatDuration(data.uptimeSeconds, t)}/>
                    <Stat
                        label={t('adminInfra.tls.title')}
                        value={t(`adminInfra.tls.status.${data.tls.status}`)}
                        hint={data.tls.daysLeft != null ? `${formatNumber(data.tls.daysLeft)}d` : undefined}
                        warn={tone === 'warn' || tone === 'bad'}
                    />
                </StatGrid>
            </section>

            <div className="grid gap-4 lg:grid-cols-3">
                <Panel id="build" title={t('adminInfra.deployment.build')} icon={GitCommitHorizontal}>
                    <Facts rows={[
                        [t('adminInfra.deployment.version'), data.version],
                        [t('adminInfra.deployment.commit'), <code key="c" className="font-mono">{data.gitCommit}</code>, data.gitCommit.endsWith('-dirty')],
                        [t('adminInfra.deployment.buildTime'), isIso(data.buildTime) ? date(data.buildTime) : data.buildTime],
                        [t('adminInfra.deployment.profiles'), data.activeProfiles.length ? data.activeProfiles.join(', ') : t('adminInfra.deployment.defaultProfile')],
                    ]}/>
                </Panel>

                <Panel id="runtime" title={t('adminInfra.deployment.runtime')} icon={Server}>
                    <Facts rows={[
                        [t('adminInfra.deployment.java'), `${data.javaVersion} (${data.javaVendor})`],
                        [t('adminInfra.deployment.startedAt'), date(data.startedAt)],
                        [t('adminInfra.deployment.uptime'), formatDuration(data.uptimeSeconds, t)],
                        [t('adminInfra.deployment.timeZone'), data.timeZone],
                        [t('adminInfra.deployment.publicUrl'), data.publicUrl ?? t('adminInfra.common.notConfigured')],
                    ]}/>
                </Panel>

                <Panel id="tls" title={t('adminInfra.tls.title')} icon={Lock} tone={tone} badge={t(`adminInfra.tls.status.${data.tls.status}`)}>
                    <Facts rows={[
                        [t('adminInfra.tls.notAfter'), date(data.tls.notAfter)],
                        [t('adminInfra.tls.daysLeft'), data.tls.daysLeft == null ? '—' : formatNumber(data.tls.daysLeft), tone === 'warn' || tone === 'bad'],
                        [t('adminInfra.tls.issuer'), data.tls.issuer ?? '—'],
                        [t('adminInfra.tls.trusted'), data.tls.trusted == null ? '—' : t(data.tls.trusted ? 'adminInfra.common.yes' : 'adminInfra.common.no'), data.tls.trusted === false],
                        [t('adminInfra.tls.checkedAt'), date(data.tls.checkedAt)],
                        ...(data.tls.errorClass ? [[t('adminInfra.common.error'), data.tls.errorClass, true] as [string, string, boolean]] : []),
                    ]}/>
                </Panel>
            </div>

            <Panel id="migrations" title={t('adminInfra.deployment.migrations', {count: data.migrations.length})} icon={History}>
                {data.migrations.length === 0 ? (
                    <p className="m-0 px-4 py-6 text-center text-xs text-slate-500">{t('adminInfra.deployment.noMigrations')}</p>
                ) : (
                    <div className="max-h-[360px] overflow-auto">
                        <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                            <thead className="sticky top-0 z-10 border-b border-border bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wide text-slate-500 [&_th]:whitespace-nowrap">
                            <tr>
                                <th className="px-4 py-2.5">{t('adminInfra.deployment.colVersion')}</th>
                                <th className="px-4 py-2.5">{t('adminInfra.deployment.colDescription')}</th>
                                <th className="px-4 py-2.5">{t('adminInfra.deployment.colInstalled')}</th>
                                <th className="px-4 py-2.5 text-right">{t('adminInfra.deployment.colDuration')}</th>
                                <th className="px-4 py-2.5 text-right">{t('adminInfra.deployment.colResult')}</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                            {data.migrations.map((m, i) => (
                                <tr key={`${m.version}-${i}`} className="transition-colors hover:bg-slate-900/[0.02]">
                                    <td className="whitespace-nowrap px-4 py-2 font-mono tabular-nums text-slate-800">{m.version ?? '—'}</td>
                                    <td className="px-4 py-2 text-slate-700">{m.description}</td>
                                    <td className="whitespace-nowrap px-4 py-2 tabular-nums text-slate-600">{date(m.installedOn)}</td>
                                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-slate-600">
                                        {m.executionTimeMs == null ? '—' : `${formatNumber(m.executionTimeMs)} ms`}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2 text-right">
                                        <Badge variant={m.success ? 'success' : 'error'} size="sm">
                                            {t(m.success ? 'adminInfra.deployment.ok' : 'adminInfra.deployment.failed')}
                                        </Badge>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
        </>
    );
}

function isIso(value: string) {
    return /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));
}
