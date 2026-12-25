'use client';
import {useMemo, useState} from 'react';
import Link from 'next/link';
import {BatteryCharging, Eye, Plus, Wrench} from 'lucide-react';
import {Button, Input, ModalDialog, StatusBadge} from '@/components/ui';
import {useAuth} from '@/providers/AuthContext';
import {useUav, useUavHealthAnalytics, useUavHistory, useUavMutations} from '@/hooks/useUavs';
import {useCollection} from '@/hooks/useCollection';
import {DataTable, options} from '@/components/data/DataTable';
import {Drawer, Metadata, Tabs} from '@/components/data/Drawer';
import {ErrorNotice, QueryState} from '@/components/data/WorkspaceState';
import {UavHealthAnalyticsSection, UavHealthDetailBlock, uavHealthTierMeta} from '@/components/uav/UavHealthAnalyticsSection';
import {Pagination} from "@/components/data/ResourceState";
import {UavRegistrationForm} from "@/components/uav/UavRegistrationForm";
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

const validUavTabs = new Set(['maintenance', 'assignment', 'activity']);

export function UavPanel() {
    const {can} = useAuth();
    const {t, locale, formatNumber} = useI18n();
    const isEn = locale === 'en';
    const query = useCollection('uavs');
    const stations = useCollection('stations');
    const healthQuery = useUavHealthAnalytics();
    const healthByUavId = useMemo(
        () => new Map((healthQuery.data?.profiles ?? []).map(p => [p.uavId, p])),
        [healthQuery.data?.profiles],
    );
    const [selected, setSelected] = useState<number>();
    const detail = useUav(selected);
    const [historyPage, setHistoryPage] = useState(0);
    const history = useUavHistory(selected, historyPage);
    const [tab, setTab] = useState('maintenance');
    const [openCreate, setOpenCreate] = useState(false);
    const [form, setForm] = useState(emptyUavCreateDraft);
    const {create} = useUavMutations();
    const createFieldErrors = uavFieldErrors(create.error);
    const [lifecycleBusy, setLifecycleBusy] = useState(false);
    const rows = useMemo(() => query.data ?? [], [query.data]);

    const syncUavUrl = (uavId?: number, nextTab = 'maintenance') => {
        if (typeof window === 'undefined') return;
        if (!uavId) {
            window.history.replaceState(null, '', window.location.pathname);
            return;
        }
        const matched = rows.find(item => item.id === uavId) ?? (detail.data?.id === uavId ? detail.data : undefined);
        const slug = matched ? toUavSlug(matched) : String(uavId);
        const search = new URLSearchParams();
        search.set('uav', slug);
        if (nextTab && nextTab !== 'maintenance') search.set('tab', nextTab);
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
    const openUav = (id: number, nextTab = 'maintenance') => {
        if (lifecycleBusy) return;
        const resolvedTab = validUavTabs.has(nextTab) ? nextTab : 'maintenance';
        setSelected(id);
        setHistoryPage(0);
        setTab(resolvedTab);
        syncUavUrl(id, resolvedTab);
    };
    const columns = [
        {
            id: 'model',
            accessorFn: (uav: Uav) => `${uav.model} ${uav.serialNumber}`,
            header: t('opsAssets.uav.model'),
            cell: ({row}: { row: { original: Uav } }) => (
                <div className="flex items-baseline gap-2 whitespace-nowrap">
                    <span className="font-semibold text-slate-900">{row.original.model}</span>
                    <span className="font-mono text-[0.6875rem] text-slate-500">{row.original.serialNumber}</span>
                </div>
            ),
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
            id: 'health',
            accessorFn: (uav: Uav) => healthByUavId.get(uav.id)?.healthScore ?? -1,
            header: isEn ? 'Health & Battery' : 'Sức khỏe & Pin',
            cell: ({row}: { row: { original: Uav } }) => {
                const profile = healthByUavId.get(row.original.id);
                if (!profile) return <span className="text-muted">—</span>;
                return (
                    <div className="flex items-center gap-2 whitespace-nowrap tabular-nums">
                        <strong className="font-semibold text-foreground">{profile.healthScore}%</strong>
                        <span className="inline-flex items-center gap-0.5 text-[0.6875rem] text-muted">
                            <BatteryCharging size={11} aria-hidden="true"/>
                            {profile.batteryStateOfHealthPct}%
                        </span>
                    </div>
                );
            },
        },
        {
            id: 'nextService',
            accessorFn: (uav: Uav) => healthByUavId.get(uav.id)?.predictedRemainingHours ?? 999999,
            header: isEn ? 'Next Service' : 'Hạn bảo dưỡng',
            cell: ({row}: { row: { original: Uav } }) => {
                const profile = healthByUavId.get(row.original.id);
                if (!profile) return <span className="text-muted">—</span>;
                const tier = uavHealthTierMeta(profile.healthTier, isEn);
                return (
                    <div className="flex items-center gap-1.5 whitespace-nowrap tabular-nums">
                        <span className={`inline-flex rounded-badge border px-1.5 py-0.5 text-[0.6875rem] font-semibold ${tier.tone}`}>
                            {tier.label}
                        </span>
                        <span className="text-[0.6875rem] text-muted">
                            {isEn ? 'In' : 'Còn'} {formatNumber(profile.predictedRemainingHours)} h
                        </span>
                    </div>
                );
            },
        },
        {
            id: 'actions',
            header: t('opsAssets.uav.actions'),
            enableSorting: false,
            enableHiding: false,
            cell: ({row}: { row: { original: Uav } }) => {
                const maintLabel = row.original.status === 'MAINTENANCE'
                    ? t('opsAssets.uav.completeMaintenance')
                    : t('opsAssets.uav.maintenance');
                return (
                    <div className="inline-flex items-center gap-1">
                        <button
                            type="button"
                            disabled={lifecycleBusy}
                            aria-label={t('opsAssets.uav.openDetail')}
                            title={t('opsAssets.uav.openDetail')}
                            onClick={() => openUav(row.original.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground disabled:opacity-50"
                        >
                            <Eye size={14} aria-hidden="true"/>
                        </button>
                        {can(row.original.status === 'MAINTENANCE' ? 'UAV_STATUS_UPDATE' : 'UAV_MAINTENANCE_CREATE') && (
                            <button
                                type="button"
                                disabled={lifecycleBusy}
                                aria-label={maintLabel}
                                title={maintLabel}
                                onClick={() => openUav(row.original.id, 'maintenance')}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground disabled:opacity-50"
                            >
                                <Wrench size={14} aria-hidden="true"/>
                            </button>
                        )}
                    </div>
                );
            },
        },
    ];
    const addUavAction = can('UAV_CREATE') ? (
        <Button size="sm" leftIcon={<Plus size={15}/>} onClick={() => setOpenCreate(true)}>
            {t('opsAssets.uav.add')}
        </Button>
    ) : undefined;
    return <div className="space-y-3">
        <UavHealthAnalyticsSection onSelectUav={(id, nextTab) => openUav(id, nextTab)} />
        <ModalDialog
            open={openCreate && can('UAV_CREATE')}
            onClose={() => setOpenCreate(false)}
            title={t('opsAssets.uav.add')}
            closeLabel={t('opsShared.state.close')}
            maxWidth="lg"
            footer={
                <>
                    <Button size="sm" variant="secondary" type="button" onClick={() => setOpenCreate(false)}>
                        {t('opsAssets.uav.closeForm')}
                    </Button>
                    <Button
                        size="sm"
                        type="submit"
                        form="uav-create-form"
                        disabled={create.isPending || !canSubmitUavCreate(form)}
                        isLoading={create.isPending}
                    >
                        {t('opsAssets.uav.create')}
                    </Button>
                </>
            }
        >
            <form
                id="uav-create-form"
                noValidate
                className="space-y-4"
                onSubmit={async event => {
                    event.preventDefault();
                    if (create.isPending) return;
                    try {
                        await create.mutateAsync(toUavCreatePayload(form));
                        setForm(emptyUavCreateDraft());
                        setOpenCreate(false);
                        await query.refetch();
                    } catch { /* visible below */
                    }
                }}
            >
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
                    <div className="flex flex-col gap-1.5 sm:col-span-2"><label className="text-xs font-semibold text-slate-700" htmlFor="uav-maker">{t('opsAssets.uav.manufacturer')}<RequiredMark/></label><Input id="uav-maker"
                                                                                                      aria-required
                                                                                                      error={createFieldErrors?.manufacturer}
                                                                                                      value={form.manufacturer}
                                                                                                      onChange={e => setForm({
                                                                                                          ...form,
                                                                                                          manufacturer: e.target.value
                                                                                                      })}/></div>
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="uav-registration">{t('opsAssets.uav.registrationNumber')}<RequiredMark/></label>
                        <Input id="uav-registration" aria-required maxLength={40} error={createFieldErrors?.registrationNumber} value={form.registrationNumber}
                               onChange={e => setForm({...form, registrationNumber: e.target.value})}/></div>
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="uav-weight">{t('opsAssets.uav.maxTakeoffWeight')}<RequiredMark/></label>
                        <Input id="uav-weight" aria-required type="number" min="0.001" step="0.001" error={createFieldErrors?.maxTakeoffWeightKg} value={form.maxTakeoffWeightKg}
                               onChange={e => setForm({...form, maxTakeoffWeightKg: e.target.value})}/></div>
                </div>
                {create.error && !createFieldErrors && <ErrorNotice error={create.error}/>}
            </form>
        </ModalDialog>
        <QueryState query={query}><DataTable label={t('opsAssets.uav.tableLabel')} data={rows} columns={columns} actions={addUavAction} maxHeightClass="max-h-none" filters={[{
            column: 'status',
            label: t('opsAssets.uav.status'),
            options: options(rows.map(row => row.status))
        }, {column: 'stationName', label: t('opsAssets.uav.station'), options: options(rows.map(row => row.stationName))}]}/></QueryState>
        {selected && <Drawer title={t('opsAssets.uav.detailTitle')} onClose={() => {
            if (!lifecycleBusy) {
                setSelected(undefined);
                syncUavUrl(undefined);
            }
        }} wide><QueryState query={detail}>{detail.data && <div className="flex flex-col gap-5">
            <Metadata
                items={[
                    [t('opsAssets.uav.model'), detail.data.model],
                    [t('opsAssets.uav.serial'), <span key="sn" className="font-mono">{detail.data.serialNumber}</span>],
                    [t('opsAssets.uav.manufacturer'), detail.data.manufacturer],
                    [t('opsAssets.uav.registrationNumber'), detail.data.registrationNumber || '—'],
                    [t('opsAssets.uav.maxTakeoffWeight'), detail.data.maxTakeoffWeightKg != null ? formatNumber(detail.data.maxTakeoffWeightKg) : '—'],
                    [t('opsAssets.uav.status'), <StatusBadge key="detail-status" status={detail.data.status}/>],
                    [t('opsAssets.uav.station'), detail.data.stationName || t('opsAssets.uav.unassigned')],
                ]}
            />
            {can('UAV_UPDATE') && <UavRegistrationForm key={detail.data.id} uav={detail.data} onSaved={refreshUav}/>}
            <UavHealthDetailBlock profile={healthByUavId.get(detail.data.id)}/>
            <div className="space-y-4 border-t border-border/70 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Tabs
                        items={[
                            {id: 'maintenance', label: t('opsAssets.uav.tabs.maintenance')},
                            {id: 'assignment', label: t('opsAssets.uav.tabs.assignment')},
                            {id: 'activity', label: t('opsAssets.uav.tabs.activity')},
                        ]}
                        value={tab}
                        onChange={value => {
                            if (!lifecycleBusy) {
                                setTab(value);
                                syncUavUrl(selected, value);
                            }
                        }}
                    />
                    {(tab === 'maintenance' || tab === 'assignment') && can('UAV_MAINTENANCE_VIEW') && (
                        <Link
                            href={`/operations/maintenance?uav=${toUavSlug(detail.data)}`}
                            className="inline-flex h-8 items-center rounded-control border border-border px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:text-slate-900"
                        >
                            {t('opsAssets.uav.openMaintenance')}
                        </Link>
                    )}
                </div>
                {(tab === 'maintenance' || tab === 'assignment') && ((tab === 'maintenance' ? can('UAV_MAINTENANCE_CREATE') || can('UAV_STATUS_UPDATE') : can('UAV_UPDATE')) ? (
                    <>
                        <UavLifecyclePanel
                            key={`${selected}-${tab}`}
                            uav={detail.data}
                            mode={tab}
                            stations={stations.error ? [] : stations.data || []}
                            canReadStations={can('STATION_VIEW')}
                            onRefresh={refreshUav}
                            onBusy={setLifecycleBusy}
                        />
                        {tab === 'assignment' && <ErrorNotice error={stations.error}/>}
                    </>
                ) : (
                    <p className="text-sm text-slate-600">{t('opsAssets.uav.noManagePermission')}</p>
                ))}
                {tab === 'activity' && (
                    <QueryState query={history}>
                        <div className="space-y-3">
                            {history.data?.content.map(item => (
                                <div key={item.id} className="border-b border-border/70 pb-3 text-sm">
                                    <strong>{(item.fromStatus ? displayLabel(item.fromStatus) : t('opsAssets.uav.newStatus')) + ' → ' + displayLabel(item.toStatus)}</strong>
                                    <p className="m-0 mt-0.5 text-xs text-slate-500">
                                        {formatDate(item.createdAt)} · {item.changedBy || '—'}{item.reason ? ' · ' + uavHistoryReason(item.reason, t) : ''}
                                    </p>
                                </div>
                            ))}
                            {!history.data?.content.length && (
                                <p className="text-sm text-slate-600">{t('opsAssets.uav.noHistory')}</p>
                            )}
                            <Pagination page={historyPage} pages={history.data?.totalPages} onPage={setHistoryPage}/>
                        </div>
                    </QueryState>
                )}
            </div>
        </div>}</QueryState></Drawer>}
    </div>;
}
