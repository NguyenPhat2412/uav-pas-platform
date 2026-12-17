'use client';
import {displayLabel, permissionLabel} from "@/lib/presentation";
import {Search} from 'lucide-react';
import {useState} from 'react';
import {useAdminReferenceData} from '@/hooks/useAdminUsers';
import {EmptyState, QueryState} from "@/components/data/WorkspaceState";
import {SystemTable, SystemTableBody, SystemTableHead, SystemTableRow, SystemTableTd, SystemTableTh} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';

export function Registry() {
    const {permissions} = useAdminReferenceData();
    const [filter, setFilter] = useState('');
    const {t} = useI18n();
    const rows = permissions.data?.filter(p => (p.code + ' ' + permissionLabel(p.code, p.description)).toLowerCase().includes(filter.toLowerCase()));
    return <div className="min-w-0 overflow-hidden bg-transparent">
        <div className="flex flex-wrap items-center gap-2 pb-4">
            <label className="flex min-h-[2.75rem] min-w-[10rem] max-w-[20rem] flex-1 items-center gap-2 rounded-panel border border-border-input bg-transparent px-2.5 text-muted focus-within:bg-background focus-within:outline-2 focus-within:outline-primary"><Search size={18} aria-hidden="true"/><span
                className="sr-only">{t('admin.access.registry.search')}</span><input className="min-h-[2.625rem] w-full min-w-0 bg-transparent text-sm text-foreground outline-none" placeholder={t('admin.access.registry.placeholder')} value={filter}
                                                           onChange={e => setFilter(e.target.value)}/></label>
            {permissions.data && <span className="ml-auto text-[0.8125rem] text-muted" role="status">{t('admin.access.registry.count', {count: rows?.length ?? 0})}</span>}
        </div>
        <QueryState query={permissions}>
            <SystemTable
                label={t('admin.access.registry.table')}
                tabIndex={0}
                minWidthClass="min-w-[35rem]"
                maxHeightClass="max-h-[40rem]"
                isEmpty={!rows?.length}
                empty={<EmptyState title={t('admin.access.registry.emptyTitle')} detail={t('admin.access.registry.emptyDetail')}/>}
            >
                <SystemTableHead>
                    <tr>
                        <SystemTableTh>{t('admin.access.registry.colAccess')}</SystemTableTh>
                        <SystemTableTh>{t('admin.access.registry.colGroup')}</SystemTableTh>
                        <SystemTableTh>{t('admin.access.registry.colSupport')}</SystemTableTh>
                    </tr>
                </SystemTableHead>
                <SystemTableBody>
                    {(rows ?? []).map(p => (
                        <SystemTableRow key={p.code}>
                            <SystemTableTd data-label={t('admin.access.registry.labelPermission')} className="text-foreground">
                                <strong className="font-semibold text-foreground">{permissionLabel(p.code, p.description)}</strong>
                                <span className="mt-0.5 block text-xs text-muted">{p.code}</span>
                            </SystemTableTd>
                            <SystemTableTd data-label={t('admin.access.registry.labelGroup')} className="text-foreground">{displayLabel(p.code.split('_')[0])}</SystemTableTd>
                            <SystemTableTd data-label={t('admin.access.registry.colSupport')} className="text-foreground">{t('admin.access.registry.supported')}</SystemTableTd>
                        </SystemTableRow>
                    ))}
                </SystemTableBody>
            </SystemTable>
        </QueryState>
    </div>;
}
