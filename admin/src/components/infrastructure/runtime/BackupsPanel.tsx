'use client';

import {Archive, CloudUpload} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';
import {QueryState} from '@/components/data/WorkspaceState';
import type {BackupState, BackupStatus} from '@/types/infrastructure.types';
import {Facts, formatBytes, Panel, Stat, StatGrid, StatusBanner, type Tone} from './InfraUi';
import {useBackupStatus} from '@/hooks/useInfrastructure';

export const backupTone: Record<BackupState, Tone> = {OK: 'good', STALE: 'warn', MISSING: 'bad', NOT_CONFIGURED: 'neutral'};

export function BackupsPanel() {
    const {formatDate} = useI18n();
    const query = useBackupStatus(300_000);
    return (
        <div className="space-y-4">
            <QueryState query={query}>
                {query.data && (
                    <Body
                        data={query.data}
                        checkedAt={formatDate(query.data.checkedAt, {timeStyle: 'medium'})}
                    />
                )}
            </QueryState>
        </div>
    );
}

function Body({data, checkedAt}: { data: BackupStatus; checkedAt: string }) {
    const {t, formatDate, formatNumber} = useI18n();
    const date = (value: string | null) => value ? formatDate(value, {dateStyle: 'medium', timeStyle: 'short'}) : '—';
    const tone = backupTone[data.status] ?? 'neutral';

    return (
        <>
            <StatusBanner
                tone={tone}
                title={t(`adminInfra.backups.status.${data.status}`)}
                checkedAt={checkedAt}
            />

            <section className="overflow-hidden rounded-panel border border-border bg-card">
                <StatGrid>
                    <Stat
                        label={t('adminInfra.backups.lastSuccess')}
                        value={date(data.lastSuccessAt)}
                        hint={data.hoursSinceLastSuccess != null ? t('adminInfra.backups.hoursAgo', {hours: data.hoursSinceLastSuccess}) : undefined}
                        warn={tone !== 'good'}
                    />
                    <Stat label={t('adminInfra.backups.fileCount')} value={formatNumber(data.fileCount)}/>
                    <Stat label={t('adminInfra.backups.totalSize')} value={formatBytes(data.totalBytes, formatNumber)}/>
                    <Stat label={t('adminInfra.backups.staleAfter')} value={t('adminInfra.backups.hours', {hours: data.staleAfterHours})}/>
                </StatGrid>
            </section>

            <Panel id="backup-files" title={t('adminInfra.backups.files')} icon={Archive}>
                {data.files.length === 0 ? (
                    <p className="m-0 px-4 py-6 text-center text-xs text-slate-500">{t('adminInfra.backups.noFiles')}</p>
                ) : (
                    <div className="max-h-[360px] overflow-auto">
                        <table className="w-full min-w-[420px] border-collapse text-left text-xs">
                            <thead className="sticky top-0 z-10 border-b border-border bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wide text-slate-500 [&_th]:whitespace-nowrap">
                            <tr>
                                <th className="px-4 py-2.5">{t('adminInfra.backups.colName')}</th>
                                <th className="px-4 py-2.5 text-right">{t('adminInfra.backups.colSize')}</th>
                                <th className="px-4 py-2.5 text-right">{t('adminInfra.backups.colModified')}</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                            {data.files.map(f => (
                                <tr key={f.name} className="transition-colors hover:bg-slate-900/[0.02]">
                                    <td className="px-4 py-2 font-mono text-slate-800">{f.name}</td>
                                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-slate-700">{formatBytes(f.sizeBytes, formatNumber)}</td>
                                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-slate-600">{date(f.modifiedAt)}</td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>

            <Panel id="offsite" title={t('adminInfra.backups.offsite')} icon={CloudUpload} tone="neutral" badge={t('adminInfra.backups.offsiteUnknown')}>
                <Facts rows={[[t('adminInfra.backups.offsiteTarget'), <code key="o" className="font-mono">{data.offsiteTarget}</code>]]}/>
            </Panel>
        </>
    );
}
