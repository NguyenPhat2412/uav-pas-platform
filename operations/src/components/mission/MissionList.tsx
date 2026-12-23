'use client';

import Link from 'next/link';
import {RefreshCw} from 'lucide-react';
import {Button, Spinner, StatusBadge} from '@/components/ui';
import {DataTable, options, type TableColumn} from '@/components/data/DataTable';
import {sanitizeEntityName} from '@/forms/marketplace-forms';
import {displayLabel} from "@/lib/presentation";
import {Mission} from "@/types/mission.types";
import {toMissionSlug} from "@/lib/url-slugs";
import {useI18n} from '@/providers/I18nContext';

// A closed order no longer waits for a fleet, so it gets no dispatch badge.
const CLOSED_STATUSES = new Set(['CANCELLED', 'REJECTED', 'FAILED', 'COMPLETED']);

/** Full-width mission table for the operations portal; search, sort, filters and paging run on the loaded list. */
export function MissionList({missions, loading, error, onRefresh, label, showCustomer = false}: {
    missions: Mission[];
    loading: boolean;
    error: string | null;
    onRefresh: () => void;
    label: string;
    showCustomer?: boolean;
}) {
    const {t, formatDate} = useI18n();
    const columns: TableColumn<Mission>[] = [
        {
            accessorKey: 'code',
            header: t('opsMissions.list.col.code'),
            cell: ({row}) => <Link href={`/operations/missions/${toMissionSlug(row.original)}`}
                                   className="whitespace-nowrap font-semibold text-primary hover:underline">{row.original.code}</Link>,
        },
        {
            accessorKey: 'title',
            header: t('opsMissions.list.col.title'),
            cell: ({row}) => (
                <div className="min-w-[12.5rem] space-y-1">
                    <Link href={`/operations/missions/${toMissionSlug(row.original)}`}
                          className="font-semibold text-slate-900 hover:text-primary">{sanitizeEntityName(row.original.title)}</Link>
                    <div>
                        {row.original.providerDisplayName ? (
                            <span className="inline-block rounded-badge border border-border bg-slate-100 px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold text-foreground">
                                {t('opsMarketplace.orders.sourcePlatformFleet', {name: sanitizeEntityName(row.original.providerDisplayName)})}
                            </span>
                        ) : row.original.providerResponseStatus && row.original.providerResponseStatus !== 'NOT_APPLICABLE' ? (CLOSED_STATUSES.has(row.original.status) ? null : (
                            <span className="inline-block rounded-badge bg-amber-50 px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold text-warning">
                                {t('opsMarketplace.orders.sourcePlatformPending')}
                            </span>
                        )) : (
                            <span className="inline-block rounded-badge bg-slate-100 px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-medium text-muted">
                                {t('opsMarketplace.orders.sourceInternal')}
                            </span>
                        )}
                    </div>
                </div>
            ),
        },
        ...(showCustomer ? [{
            accessorKey: 'customerName',
            header: t('opsMissions.list.col.customer'),
            cell: ({row}: { row: { original: Mission } }) => row.original.customerName || '—',
        }] : []),
        {
            accessorKey: 'startTime',
            header: t('opsMissions.list.col.start'),
            cell: ({row}) => <span className="whitespace-nowrap tabular-nums">{formatDate(row.original.startTime, {dateStyle: 'short', timeStyle: 'short'})}</span>,
        },
        {accessorKey: 'locationName', header: t('opsMissions.list.col.location')},
        {
            accessorKey: 'missionType',
            header: t('opsMissions.list.col.type'),
            cell: ({row}) => displayLabel(row.original.missionType),
            filterFn: 'equalsString',
        },
        {
            accessorKey: 'status',
            header: t('opsMissions.list.col.status'),
            cell: ({row}) => <StatusBadge status={row.original.status}/>,
            filterFn: 'equalsString',
        },
    ];
    if (loading) return <div className="flex min-h-48 items-center justify-center rounded-panel border border-border bg-card"><Spinner size="lg"/></div>;
    if (error) return <div role="alert" className="flex flex-wrap items-center justify-between gap-[0.75rem] rounded-panel border border-danger/30 bg-danger/10 p-[0.875rem] text-[0.8125rem] text-danger">
        <span>{error}</span>
        <Button size="sm" variant="outline" onClick={onRefresh} leftIcon={<RefreshCw size={15}/>}>{t('opsMissions.list.refresh')}</Button>
    </div>;
    return <DataTable label={label} data={missions} columns={columns} searchLabel={t('opsMissions.list.search')}
                      filters={[
                          {column: 'status', label: t('opsMissions.list.col.status'), options: options(missions.map(m => m.status))},
                          {column: 'missionType', label: t('opsMissions.list.col.type'), options: options(missions.map(m => m.missionType))},
                      ]}/>;
}
