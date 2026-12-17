'use client';
import {useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {
    Button,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {Drawer, Tabs} from '@/components/data/Drawer';
import {EmptyState, LoadingRows} from '@/components/data/WorkspaceState';
import {useAuth} from '@/providers/AuthContext';
import {useCollection} from '@/hooks/useCollection';
import {useMaintenanceLists} from '@/hooks/useMaintenance';
import {useMaintenanceAction} from '@/hooks/useMaintenanceAction';
import {maintenanceError} from '@/utils/errors';
import type {MaintenanceSchedule} from "@/types/maintenance.types";
import {ActionFeedback, Feedback} from "@/components/maintenance/Feedback";
import {calendarDate, dueLabels, formatVnd, orderLabels} from "@/utils/maintenance-workflows";
import {toolbarSelectClass} from "@/components/maintenance/Fields";
import {ScheduleForm} from "@/components/maintenance/ScheduleForm";
import {OrderCreate} from "@/components/maintenance/OrderCreate";
import {OrderDetail} from "@/components/maintenance/OrderDetail";
import {resolveUavIdFromParam, toUavSlug} from "@/lib/url-slugs";
import {useI18n} from '@/providers/I18nContext';

export function MaintenanceWorkspace() {
    const {can} = useAuth();
    const {t, locale} = useI18n();
    const params = useSearchParams();
    const [tab, setTab] = useState('schedules');
    const [uavId, setUavId] = useState(() => resolveUavIdFromParam(params.get('uav'), params.get('uavId')));
    const [dueStatus, setDueStatus] = useState(''), [status, setStatus] = useState('');
    const [schedulePage, setSchedulePage] = useState(0), [orderPage, setOrderPage] = useState(0);
    const [scheduleForm, setScheduleForm] = useState<MaintenanceSchedule | 'new' | null>(null);
    const [orderForm, setOrderForm] = useState<MaintenanceSchedule | 'new' | null>(null);
    const [selectedOrder, setSelectedOrder] = useState<number>();
    const [changeActive, setChangeActive] = useState<MaintenanceSchedule | null>(null);
    const uavs = useCollection('uavs');
    const {schedules, orders, refresh} = useMaintenanceLists({
        uavId, dueStatus, status, schedulePage, orderPage,
        onPages: pages => {
            if (pages.schedulePage) setSchedulePage(pages.schedulePage);
            if (pages.orderPage) setOrderPage(pages.orderPage);
        },
    });
    const canCreate = can('UAV_MAINTENANCE_CREATE');
    const canUpdate = can('UAV_MAINTENANCE_UPDATE');
    const action = useMaintenanceAction(refresh);
    const query = tab === 'schedules' ? schedules : orders;
    return <div className="space-y-4">
        {!changeActive && <ActionFeedback action={action}/>}
        <Tabs items={[{id: 'schedules', label: t('opsAssets.maintenance.workspace.tabs.schedules')}, {id: 'orders', label: t('opsAssets.maintenance.workspace.tabs.orders')}]} value={tab}
              onChange={setTab}/>
        <div className="flex flex-wrap items-center gap-2 bg-transparent">
            <label className="inline-flex items-center">
                <span className="sr-only">{t('opsAssets.maintenance.workspace.filterUav')}</span>
                <select
                    aria-label={t('opsAssets.maintenance.workspace.filterUav')}
                    className={toolbarSelectClass}
                    value={uavId}
                    onChange={event => {
                        const nextUavId = event.target.value;
                        setUavId(nextUavId);
                        setSchedulePage(0);
                        setOrderPage(0);
                        if (typeof window !== 'undefined') {
                            const matched = uavs.data?.find(item => String(item.id) === nextUavId);
                            const nextUrl = nextUavId
                                ? `${window.location.pathname}?uav=${matched ? toUavSlug(matched) : nextUavId}`
                                : window.location.pathname;
                            window.history.replaceState(null, '', nextUrl);
                        }
                    }}
                >
                    <option value="">{t('opsAssets.maintenance.workspace.filterUav')}: {t('opsAssets.maintenance.workspace.allUavs')}</option>
                    {uavs.data?.map(uav => <option key={uav.id} value={uav.id}>{uav.serialNumber}</option>)}
                    {uavId && !uavs.data?.some(uav => String(uav.id) === uavId) && (
                        <option value={uavId}>{t('opsAssets.maintenance.fields.uavNumber', {id: uavId})}</option>
                    )}
                </select>
            </label>
            {tab === 'schedules' ? (
                <label className="inline-flex items-center">
                    <span className="sr-only">{t('opsAssets.maintenance.workspace.filterDue')}</span>
                    <select
                        aria-label={t('opsAssets.maintenance.workspace.filterDue')}
                        className={toolbarSelectClass}
                        value={dueStatus}
                        onChange={event => {
                            setDueStatus(event.target.value);
                            setSchedulePage(0);
                        }}
                    >
                        <option value="">{t('opsAssets.maintenance.workspace.filterDue')}: {t('opsAssets.maintenance.workspace.allSchedules')}</option>
                        {Object.keys(dueLabels).map(value => (
                            <option key={value} value={value}>{t(`opsAssets.maintenance.due.${value}`)}</option>
                        ))}
                    </select>
                </label>
            ) : (
                <label className="inline-flex items-center">
                    <span className="sr-only">{t('opsAssets.maintenance.workspace.filterStatus')}</span>
                    <select
                        aria-label={t('opsAssets.maintenance.workspace.filterStatus')}
                        className={toolbarSelectClass}
                        value={status}
                        onChange={event => {
                            setStatus(event.target.value);
                            setOrderPage(0);
                        }}
                    >
                        <option value="">{t('opsAssets.maintenance.workspace.filterStatus')}: {t('opsAssets.maintenance.workspace.allStatuses')}</option>
                        {Object.keys(orderLabels).map(value => (
                            <option key={value} value={value}>{t(`opsAssets.maintenance.orderStatus.${value}`)}</option>
                        ))}
                    </select>
                </label>
            )}
            {canCreate && (
                <div className="ml-auto">
                    <Button
                        type="button"
                        size="sm"
                        className="h-9"
                        disabled={action.blocked}
                        onClick={() => tab === 'schedules' ? setScheduleForm('new') : setOrderForm('new')}
                    >
                        {tab === 'schedules' ? t('opsAssets.maintenance.workspace.createSchedule') : t('opsAssets.maintenance.workspace.createOrder')}
                    </Button>
                </div>
            )}
        </div>
        {uavs.error && can('UAV_VIEW') && <div className="space-y-2"><Feedback
            error={t('opsAssets.maintenance.workspace.uavsError')}/><Button
            type="button" variant="outline" onClick={() => void uavs.refetch()}>{t('opsAssets.maintenance.workspace.reloadUavs')}</Button></div>}
        {query.error ? <div className="space-y-3"><Feedback error={maintenanceError(query.error, t)}/><Button type="button"
                                                                                                           variant="outline"
                                                                                                           onClick={() => void query.refetch()}>{t('opsAssets.maintenance.workspace.reloadList')}</Button></div> : query.isPending ? <LoadingRows/> : <>
            {tab === 'schedules' ? <section aria-label={t('opsAssets.maintenance.workspace.scheduleList')} className="space-y-3">
                <SystemTable
                    label={t('opsAssets.maintenance.workspace.scheduleList')}
                    maxHeightClass="max-h-[calc(100dvh-18.125rem)]"
                    minWidthClass="min-w-[51.25rem]"
                    isEmpty={!schedules.data?.content.length}
                    empty={
                        <EmptyState
                            title={t('opsAssets.maintenance.workspace.noSchedules')}
                            detail={t('opsAssets.maintenance.workspace.noSchedulesDetail')}
                            action={canCreate ? (
                                <Button type="button" size="sm" disabled={action.blocked} onClick={() => setScheduleForm('new')}>
                                    {t('opsAssets.maintenance.workspace.createSchedule')}
                                </Button>
                            ) : undefined}
                        />
                    }
                    footer={
                        <MaintenanceTableFooter
                            page={schedulePage}
                            pages={schedules.data?.totalPages}
                            count={schedules.data?.content.length ?? 0}
                            total={schedules.data?.totalElements ?? 0}
                            isFetching={schedules.isFetching}
                            onPage={setSchedulePage}
                        />
                    }
                >
                    <SystemTableHead>
                        <tr>
                            <SystemTableTh>{t('opsAssets.maintenance.workspace.col.schedule')}</SystemTableTh>
                            <SystemTableTh>UAV</SystemTableTh>
                            <SystemTableTh>{t('opsAssets.maintenance.workspace.interval')}</SystemTableTh>
                            <SystemTableTh>{t('opsAssets.maintenance.workspace.nextDue')}</SystemTableTh>
                            <SystemTableTh>{t('opsAssets.maintenance.workspace.lastCompleted')}</SystemTableTh>
                            <SystemTableTh>{t('opsAssets.maintenance.workspace.col.status')}</SystemTableTh>
                            <SystemTableTh>{t('opsAssets.maintenance.workspace.col.actions')}</SystemTableTh>
                        </tr>
                    </SystemTableHead>
                    <SystemTableBody>
                        {(schedules.data?.content ?? []).map(schedule => (
                            <SystemTableRow key={schedule.id}>
                                <SystemTableTd className="min-w-[13.75rem]">
                                    <strong className="block break-words text-slate-900">{schedule.title}</strong>
                                    <small className="text-xs text-slate-500">{t('opsAssets.maintenance.workspace.scheduleNumber', {id: schedule.id})}</small>
                                </SystemTableTd>
                                <SystemTableTd className="whitespace-nowrap font-mono">{schedule.uavSerialNumber}</SystemTableTd>
                                <SystemTableTd className="whitespace-nowrap">{t('opsAssets.maintenance.workspace.intervalDays', {days: schedule.intervalDays})}</SystemTableTd>
                                <SystemTableTd className="whitespace-nowrap tabular-nums">{calendarDate(schedule.nextDueDate, t, locale)}</SystemTableTd>
                                <SystemTableTd className="whitespace-nowrap tabular-nums">{calendarDate(schedule.lastCompletedDate, t, locale)}</SystemTableTd>
                                <SystemTableTd>
                                    <span
                                        data-due-status={schedule.dueStatus}
                                        className={`inline-block whitespace-nowrap rounded-badge px-2.5 py-0.5 text-xs font-semibold ${schedule.dueStatus === 'OVERDUE' ? 'bg-red-50 text-red-800' : schedule.dueStatus === 'DUE' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-700'}`}
                                    >
                                        {t(`opsAssets.maintenance.due.${schedule.dueStatus}`)}
                                    </span>
                                    {!schedule.active && (
                                        <span className="ml-1.5 inline-block rounded-badge bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500">
                                            {t('opsAssets.maintenance.workspace.col.paused')}
                                        </span>
                                    )}
                                </SystemTableTd>
                                <SystemTableTd>
                                    <div className="flex flex-wrap gap-1.5">
                                        {canUpdate && (
                                            <>
                                                <Button type="button" variant="outline" size="sm" disabled={action.blocked || schedules.isFetching}
                                                        onClick={() => setScheduleForm(schedule)}>{t('opsAssets.maintenance.workspace.editSchedule')}</Button>
                                                <Button type="button" variant="outline" size="sm" disabled={action.blocked || schedules.isFetching}
                                                        onClick={() => setChangeActive(schedule)}>{schedule.active ? t('opsAssets.maintenance.workspace.pauseSchedule') : t('opsAssets.maintenance.workspace.activateSchedule')}</Button>
                                            </>
                                        )}
                                        {canCreate && schedule.active && (
                                            <Button type="button" size="sm" disabled={action.blocked || schedules.isFetching}
                                                    onClick={() => setOrderForm(schedule)}>{t('opsAssets.maintenance.workspace.orderFromSchedule')}</Button>
                                        )}
                                    </div>
                                </SystemTableTd>
                            </SystemTableRow>
                        ))}
                    </SystemTableBody>
                </SystemTable>
            </section> :
                <section aria-label={t('opsAssets.maintenance.workspace.orderList')} className="space-y-3">
                    <SystemTable
                        label={t('opsAssets.maintenance.workspace.orderList')}
                        maxHeightClass="max-h-[calc(100dvh-18.125rem)]"
                        minWidthClass="min-w-[51.25rem]"
                        isEmpty={!orders.data?.content.length}
                        empty={
                            <EmptyState
                                title={t('opsAssets.maintenance.workspace.noOrders')}
                                detail={t('opsAssets.maintenance.workspace.noOrdersDetail')}
                                action={canCreate ? (
                                    <Button type="button" size="sm" disabled={action.blocked} onClick={() => setOrderForm('new')}>
                                        {t('opsAssets.maintenance.workspace.createOrder')}
                                    </Button>
                                ) : undefined}
                            />
                        }
                        footer={
                            <MaintenanceTableFooter
                                page={orderPage}
                                pages={orders.data?.totalPages}
                                count={orders.data?.content.length ?? 0}
                                total={orders.data?.totalElements ?? 0}
                                isFetching={orders.isFetching}
                                onPage={setOrderPage}
                            />
                        }
                    >
                        <SystemTableHead>
                            <tr>
                                <SystemTableTh>{t('opsAssets.maintenance.workspace.col.order')}</SystemTableTh>
                                <SystemTableTh>UAV</SystemTableTh>
                                <SystemTableTh>{t('opsAssets.maintenance.workspace.col.planned')}</SystemTableTh>
                                <SystemTableTh>{t('opsAssets.maintenance.workspace.col.technician')}</SystemTableTh>
                                <SystemTableTh align="right">{t('opsAssets.maintenance.workspace.col.cost')}</SystemTableTh>
                                <SystemTableTh>{t('opsAssets.maintenance.workspace.col.status')}</SystemTableTh>
                                <SystemTableTh>{t('opsAssets.maintenance.workspace.col.actions')}</SystemTableTh>
                            </tr>
                        </SystemTableHead>
                        <SystemTableBody>
                            {(orders.data?.content ?? []).map(order => (
                                <SystemTableRow key={order.id}>
                                    <SystemTableTd className="min-w-[13.75rem]">
                                        <strong className="block break-words text-slate-900">{order.title}</strong>
                                        <small className="text-xs text-slate-500">{t('opsAssets.maintenance.workspace.orderNumber', {id: order.id})}</small>
                                    </SystemTableTd>
                                    <SystemTableTd className="whitespace-nowrap font-mono">{order.uavSerialNumber}</SystemTableTd>
                                    <SystemTableTd className="whitespace-nowrap tabular-nums">{calendarDate(order.plannedDate, t, locale)}</SystemTableTd>
                                    <SystemTableTd>{order.technicianName}</SystemTableTd>
                                    <SystemTableTd align="right" className="whitespace-nowrap font-semibold tabular-nums">{formatVnd(order.totalMaterialCost, t, locale)}</SystemTableTd>
                                    <SystemTableTd>
                                        <span className="inline-block whitespace-nowrap rounded-badge bg-slate-100 px-2.5 py-0.5 text-xs font-semibold">
                                            {t(`opsAssets.maintenance.orderStatus.${order.status}`)}
                                        </span>
                                    </SystemTableTd>
                                    <SystemTableTd>
                                        <Button type="button" variant="outline" size="sm"
                                                onClick={() => setSelectedOrder(order.id)}>{t('opsAssets.maintenance.workspace.openOrder')}</Button>
                                    </SystemTableTd>
                                </SystemTableRow>
                            ))}
                        </SystemTableBody>
                    </SystemTable>
                </section>}
        </>}
        {scheduleForm && <ScheduleForm schedule={scheduleForm === 'new' ? undefined : scheduleForm} uavId={uavId}
                                       uavs={uavs.data || []} canRead={can('UAV_VIEW')}
                                       onClose={() => setScheduleForm(null)} refresh={refresh}/>}
        {orderForm &&
            <OrderCreate schedule={orderForm === 'new' ? undefined : orderForm} uavId={uavId} uavs={uavs.data || []}
                         canRead={can('UAV_VIEW')} onClose={() => setOrderForm(null)} onCreated={order => {
                setOrderForm(null);
                setTab('orders');
                setSelectedOrder(order.id);
            }} refresh={refresh}/>}
        {selectedOrder &&
            <OrderDetail id={selectedOrder} onClose={() => setSelectedOrder(undefined)} refreshLists={refresh}/>}
        {changeActive &&
            <Drawer title={changeActive.active ? t('opsAssets.maintenance.workspace.pauseTitle') : t('opsAssets.maintenance.workspace.activateTitle')} onClose={() => {
                if (!action.busy) setChangeActive(null);
            }}>
                <div className="space-y-4"><ActionFeedback action={action}/><p>
                    <strong>{changeActive.title}</strong> · {changeActive.uavSerialNumber}</p><p
                    className="text-sm text-slate-600">{changeActive.active ? t('opsAssets.maintenance.workspace.pauseNote') : t('opsAssets.maintenance.workspace.activateNote')}</p>
                    <div className="flex flex-wrap gap-3"><Button type="button" variant="outline" disabled={action.busy}
                                                                  onClick={() => setChangeActive(null)}>{t('opsAssets.maintenance.workspace.keep')}</Button><Button type="button" disabled={action.blocked}
                                             onClick={() => void action.run(async service => {
                                                 try {
                                                     return await service.updateSchedule(changeActive, {
                                                         title: changeActive.title,
                                                         intervalDays: String(changeActive.intervalDays),
                                                         nextDueDate: changeActive.nextDueDate
                                                     }, !changeActive.active);
                                                 } finally {
                                                     setChangeActive(null);
                                                 }
                                             }, changeActive.active ? 'opsAssets.maintenance.workspace.paused' : 'opsAssets.maintenance.workspace.activated')}>{changeActive.active ? t('opsAssets.maintenance.workspace.confirmPause') : t('opsAssets.maintenance.workspace.confirmActivate')}</Button>
                    </div>
                </div>
            </Drawer>}
    </div>;
}

function MaintenanceTableFooter({
    page,
    pages,
    count,
    total,
    isFetching,
    onPage,
}: {
    page: number;
    pages?: number;
    count: number;
    total: number;
    isFetching: boolean;
    onPage: (page: number) => void;
}) {
    const {t} = useI18n();
    if (!total && !count) return null;
    const totalDisplay = total || count;
    const start = page * 20 + 1;
    const end = Math.min(page * 20 + count, totalDisplay);
    return (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-transparent py-2.5 text-xs text-muted tabular-nums">
            <span role="status">
                {start}–{end} / {totalDisplay}
                {isFetching ? t('opsAssets.maintenance.workspace.updating') : ''}
            </span>
            {pages !== undefined && pages > 0 && (
                <div className="flex items-center gap-1.5">
                    <Button
                        size="sm"
                        variant="ghost"
                        disabled={page === 0}
                        aria-label={t('opsShared.state.previousPage')}
                        title={t('opsShared.state.previousPage')}
                        onClick={() => onPage(page - 1)}
                        className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                    >
                        <ChevronLeft size={14} aria-hidden="true"/>
                    </Button>
                    <span className="min-w-[3.5rem] text-center font-medium text-foreground">
                        {page + 1} / {pages}
                    </span>
                    <Button
                        size="sm"
                        variant="ghost"
                        disabled={page + 1 >= pages}
                        aria-label={t('opsShared.state.nextPage')}
                        title={t('opsShared.state.nextPage')}
                        onClick={() => onPage(page + 1)}
                        className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                    >
                        <ChevronRight size={14} aria-hidden="true"/>
                    </Button>
                </div>
            )}
        </footer>
    );
}
