'use client';
import {useRef, useState} from 'react';
import {Button, Input} from '@/components/ui';
import {useAuth} from '@/providers/AuthContext';
import {useEquipmentMutations, useInventoryHistory} from '@/hooks/useInventory';
import {useCollection} from '@/hooks/useCollection';
import {DataTable, options} from '@/components/data/DataTable';
import {ErrorNotice, QueryState} from '@/components/data/WorkspaceState';
import {Pagination} from "@/components/data/ResourceState";
import {displayLabel, formatDate} from "@/lib/presentation";
import {
    canSubmitEquipmentCreate,
    canSubmitInventoryMovement,
    emptyEquipmentCreateDraft,
    emptyInventoryMovementDraft,
    EQUIPMENT_TYPES,
    equipmentFieldErrors,
    toEquipmentCreatePayload,
    toInventoryMovementPayload,
} from "@/forms/equipment-form";
import type {Equipment} from "@/types/resources";
import {OptionalMark, RequiredMark, stripFieldLabelMarker} from "@/components/shared/RequiredMark";
import {useI18n} from '@/providers/I18nContext';

type MovementAction = 'stock-in' | 'stock-out' | 'reserve' | 'release' | 'transfer';

const MOVEMENT_ACTIONS: readonly MovementAction[] = ['stock-in', 'stock-out', 'reserve', 'release', 'transfer'];

/** Each stock operation has its own permission (Phase 1 BA 8.2), so the form only offers what the user may do. */
const MOVEMENT_PERMISSION: Record<MovementAction, string> = {
    'stock-in': 'INVENTORY_STOCK_IN',
    'stock-out': 'INVENTORY_STOCK_OUT',
    reserve: 'INVENTORY_RESERVE',
    release: 'INVENTORY_RELEASE',
    transfer: 'INVENTORY_TRANSFER',
};

