'use client';

import {useMemo, useState} from 'react';
import {Edit3, Eye, Plus, Trash2} from 'lucide-react';
import {Button, ModalDialog, StatusBadge} from '@/components/ui';
import {useAuth} from '@/providers/AuthContext';
import {useStationMutations} from '@/hooks/useStations';
import {useCollection} from '@/hooks/useCollection';
import {DataTable, options} from '@/components/data/DataTable';
import {ErrorNotice, QueryState} from '@/components/data/WorkspaceState';
import {
    canSubmitStation,
    emptyStationDraft,
    stationFieldErrors,
    toStationPayload,
} from '@/forms/station-form';
import type {Station} from '@/types/resources';
import {resolveStationIdFromParam, toStationSlug} from '@/lib/url-slugs';
import {useI18n} from '@/providers/I18nContext';
import {useStationsWeather} from '@/hooks/useWeather';
import {StationWeatherCell} from '@/components/weather/StationWeatherCell';
import {StationFormDrawer, StationFormFields} from '@/components/station/StationFormDrawer';

export function StationPanel() {
    const {can} = useAuth();
    const {t} = useI18n();
    const query = useCollection('stations');
    const weather = useStationsWeather();
    const weatherByStation = new Map((weather.data ?? []).map(item => [item.stationId, item]));
    const [selected, setSelected] = useState<{id: number; action: 'view' | 'edit' | 'remove'}>();
    const [openCreate, setOpenCreate] = useState(false);
    const [form, setForm] = useState(emptyStationDraft);

    const {create} = useStationMutations();
    const createFieldErrors = stationFieldErrors(create.error);
    const rows = useMemo(() => query.data ?? [], [query.data]);

    const syncStationUrl = (stationId?: number) => {
        if (typeof window === 'undefined') return;
        if (!stationId) {
            window.history.replaceState(null, '', window.location.pathname);
            return;
        }
        const matched = rows.find(item => item.id === stationId);
        const slug = matched ? toStationSlug(matched) : String(stationId);
        const search = new URLSearchParams();
        search.set('station', slug);
        window.history.replaceState(null, '', `${window.location.pathname}?${search.toString()}`);
    };

    // Deep-link ?station=HN-01 opens that station once the list has loaded.
    const [deepLinkHandled, setDeepLinkHandled] = useState(false);
    if (!deepLinkHandled && rows.length > 0 && typeof window !== 'undefined') {
        setDeepLinkHandled(true);
        const params = new URLSearchParams(window.location.search);
        const resolved = selected === undefined
            ? resolveStationIdFromParam(params.get('station') || params.get('stationId'), rows)
            : undefined;
        if (resolved) {
            setSelected({id: resolved, action: 'view'});
        }
    }

    const columns = [
        {
            accessorKey: 'code',
            header: t('opsAssets.station.code'),
            cell: ({row}: { row: { original: Station } }) => <span className="font-semibold text-slate-900">{row.original.code}</span>,
        },
        {accessorKey: 'name', header: t('opsAssets.station.name')},
        {
            accessorKey: 'address',
            header: t('opsAssets.station.address'),
            cell: ({row}: { row: { original: Station } }) => row.original.address || '—',
        },
        {
            accessorKey: 'coordinates',
            header: t('opsAssets.station.coordinates'),
            cell: ({row}: { row: { original: Station } }) =>
                row.original.latitude != null && row.original.longitude != null
                    ? `${row.original.latitude.toFixed(4)}, ${row.original.longitude.toFixed(4)}`
                    : '—',
        },
        {
            accessorKey: 'status',
            header: t('opsAssets.shared.status'),
            cell: ({row}: { row: { original: Station } }) => <StatusBadge status={row.original.status}/>,
        },
        {
            id: 'weather',
            header: t('weather.preflight.stationColumn'),
            enableSorting: false,
            cell: ({row}: { row: { original: Station } }) => (
                <StationWeatherCell summary={weatherByStation.get(row.original.id)} loading={weather.isPending && weather.fetchStatus !== 'idle'}/>
            ),
        },
        {
            id: 'actions',
            header: t('opsAssets.shared.actions'),
            enableSorting: false,
            enableHiding: false,
            cell: ({row}: { row: { original: Station } }) => (
                <div className="inline-flex items-center gap-1">
                    <button
                        type="button"
                        aria-label={t('opsAssets.shared.openDetail')}
                        title={t('opsAssets.shared.openDetail')}
                        onClick={() => {
                            setSelected({id: row.original.id, action: 'view'});
                            syncStationUrl(row.original.id);
                        }}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground"
                    >
                        <Eye size={14} aria-hidden="true"/>
                    </button>
                    {can('STATION_UPDATE') && (
                        <button
                            type="button"
                            aria-label={t('opsAssets.station.edit')}
                            title={t('opsAssets.station.edit')}
                            onClick={() => {
                                setSelected({id: row.original.id, action: 'edit'});
                                syncStationUrl(row.original.id);
                            }}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground"
                        >
                            <Edit3 size={14} aria-hidden="true"/>
                        </button>
                    )}
                    {can('STATION_STATUS_UPDATE') && (
                        <button
                            type="button"
                            aria-label={t('opsAssets.station.remove')}
                            title={t('opsAssets.station.remove')}
                            onClick={() => {
                                setSelected({id: row.original.id, action: 'remove'});
                                syncStationUrl(row.original.id);
                            }}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-danger/10 hover:text-danger"
                        >
                            <Trash2 size={14} aria-hidden="true"/>
                        </button>
                    )}
                </div>
            ),
        },
    ];

    const createAction = can('STATION_CREATE') ? (
        <Button size="sm" leftIcon={<Plus size={15}/>} onClick={() => setOpenCreate(true)}>
            {t('opsAssets.station.create')}
        </Button>
    ) : undefined;

    return (
        <div className="space-y-5">
            <QueryState query={query}>
                <DataTable
                    label={t('opsAssets.station.tableLabel')}
                    data={rows}
                    columns={columns}
                    actions={createAction}
                    maxHeightClass="max-h-none"
                    filters={[{column: 'status', label: t('opsAssets.shared.status'), options: options(rows.map(row => row.status))}]}
                />
            </QueryState>

            <ModalDialog
                open={openCreate && can('STATION_CREATE')}
                onClose={() => setOpenCreate(false)}
                title={t('opsAssets.station.create')}
                closeLabel={t('opsShared.state.close')}
                maxWidth="xl"
                footer={
                    <>
                        <Button size="sm" variant="secondary" type="button" onClick={() => setOpenCreate(false)}>
                            {t('opsAssets.station.cancel')}
                        </Button>
                        <Button
                            size="sm"
                            type="submit"
                            form="station-create-form"
                            disabled={create.isPending || !canSubmitStation(form)}
                            isLoading={create.isPending}
                        >
                            {t('opsAssets.station.create')}
                        </Button>
                    </>
                }
            >
                <form
                    id="station-create-form"
                    noValidate
                    className="space-y-4"
                    onSubmit={async event => {
                        event.preventDefault();
                        if (create.isPending) return;
                        try {
                            await create.mutateAsync(toStationPayload(form));
                            setForm(emptyStationDraft());
                            setOpenCreate(false);
                            await query.refetch();
                        } catch { /* Shown below. */ }
                    }}
                >
                    <StationFormFields idPrefix="station" draft={form} errors={createFieldErrors} onChange={setForm}/>
                    {create.error && !createFieldErrors && <ErrorNotice error={create.error}/>}
                </form>
            </ModalDialog>

            {selected && (
                <StationFormDrawer
                    key={`${selected.id}-${selected.action}`}
                    stationId={selected.id}
                    initialAction={selected.action}
                    onClose={() => {
                        setSelected(undefined);
                        syncStationUrl(undefined);
                    }}
                    onListMutated={() => query.refetch()}
                    onDeleted={() => {
                        setSelected(undefined);
                        syncStationUrl(undefined);
                    }}
                />
            )}
        </div>
    );
}
