'use client';

import {Archive, CloudUpload} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';
import {QueryState} from '@/components/data/WorkspaceState';
import {SystemTable, SystemTableBody, SystemTableHead, SystemTableRow, SystemTableTd, SystemTableTh} from '@/components/ui';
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
                <SystemTable
                    minWidthClass="min-w-[26.25rem]"
                    maxHeightClass="max-h-[22.5rem]"
                    className="rounded-none border-0"
                    isEmpty={data.files.length === 0}
                    empty={<p className="m-0 px-4 py-6 text-center text-xs text-slate-500">{t('adminInfra.backups.noFiles')}</p>}
                >
                    <SystemTableHead>
                        <tr>
                            <SystemTableTh>{t('adminInfra.backups.colName')}</SystemTableTh>
                            <SystemTableTh align="right">{t('adminInfra.backups.colSize')}</SystemTableTh>
                            <SystemTableTh align="right">{t('adminInfra.backups.colModified')}</SystemTableTh>
                        </tr>
                    </SystemTableHead>
                    <SystemTableBody>
                        {data.files.map(f => (
                            <SystemTableRow key={f.name}>
                                <SystemTableTd className="font-mono text-slate-800">{f.name}</SystemTableTd>
                                <SystemTableTd align="right" className="whitespace-nowrap tabular-nums text-slate-700">{formatBytes(f.sizeBytes, formatNumber)}</SystemTableTd>
                                <SystemTableTd align="right" className="whitespace-nowrap tabular-nums text-slate-600">{date(f.modifiedAt)}</SystemTableTd>
                            </SystemTableRow>
                        ))}
                    </SystemTableBody>
                </SystemTable>
            </Panel>

            <Panel id="offsite" title={t('adminInfra.backups.offsite')} icon={CloudUpload} tone="neutral" badge={t('adminInfra.backups.offsiteUnknown')}>
                <Facts rows={[[t('adminInfra.backups.offsiteTarget'), <code key="o" className="font-mono">{data.offsiteTarget}</code>]]}/>
            </Panel>
        </>
    );
}
