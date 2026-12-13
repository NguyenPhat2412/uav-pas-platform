'use client';

import {Database, Gauge, Table2} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';
import {QueryState} from '@/components/data/WorkspaceState';
import {cn} from '@/lib/utils';
import type {DatabaseStatus} from '@/types/infrastructure.types';
import {formatBytes, Panel, Stat, StatGrid} from '@/components/infrastructure/runtime/InfraUi';
import {useDatabaseStatus} from '@/hooks/useInfrastructure';

export function DatabasePanel() {
    const query = useDatabaseStatus();
    return (
        <div className="space-y-4">
            <QueryState query={query}>{query.data && <Body data={query.data}/>}</QueryState>
        </div>
    );
}

function Body({data}: { data: DatabaseStatus }) {
    const {t, formatNumber} = useI18n();
    const c = data.connections;
    const usage = c.max ? Math.round(c.total / c.max * 100) : 0;
    const poolBusy = data.pool && data.pool.threadsAwaiting > 0;

    return (
        <>
            <Panel id="connections" title={t('adminInfra.database.connections')} icon={Database}
                   tone={usage >= 90 ? 'bad' : usage >= 80 ? 'warn' : 'good'}
                   badge={`${usage}%`}>
                <StatGrid>
                    <Stat label={t('adminInfra.database.active')} value={formatNumber(c.active)}/>
                    <Stat label={t('adminInfra.database.idle')} value={formatNumber(c.idle)}/>
                    <Stat label={t('adminInfra.database.idleInTransaction')} value={formatNumber(c.idleInTransaction)} warn={c.idleInTransaction > 0}/>
                    <Stat label={t('adminInfra.database.usage')} value={`${c.total} / ${c.max}`} warn={usage >= 80}/>
                </StatGrid>
                <div className="border-t border-slate-100 px-4 py-2.5">
                    <span className="block h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <span
                            className={cn('block h-full rounded-full', usage >= 90 ? 'bg-danger' : usage >= 80 ? 'bg-warning' : 'bg-slate-600')}
                            style={{width: `${Math.min(usage, 100)}%`}}
                        />
                    </span>
                </div>
            </Panel>

            {data.pool && (
                <Panel id="pool" title={t('adminInfra.database.pool')} icon={Gauge}>
                    <StatGrid>
                        <Stat label={t('adminInfra.database.poolActive')} value={`${data.pool.active} / ${data.pool.maximumPoolSize}`}/>
                        <Stat label={t('adminInfra.database.poolIdle')} value={formatNumber(data.pool.idle)}/>
                        <Stat label={t('adminInfra.database.poolTotal')} value={formatNumber(data.pool.total)}/>
                        <Stat label={t('adminInfra.database.poolWaiting')} value={formatNumber(data.pool.threadsAwaiting)} warn={!!poolBusy}/>
                    </StatGrid>
                </Panel>
            )}

            <Panel id="tables" title={t('adminInfra.database.tables')} icon={Table2}>
                <div className="max-h-[380px] overflow-auto">
                    <table className="w-full min-w-[420px] border-collapse text-left text-xs">
                        <thead className="sticky top-0 z-10 border-b border-border bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wide text-slate-500 [&_th]:whitespace-nowrap">
                        <tr>
                            <th className="px-4 py-2.5">{t('adminInfra.database.colTable')}</th>
                            <th className="px-4 py-2.5 text-right">{t('adminInfra.database.colSize')}</th>
                            <th className="px-4 py-2.5 text-right">{t('adminInfra.database.colRows')}</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                        {data.largestTables.map(row => (
                            <tr key={row.name} className="transition-colors hover:bg-slate-900/[0.02]">
                                <td className="px-4 py-2 font-mono text-slate-800">{row.name}</td>
                                <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-slate-700">{formatBytes(row.totalBytes, formatNumber)}</td>
                                <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-slate-600">{formatNumber(row.rowEstimate)}</td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </>
    );
}
