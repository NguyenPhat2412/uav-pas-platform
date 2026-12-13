'use client';
import {useMemo, useState} from 'react';
import Link from 'next/link';
import {Plus} from 'lucide-react';
import {Button, Input, StatusBadge} from '@/components/ui';
import {useAuth} from '@/providers/AuthContext';
import {useUav, useUavHistory, useUavMutations} from '@/hooks/useUavs';
import {useCollection} from '@/hooks/useCollection';
import {DataTable, options} from '@/components/data/DataTable';
import {Drawer, Metadata, Tabs} from '@/components/data/Drawer';
import {ErrorNotice, QueryState} from '@/components/data/WorkspaceState';
import {UavModelViewer} from '@/components/visuals/UavModelViewer';
import {UavHealthAnalyticsSection} from '@/components/uav/UavHealthAnalyticsSection';
import {Pagination} from "@/components/data/ResourceState";
import {UavLifecyclePanel} from "@/components/uav/UavLifecyclePanel";
import {
    canSubmitUavCreate,
    emptyUavCreateDraft,
    toUavCreatePayload,
    uavFieldErrors,
} from "@/forms/uav-form";
import {uavHistoryReason} from "@/utils/uav-workflows";
import {displayLabel, formatDate} from "@/lib/presentation";
import type {Uav} from "@/types/resources";
import {RequiredMark} from "@/components/shared/RequiredMark";
import {resolveUavIdFromParam, toUavSlug} from "@/lib/url-slugs";
import {useI18n} from '@/providers/I18nContext';

const validUavTabs = new Set(['overview', 'maintenance', 'assignment', 'activity', 'media']);