export function EquipmentPanel() {
    const {can} = useAuth();
    const {t} = useI18n();
    const collection = useCollection('equipment');
    const [historyPage, setHistoryPage] = useState(0);
    const history = useInventoryHistory(historyPage);
    const stations = useCollection('stations');
    const [openCreate, setOpenCreate] = useState(false);
    const [form, setForm] = useState(emptyEquipmentCreateDraft);
    const [movement, setMovement] = useState(emptyInventoryMovementDraft);
    const replay = useRef<{ payload: string; requestId: string } | null>(null);
    const [success, setSuccess] = useState('');
    const {create, move} = useEquipmentMutations();
    const createFieldErrors = equipmentFieldErrors(create.error);
    const moveFieldErrors = equipmentFieldErrors(move.error);
    const rows = collection.data || [];
    const columns = [
        {
            accessorKey: 'name',
            header: t('opsAssets.equipment.equipment'),
            cell: ({row}: { row: { original: Equipment } }) => <div><span
                className="font-semibold text-slate-900">{row.original.name}</span><span
                className="mt-0.5 block text-xs text-slate-500">{row.original.serialNumber || t('opsAssets.equipment.notSerialized')}</span></div>
        },
        {accessorKey: 'type', header: t('opsAssets.equipment.type')},
        {
            accessorKey: 'stationName',
            header: t('opsAssets.equipment.station'),
            cell: ({row}: { row: { original: Equipment } }) => row.original.stationName || t('opsAssets.equipment.unassigned')
        },
        {
            accessorKey: 'quantity',
            header: t('opsAssets.equipment.onHand'),
            cell: ({row}: { row: { original: Equipment } }) => <strong>{row.original.quantity}</strong>
        },
        {accessorKey: 'availableQuantity', header: t('opsAssets.equipment.available')},
        {accessorKey: 'reservedQuantity', header: t('opsAssets.equipment.reserved')},
    ];
    return <div className="space-y-5">
        {can('INVENTORY_ITEM_CREATE') && <div className="flex justify-end"><Button size="sm"
                                                                              onClick={() => setOpenCreate(value => !value)}>{openCreate ? t('opsAssets.shared.closeForm') : t('opsAssets.equipment.create')}</Button>
        </div>}
        {openCreate && can('INVENTORY_ITEM_CREATE') &&
            <form noValidate className="space-y-[0.875rem] rounded-panel border border-border bg-card p-[1rem]" onSubmit={async event => {
                event.preventDefault();
                if (create.isPending) return;
                try {
                    await create.mutateAsync(toEquipmentCreatePayload(form));
                    setForm(emptyEquipmentCreateDraft());
                    setOpenCreate(false);
                    await collection.refetch();
                } catch { /* visible below */
                }
            }}>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="equipment-name">{t('opsAssets.equipment.name')}<RequiredMark/></label><Input
                        id="equipment-name" aria-required error={createFieldErrors?.name} value={form.name}
                        onChange={event => setForm({...form, name: event.target.value})}/></div>
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="equipment-type">{t('opsAssets.equipment.type')}<RequiredMark/></label><select id="equipment-type"
                                                                                                     className="h-[2.25rem] w-full min-w-0 rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground"
                                                                                                     value={form.type}
                                                                                                     onChange={event => setForm({
                                                                                                         ...form,
                                                                                                         type: event.target.value
                                                                                                     })}>{EQUIPMENT_TYPES.map(type =>
                        <option key={type}>{type}</option>)}</select></div>
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="equipment-serial">{t('opsAssets.equipment.serial')}<OptionalMark/></label><Input
                        id="equipment-serial" error={createFieldErrors?.serialNumber} value={form.serialNumber}
                        onChange={event => setForm({...form, serialNumber: event.target.value})}/></div>
                </div>
                {can('STATION_VIEW') &&
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="equipment-station">{stripFieldLabelMarker(t('opsAssets.equipment.storageStation'))}<OptionalMark/></label><select id="equipment-station"
                                             className="h-[2.25rem] w-full min-w-0 rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground"
                                             disabled={create.isPending || stations.isPending || !!stations.error}
                                             value={form.stationId}
                                             onChange={event => setForm({...form, stationId: event.target.value})}>
                        <option value="">{t('opsAssets.equipment.noStation')}</option>
                        {stations.data?.filter(station => station.status === 'ACTIVE').map(station => <option
                            key={station.id} value={station.id}>{station.code} · {station.name}</option>)}
                    </select><ErrorNotice error={stations.error}/></div>}
                <div className="mt-6 flex flex-wrap justify-end"><Button size="sm" type="submit" disabled={create.isPending || !canSubmitEquipmentCreate(form)} isLoading={create.isPending}>{t('opsAssets.equipment.create')}</Button></div>
                {create.error && !createFieldErrors && <ErrorNotice error={create.error}/>}</form>}
        {MOVEMENT_ACTIONS.some(action => can(MOVEMENT_PERMISSION[action])) &&
            <form noValidate className="rounded-panel border border-border bg-card p-[1rem]" onSubmit={async event => {
                event.preventDefault();
                if (move.isPending) return;
                setSuccess('');
                const payload = JSON.stringify(movement);
                if (replay.current?.payload !== payload) replay.current = {payload, requestId: crypto.randomUUID()};
                try {
                    await move.mutateAsync(toInventoryMovementPayload(movement, replay.current.requestId));
                    replay.current = null;
                    setSuccess('opsAssets.equipment.movementRecorded');
                    setHistoryPage(0);
                    await collection.refetch();
                } catch { /* same request id is retained for safe retry */
                }
            }}><h3 className="mb-3 text-sm font-semibold text-slate-800">{t('opsAssets.equipment.movementTitle')}</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="movement-equipment">{t('opsAssets.equipment.equipment')}<RequiredMark/></label><select
                        id="movement-equipment" className="h-[2.25rem] w-full min-w-0 rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground" aria-required value={movement.id}
                        onChange={event => setMovement({...movement, id: event.target.value})}>
                        <option value="">{t('opsAssets.equipment.selectEquipment')}</option>
                        {rows.map(item => <option key={item.id} value={item.id}>{item.name} · #{item.id}</option>)}
                    </select></div>
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="movement-action">{t('opsAssets.equipment.action')}<RequiredMark/></label><select
                        id="movement-action" className="h-[2.25rem] w-full min-w-0 rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground" value={movement.action} onChange={event => setMovement({
                        ...movement,
                        action: event.target.value
                    })}>{[['stock-in', t('opsAssets.equipment.actions.stockIn')], ['stock-out', t('opsAssets.equipment.actions.stockOut')], ['reserve', t('opsAssets.equipment.actions.reserve')], ['release', t('opsAssets.equipment.actions.release')], ['transfer', t('opsAssets.equipment.actions.transfer')]].map(([value, label]) =>
                        <option key={value} value={value}
                                disabled={!can(MOVEMENT_PERMISSION[value as MovementAction]) || (value === 'transfer' && !can('STATION_VIEW'))}>{label}</option>)}</select>
                    </div>
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="movement-quantity">{t('opsAssets.equipment.quantity')}<RequiredMark/></label><Input
                        id="movement-quantity" aria-required type="number" step={1} error={moveFieldErrors?.quantity} value={movement.quantity}
                        onChange={event => setMovement({...movement, quantity: event.target.value})}/></div>
                    <div className="flex flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="movement-note">{t('opsAssets.equipment.note')}<OptionalMark/></label><Input id="movement-note"
                                                                                                     error={moveFieldErrors?.note}
                                                                                                     value={movement.note}
                                                                                                     onChange={event => setMovement({
                                                                                                         ...movement,
                                                                                                         note: event.target.value
                                                                                                     })}/></div>
                </div>
                {movement.action === 'transfer' &&
                    <div className="mt-3 flex max-w-sm flex-col gap-1.5"><label className="text-xs font-semibold text-slate-700" htmlFor="movement-station">{t('opsAssets.equipment.targetStation')}<RequiredMark/></label><select
                        id="movement-station" className="h-[2.25rem] w-full min-w-0 rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground" disabled={stations.isPending || !!stations.error || move.isPending}
                        aria-required value={movement.stationId}
                        onChange={event => setMovement({...movement, stationId: event.target.value})}>
                        <option value="">{t('opsAssets.equipment.selectTargetStation')}</option>
                        {stations.data?.filter(station => station.status === 'ACTIVE').map(station => <option
                            key={station.id} value={station.id}>{station.code}</option>)}</select></div>}
                <div className="mt-4 flex items-center gap-3"><Button size="sm" type="submit" isLoading={move.isPending}
                                                                      disabled={move.isPending || !canSubmitInventoryMovement(movement) || !can(MOVEMENT_PERMISSION[movement.action as MovementAction]) || (movement.action === 'transfer' && (!can('STATION_VIEW') || stations.isPending || !!stations.error))}>{t('opsAssets.equipment.record')}</Button>{success && <span role="status" className="text-sm text-uav-blue">{t(success)}</span>}
                </div>
                <ErrorNotice error={move.error}/></form>}
        <QueryState query={collection}><DataTable label={t('opsAssets.equipment.tableLabel')} data={rows} columns={columns} filters={[{
            column: 'type',
            label: t('opsAssets.equipment.type'),
            options: options(rows.map(row => row.type))
        }, {column: 'stationName', label: t('opsAssets.equipment.station'), options: options(rows.map(row => row.stationName))}]}/></QueryState>
        {can('INVENTORY_HISTORY_VIEW') && <section aria-label={t('opsAssets.equipment.history')} className="space-y-3"><h3
            className="text-base font-semibold text-slate-800">{t('opsAssets.equipment.history')}</h3><QueryState query={history}>
            <div className="max-h-[340px] overflow-auto bg-transparent">
                <table className="w-full min-w-[560px] border-separate border-spacing-0 bg-transparent text-sm">
                    <caption className="sr-only">{t('opsAssets.equipment.historyCaption')}</caption>
                    <thead>
                    <tr>
                        <th className="sticky top-0 z-10 whitespace-nowrap border-y border-border bg-background px-4 py-3 text-left text-xs font-semibold text-slate-600">{t('opsAssets.equipment.time')}</th>
                        <th className="sticky top-0 z-10 whitespace-nowrap border-y border-border bg-background px-4 py-3 text-left text-xs font-semibold text-slate-600">{t('opsAssets.equipment.equipment')}</th>
                        <th className="sticky top-0 z-10 whitespace-nowrap border-y border-border bg-background px-4 py-3 text-left text-xs font-semibold text-slate-600">{t('opsAssets.equipment.action')}</th>
                        <th className="sticky top-0 z-10 whitespace-nowrap border-y border-border bg-background px-4 py-3 text-left text-xs font-semibold text-slate-600">{t('opsAssets.equipment.quantity')}</th>
                        <th className="sticky top-0 z-10 whitespace-nowrap border-y border-border bg-background px-4 py-3 text-left text-xs font-semibold text-slate-600">{t('opsAssets.equipment.station')}</th>
                        <th className="sticky top-0 z-10 whitespace-nowrap border-y border-border bg-background px-4 py-3 text-left text-xs font-semibold text-slate-600">{t('opsAssets.equipment.handledBy')}</th>
                        <th className="sticky top-0 z-10 whitespace-nowrap border-y border-border bg-background px-4 py-3 text-left text-xs font-semibold text-slate-600">{t('opsAssets.equipment.note')}</th>
                    </tr>
                    </thead>
                    <tbody>{(history.data?.content || []).map(item => <tr key={item.id} className="transition-colors hover:bg-slate-900/[0.03]">
                        <td className="border-b border-border/70 px-4 py-3.5 align-middle text-slate-700">{formatDate(item.createdAt)}</td>
                        <td className="border-b border-border/70 px-4 py-3.5 align-middle font-semibold text-slate-900">{item.equipmentName}</td>
                        <td className="border-b border-border/70 px-4 py-3.5 align-middle text-slate-700">{displayLabel(item.type)}</td>
                        <td className="border-b border-border/70 px-4 py-3.5 align-middle text-slate-700">{item.quantity}</td>
                        <td className="border-b border-border/70 px-4 py-3.5 align-middle text-slate-700">{String(item.fromStationId || '—') + ' → ' + String(item.toStationId || '—')}</td>
                        <td className="border-b border-border/70 px-4 py-3.5 align-middle text-slate-700">{item.actor || '—'}</td>
                        <td className="border-b border-border/70 px-4 py-3.5 align-middle text-slate-700">{item.note || '—'}</td>
                    </tr>)}{!history.data?.content.length && <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-slate-500">{t('opsAssets.equipment.noHistory')}</td>
                    </tr>}</tbody>
                </table>
            </div>
            <Pagination page={historyPage} pages={history.data?.totalPages} onPage={setHistoryPage}/>
        </QueryState></section>}
    </div>;
}