export function UavPanel() {
    const {can} = useAuth();
    const {t} = useI18n();
    const query = useCollection('uavs');
    const stations = useCollection('stations');
    const [selected, setSelected] = useState<number>();
    const detail = useUav(selected);
    const [historyPage, setHistoryPage] = useState(0);
    const history = useUavHistory(selected, historyPage);
    const [tab, setTab] = useState('overview');
    const [show3d, setShow3d] = useState(true);
    const [showFleet3d, setShowFleet3d] = useState(true);
    const [openCreate, setOpenCreate] = useState(false);
    const [form, setForm] = useState(emptyUavCreateDraft);
    const {create} = useUavMutations();
    const createFieldErrors = uavFieldErrors(create.error);
    const [lifecycleBusy, setLifecycleBusy] = useState(false);
    const rows = useMemo(() => query.data ?? [], [query.data]);

    const syncUavUrl = (uavId?: number, nextTab = 'overview') => {
        if (typeof window === 'undefined') return;
        if (!uavId) {
            window.history.replaceState(null, '', window.location.pathname);
            return;
        }
        const matched = rows.find(item => item.id === uavId) ?? (detail.data?.id === uavId ? detail.data : undefined);
        const slug = matched ? toUavSlug(matched) : String(uavId);
        const search = new URLSearchParams();
        search.set('uav', slug);
        if (nextTab && nextTab !== 'overview') search.set('tab', nextTab);
        window.history.replaceState(null, '', `${window.location.pathname}?${search.toString()}`);
    };

    // A link like ?uav=DJI-M30-001&tab=history opens that UAV once the list has loaded (only once, so closing the
    // drawer does not reopen it). Adjusting state while rendering avoids an extra render pass from an effect.
    const [deepLinkHandled, setDeepLinkHandled] = useState(false);
    if (!deepLinkHandled && rows.length > 0 && typeof window !== 'undefined') {
        setDeepLinkHandled(true);
        const params = new URLSearchParams(window.location.search);
        const resolved = selected === undefined ? resolveUavIdFromParam(params.get('uav'), params.get('uavId'), rows) : undefined;
        const id = Number(resolved);
        if (resolved && Number.isSafeInteger(id) && id > 0) {
            setSelected(id);
            const requestedTab = params.get('tab');
            if (requestedTab && validUavTabs.has(requestedTab)) setTab(requestedTab);
        }
    }

    const refreshUav = async () => {
        const results = await Promise.all([query.refetch(), detail.refetch(), history.refetch(), ...(can('STATION_VIEW') ? [stations.refetch()] : [])]);
        return results.every(result => !result.isError);
    };
    const openUav = (id: number, nextTab = 'overview') => {
        if (lifecycleBusy) return;
        setSelected(id);
        setHistoryPage(0);
        setTab(nextTab);
        setShow3d(true);
        syncUavUrl(id, nextTab);
    };
    const columns = [
        {
            id: 'model',
            accessorFn: (uav: Uav) => `${uav.model} ${uav.serialNumber}`,
            header: t('opsAssets.uav.model'),
            cell: ({row}: { row: { original: Uav } }) => <div><span
                className="font-semibold text-slate-900">{row.original.model}</span><span
                className="mt-0.5 block text-xs text-slate-500">{row.original.serialNumber}</span></div>
        },
        {
            accessorKey: 'status',
            header: t('opsAssets.uav.status'),
            cell: ({row}: { row: { original: Uav } }) => <StatusBadge status={row.original.status}/>
        },
        {
            accessorKey: 'stationName',
            header: t('opsAssets.uav.station'),
            cell: ({row}: { row: { original: Uav } }) => row.original.stationName || t('opsAssets.uav.unassigned')
        },
        {
            id: 'actions',
            header: t('opsAssets.uav.actions'),
            enableSorting: false,
            enableHiding: false,
            cell: ({row}: { row: { original: Uav } }) => <div className="flex flex-wrap gap-2"><Button size="sm"
                                                                                                       variant="outline"
                                                                                                       disabled={lifecycleBusy}
                                                                                                       onClick={() => openUav(row.original.id)}>{t('opsAssets.uav.openDetail')}</Button>{can(row.original.status === 'MAINTENANCE' ? 'UAV_STATUS_UPDATE' : 'UAV_MAINTENANCE_CREATE') && <Button size="sm" variant="outline" disabled={lifecycleBusy}
                                                               onClick={() => openUav(row.original.id, 'maintenance')}>{row.original.status === 'MAINTENANCE' ? t('opsAssets.uav.completeMaintenance') : t('opsAssets.uav.maintenance')}</Button>}
            </div>
        },
    ];
    return <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowFleet3d(value => !value)}>
                {showFleet3d ? t('opsAssets.uav.close3d') : t('opsAssets.uav.view3d')}
            </Button>
            {can('UAV_CREATE') && <Button size="sm" leftIcon={<Plus size={15}/>}
                                          onClick={() => setOpenCreate(value => !value)}>{openCreate ? t('opsAssets.uav.closeForm') : t('opsAssets.uav.add')}</Button>}
        </div>
        {showFleet3d && (
            <UavModelViewer
                serial={rows[0]?.serialNumber ?? 'UAV-350-GNSS'}
                model={rows[0]?.model ?? 'Enterprise GNSS Quadcopter'}
                status={rows[0]?.status ?? 'AVAILABLE'}
            />
        )}
        <UavHealthAnalyticsSection onSelectUav={(id, nextTab) => openUav(id, nextTab)} />
        {openCreate && can('UAV_CREATE') &&
            <form noValidate className="space-y-4 rounded-panel border border-border bg-slate-50 p-4" onSubmit={async event => {
                event.preventDefault();
                if (create.isPending) return;
                try {
                    await create.mutateAsync(toUavCreatePayload(form));
                    setForm(emptyUavCreateDraft());
                    setOpenCreate(false);
                    await query.refetch();
                } catch { /* visible below */
                }
            }}>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="uav-model">{t('opsAssets.uav.model')}<RequiredMark/></label><Input id="uav-model" aria-required
                                                                                                 error={createFieldErrors?.model}
                                                                                                 value={form.model}
                                                                                                 onChange={e => setForm({
                                                                                                     ...form,
                                                                                                     model: e.target.value
                                                                                                 })}/></div>
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="uav-serial">{t('opsAssets.uav.serial')}<RequiredMark/></label><Input id="uav-serial"
                                                                                                    aria-required
                                                                                                    error={createFieldErrors?.serialNumber}
                                                                                                    value={form.serialNumber}
                                                                                                    onChange={e => setForm({
                                                                                                        ...form,
                                                                                                        serialNumber: e.target.value
                                                                                                    })}/></div>
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="uav-maker">{t('opsAssets.uav.manufacturer')}<RequiredMark/></label><Input id="uav-maker"
                                                                                                      aria-required
                                                                                                      error={createFieldErrors?.manufacturer}
                                                                                                      value={form.manufacturer}
                                                                                                      onChange={e => setForm({
                                                                                                          ...form,
                                                                                                          manufacturer: e.target.value
                                                                                                      })}/></div>
                </div>
                <div className="mt-6 flex flex-wrap justify-end"><Button size="sm" type="submit" disabled={create.isPending || !canSubmitUavCreate(form)} isLoading={create.isPending}>{t('opsAssets.uav.create')}</Button></div>
                {create.error && !createFieldErrors && <ErrorNotice error={create.error}/>}</form>}
        <QueryState query={query}><DataTable label={t('opsAssets.uav.tableLabel')} data={rows} columns={columns} filters={[{
            column: 'status',
            label: t('opsAssets.uav.status'),
            options: options(rows.map(row => row.status))
        }, {column: 'stationName', label: t('opsAssets.uav.station'), options: options(rows.map(row => row.stationName))}]}/></QueryState>
        {selected && <Drawer title={t('opsAssets.uav.detailTitle')} onClose={() => {
            if (!lifecycleBusy) {
                setSelected(undefined);
                syncUavUrl(undefined);
            }
        }} wide><QueryState query={detail}>{detail.data && <>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,.8fr)]">
                <div className="space-y-3">
                    <div className="flex items-center justify-between"><h3
                        className="text-sm font-semibold text-slate-800">{t('opsAssets.uav.visualCheck')}</h3><Button size="sm"
                                                                                                        variant="outline"
                                                                                                        onClick={() => setShow3d(value => !value)}>{show3d ? t('opsAssets.uav.close3d') : t('opsAssets.uav.view3d')}</Button>
                    </div>
                    {show3d ? <UavModelViewer serial={detail.data.serialNumber} model={detail.data.model} status={detail.data.status}/> : <div
                        className="flex min-h-[180px] items-center justify-center rounded-panel border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">{t('opsAssets.uav.modelOnDemand')}</div>}</div>
                <Metadata
                    items={[[t('opsAssets.uav.model'), detail.data.model], [t('opsAssets.uav.serial'), detail.data.serialNumber], [t('opsAssets.uav.manufacturer'), detail.data.manufacturer], [t('opsAssets.uav.status'),
                        <StatusBadge key="detail-status"
                                     status={detail.data.status}/>], [t('opsAssets.uav.station'), detail.data.stationName || t('opsAssets.uav.unassigned')]]}/>
            </div>
            <Tabs items={[{id: 'overview', label: t('opsAssets.uav.tabs.overview')}, {id: 'maintenance', label: t('opsAssets.uav.tabs.maintenance')}, {
                id: 'assignment',
                label: t('opsAssets.uav.tabs.assignment')
            }, {id: 'activity', label: t('opsAssets.uav.tabs.activity')}, {id: 'media', label: t('opsAssets.uav.tabs.media')}]} value={tab} onChange={value => {
                if (!lifecycleBusy) {
                    setTab(value);
                    syncUavUrl(selected, value);
                }
            }}/>{tab === 'overview' &&
            <p className="text-sm text-slate-600">{t('opsAssets.uav.overviewNote')}</p>}{(tab === 'maintenance' || tab === 'assignment') && ((tab === 'maintenance' ? can('UAV_MAINTENANCE_CREATE') || can('UAV_STATUS_UPDATE') : can('UAV_UPDATE')) ? <>{can('UAV_MAINTENANCE_VIEW') && <Link
                href={`/operations/maintenance?uav=${toUavSlug(detail.data)}`}
                className="mb-4 inline-flex min-h-11 items-center rounded-control border border-slate-300 px-4 text-sm font-semibold text-slate-800">{t('opsAssets.uav.openMaintenance')}</Link>}<UavLifecyclePanel key={`${selected}-${tab}`} uav={detail.data}
                                                                        mode={tab}
                                                                        stations={stations.error ? [] : stations.data || []}
                                                                        canReadStations={can('STATION_VIEW')}
                                                                        onRefresh={refreshUav}
                                                                        onBusy={setLifecycleBusy}/>{tab === 'assignment' &&
                <ErrorNotice error={stations.error}/>}</> :
            <p className="text-sm text-slate-600">{t('opsAssets.uav.noManagePermission')}</p>)}{tab === 'media' &&
            <p className="text-sm text-slate-600">{t('opsAssets.uav.mediaNote')}</p>}{tab === 'activity' &&
            <QueryState query={history}>
                <div className="space-y-3">{history.data?.content.map(item => <div key={item.id}
                                                                                   className="border-b border-slate-100 pb-3 text-sm">
                    <strong>{(item.fromStatus ? displayLabel(item.fromStatus) : t('opsAssets.uav.newStatus')) + ' → ' + displayLabel(item.toStatus)}</strong>
                    <p className="text-xs text-slate-500">{formatDate(item.createdAt)} · {item.changedBy || '—'}{item.reason ? ' · ' + uavHistoryReason(item.reason, t) : ''}</p>
                </div>)}{!history.data?.content.length &&
                    <p className="text-sm text-slate-600">{t('opsAssets.uav.noHistory')}</p>}<Pagination page={historyPage}
                                                                                                      pages={history.data?.totalPages}
                                                                                                      onPage={setHistoryPage}/>
                </div>
            </QueryState>}</>}</QueryState></Drawer>}
    </div>;
}
