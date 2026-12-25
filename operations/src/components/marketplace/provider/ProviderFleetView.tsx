'use client';

import {useState} from 'react';
import Link from 'next/link';
import {
    CheckCircle2,
    Edit3,
    Plane,
    PlaneTakeoff,
    Plus,
    RefreshCw,
    ShieldAlert,
    Trash2,
    Wrench,
} from 'lucide-react';
import {
    Alert,
    Button,
    ModalDialog,
    OptionalMark,
    RequiredMark,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTablePagination,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {
    useMyProviderFleet,
    useMyProviderProfile,
    useProviderFleetActions,
} from '@/hooks/useMarketplace';
import {
    extractActionableError,
    initialUavForm,
    normalizeUavStatusCardKey,
    sanitizeEntityName,
    sanitizeMarketplaceText,
    UAV_STATUS_CODES,
} from '@/forms/marketplace-forms';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import type {
    ProviderUav,
    ProviderUavCreateInput,
    ProviderUavStatus,
} from '@/types/marketplace.types';

const INPUT_CLASS =
    'h-[2.25rem] w-full rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20';

export function ProviderFleetView() {
    const {t, formatNumber} = useI18n();
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;
    const fleetQuery = useMyProviderFleet(true);
    const {registerUav, updateUav, deleteUav} = useProviderFleetActions();
    const isMutating = registerUav.isPending || updateUav.isPending || deleteUav.isPending;

    const [filter, setFilter] = useState<'ALL' | 'READY' | 'FLYING' | 'MAINTENANCE'>('ALL');
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(10);
    const [showForm, setShowForm] = useState(false);
    const [editingUavId, setEditingUavId] = useState<number | null>(null);
    const [uavForm, setUavForm] = useState<ProviderUavCreateInput>(initialUavForm);
    const [errorMsg, setErrorMsg] = useState('');

    const uavs = fleetQuery.data?.uavs ?? [];
    const counts = {
        ALL: uavs.length,
        READY: uavs.filter(u => normalizeUavStatusCardKey(u.status) === 'READY').length,
        FLYING: uavs.filter(u => normalizeUavStatusCardKey(u.status) === 'FLYING').length,
        MAINTENANCE: uavs.filter(u => normalizeUavStatusCardKey(u.status) === 'MAINTENANCE').length,
    };

    const filteredUavs = filter === 'ALL'
        ? uavs
        : uavs.filter(u => normalizeUavStatusCardKey(u.status) === filter);

    const pageCount = Math.max(1, Math.ceil(filteredUavs.length / pageSize));
    const safePageIndex = Math.min(pageIndex, pageCount - 1);
    const pagedUavs = filteredUavs.slice(safePageIndex * pageSize, (safePageIndex + 1) * pageSize);

    const openAdd = () => {
        setErrorMsg('');
        setEditingUavId(null);
        setUavForm(initialUavForm());
        setShowForm(true);
    };

    const openEdit = (uav: ProviderUav) => {
        setErrorMsg('');
        setEditingUavId(uav.id);
        const mappedStatus: ProviderUavStatus =
            normalizeUavStatusCardKey(uav.status) === 'FLYING'
                ? 'IN_USE'
                : normalizeUavStatusCardKey(uav.status) === 'MAINTENANCE'
                  ? 'MAINTENANCE'
                  : 'AVAILABLE';
        setUavForm({
            model: sanitizeEntityName(uav.model),
            serialNumber: sanitizeEntityName(uav.serialNumber),
            manufacturer: sanitizeEntityName(uav.manufacturer),
            registrationNumber: uav.registrationNumber ?? '',
            maxTakeoffWeightKg: uav.maxTakeoffWeightKg ?? null,
            status: mappedStatus,
        });
        setShowForm(true);
    };

    const handleSaveUav = async (e: React.FormEvent) => {
        e.preventDefault();
        if (registerUav.isPending || updateUav.isPending) return;
        setErrorMsg('');
        if (!uavForm.model.trim() || !uavForm.serialNumber.trim() || !uavForm.registrationNumber.trim() || !uavForm.maxTakeoffWeightKg) return;
        try {
            const payload = {
                model: uavForm.model.trim(),
                serialNumber: uavForm.serialNumber.trim(),
                manufacturer: uavForm.manufacturer.trim() || 'DJI Enterprise',
                registrationNumber: uavForm.registrationNumber.trim(),
                maxTakeoffWeightKg: uavForm.maxTakeoffWeightKg,
                status: uavForm.status ?? 'AVAILABLE',
            };
            if (editingUavId != null) {
                await updateUav.mutateAsync({id: editingUavId, payload});
            } else {
                await registerUav.mutateAsync(payload);
            }
            setUavForm(initialUavForm());
            setEditingUavId(null);
            setShowForm(false);
        } catch (err) {
            setErrorMsg(extractActionableError(err, t('opsMarketplace.common.retry')));
        }
    };

    const handleStatusChange = async (uav: ProviderUav, status: ProviderUavStatus) => {
        if (updateUav.isPending) return;
        setErrorMsg('');
        try {
            await updateUav.mutateAsync({id: uav.id, payload: {status}});
        } catch (err) {
            setErrorMsg(extractActionableError(err, t('opsMarketplace.common.retry')));
        }
    };

    const handleDelete = async (id: number) => {
        if (deleteUav.isPending) return;
        if (!(await confirmDialog({description: t('opsMarketplace.common.deleteConfirm'), confirmLabel: t('opsMarketplace.common.delete'), cancelLabel: t('opsMarketplace.common.cancel')}))) return;
        setErrorMsg('');
        try {
            await deleteUav.mutateAsync(id);
        } catch (err) {
            setErrorMsg(extractActionableError(err, t('opsMarketplace.common.retry')));
        }
    };

    return (
        <ProviderStudioShell
            title={t('opsMarketplace.fleet.uavs.title')}
            activeResource="providerFleet"
        >
            {profileQuery.isLoading || fleetQuery.isLoading ? (
                <div className="w-full space-y-[1rem]" role="status" aria-label={t('opsMarketplace.common.loading')}>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[1, 2, 3, 4].map(n => (
                            <div key={n} className="h-16 animate-pulse rounded-panel bg-slate-200/70"/>
                        ))}
                    </div>
                    <div className="h-56 animate-pulse rounded-panel bg-slate-200/70"/>
                </div>
            ) : !profile && uavs.length === 0 ? (
                <div className="mx-auto max-w-xl rounded-panel border border-border bg-card p-6 text-center" role="status">
                    <Plane size={28} className="mx-auto text-primary" aria-hidden="true"/>
                    <h2 className="m-0 mt-2 text-base font-semibold text-slate-900">
                        {t('opsMarketplace.common.requiredOnboardingTitle')}
                    </h2>
                    <p className="m-0 mt-1 text-[0.8125rem] text-slate-600">
                        {t('opsMarketplace.common.requiredOnboardingDesc')}
                    </p>
                    <Link
                        href="/operations/provider/onboarding"
                        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-5 text-xs font-semibold whitespace-nowrap text-white"
                    >
                        {t('opsMarketplace.common.goToOnboarding')}
                    </Link>
                </div>
            ) : fleetQuery.isError ? (
                <div className="mx-auto max-w-xl rounded-panel border border-border bg-card p-6 text-center" role="alert">
                    <ShieldAlert size={28} className="mx-auto text-danger" aria-hidden="true"/>
                    <p className="m-0 mt-2 text-sm font-semibold text-slate-900">
                        {extractActionableError(fleetQuery.error, t('opsMarketplace.common.retry'))}
                    </p>
                    <Button type="button" variant="secondary" className="mt-4" onClick={() => void fleetQuery.refetch()}>
                        <RefreshCw size={14} className="mr-1.5 inline" aria-hidden="true"/>
                        {t('opsMarketplace.common.retry')}
                    </Button>
                </div>
            ) : (
                <div className="w-full space-y-[1rem]">
                    <div className="flex flex-wrap items-center justify-between gap-[0.75rem]">
                        <div className="inline-flex w-fit flex-wrap items-center gap-[0.125rem] rounded-control bg-slate-200/70 p-[0.1875rem]" role="tablist">
                            {([
                                {key: 'ALL' as const, icon: Plane},
                                {key: 'READY' as const, icon: CheckCircle2},
                                {key: 'FLYING' as const, icon: PlaneTakeoff},
                                {key: 'MAINTENANCE' as const, icon: Wrench},
                            ]).map(item => {
                                const Icon = item.icon;
                                const active = filter === item.key;
                                return (
                                    <button
                                        key={item.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => {
                                            setFilter(item.key);
                                            setPageIndex(0);
                                        }}
                                        className={`inline-flex cursor-pointer items-center gap-[0.375rem] rounded-control px-[0.625rem] py-[0.3125rem] text-[0.8125rem] font-medium whitespace-nowrap transition-colors ${
                                            active
                                                ? 'bg-card text-foreground'
                                                : 'text-muted hover:text-foreground'
                                        }`}
                                    >
                                        <Icon size={14} aria-hidden="true"/>
                                        <span>{t(`opsMarketplace.fleet.filter.${item.key}`)}</span>
                                        <span className="rounded-badge bg-slate-200/80 px-[0.375rem] py-[0.0625rem] text-[0.6875rem] font-semibold tabular-nums text-foreground">
                                            {counts[item.key]}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <Button type="button" size="sm" onClick={openAdd}>
                            <Plus size={14} aria-hidden="true"/>
                            {t('opsMarketplace.fleet.uavs.add')}
                        </Button>
                    </div>

                    {!showForm && errorMsg && (
                        <Alert variant="error" className="py-3 text-xs font-semibold">
                            {errorMsg}
                        </Alert>
                    )}

                    <ModalDialog
                        open={showForm}
                        onClose={() => {
                            setErrorMsg('');
                            setShowForm(false);
                        }}
                        title={
                            editingUavId != null
                                ? t('opsMarketplace.fleet.uavs.edit')
                                : t('opsMarketplace.fleet.uavs.add')
                        }
                        closeLabel={t('opsShared.state.close')}
                        maxWidth="xl"
                        footer={
                            <>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => {
                                        setErrorMsg('');
                                        setShowForm(false);
                                    }}
                                >
                                    {t('opsMarketplace.common.cancel')}
                                </Button>
                                <Button
                                    type="submit"
                                    form="provider-uav-form"
                                    disabled={registerUav.isPending || updateUav.isPending}
                                >
                                    {t('opsMarketplace.common.save')}
                                </Button>
                            </>
                        }
                    >
                        <form id="provider-uav-form" onSubmit={handleSaveUav} className="flex flex-col gap-4">
                            {errorMsg && (
                                <Alert variant="error" className="py-2.5 text-xs font-semibold">
                                    {errorMsg}
                                </Alert>
                            )}
                            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                    <span>
                                        {t('opsMarketplace.fleet.uavs.model')}
                                        <RequiredMark/>
                                    </span>
                                    <input
                                        required
                                        className={INPUT_CLASS}
                                        value={uavForm.model}
                                        onChange={e => setUavForm(s => ({...s, model: e.target.value}))}
                                        placeholder={t('opsMarketplace.fleet.uavs.modelPlaceholder')}
                                    />
                                </label>

                                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                    <span>
                                        {t('opsMarketplace.fleet.uavs.serialNumber')}
                                        <RequiredMark/>
                                    </span>
                                    <input
                                        required
                                        className={INPUT_CLASS}
                                        value={uavForm.serialNumber}
                                        onChange={e => setUavForm(s => ({...s, serialNumber: e.target.value}))}
                                        placeholder={t('opsMarketplace.fleet.uavs.serialPlaceholder')}
                                    />
                                </label>

                                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                    <span>
                                        {t('opsMarketplace.fleet.uavs.manufacturer')}
                                        <RequiredMark/>
                                    </span>
                                    <input
                                        required
                                        className={INPUT_CLASS}
                                        value={uavForm.manufacturer}
                                        onChange={e => setUavForm(s => ({...s, manufacturer: e.target.value}))}
                                        placeholder={t('opsMarketplace.fleet.uavs.manufacturerPlaceholder')}
                                    />
                                </label>

                                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                    <span>
                                        {t('opsMarketplace.fleet.uavs.registrationNumber')}
                                        <RequiredMark/>
                                    </span>
                                    <input
                                        required
                                        maxLength={40}
                                        className={INPUT_CLASS}
                                        value={uavForm.registrationNumber}
                                        onChange={e => setUavForm(s => ({...s, registrationNumber: e.target.value}))}
                                        placeholder={t('opsMarketplace.fleet.uavs.registrationPlaceholder')}
                                    />
                                </label>

                                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                    <span>
                                        {t('opsMarketplace.fleet.uavs.maxTakeoffWeight')}
                                        <RequiredMark/>
                                    </span>
                                    <input
                                        required
                                        type="number"
                                        min="0.001"
                                        step="0.001"
                                        className={INPUT_CLASS}
                                        value={uavForm.maxTakeoffWeightKg ?? ''}
                                        onChange={e => setUavForm(s => ({...s, maxTakeoffWeightKg: e.target.value ? Number(e.target.value) : null}))}
                                    />
                                </label>

                                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                    <span>
                                        {t('opsMarketplace.fleet.uavs.status')}
                                        <OptionalMark/>
                                    </span>
                                    <select
                                        className={INPUT_CLASS}
                                        value={uavForm.status ?? 'AVAILABLE'}
                                        onChange={e => setUavForm(s => ({...s, status: e.target.value as ProviderUavStatus}))}
                                    >
                                        {UAV_STATUS_CODES.map(code => {
                                            const cardKey = normalizeUavStatusCardKey(code);
                                            return (
                                                <option key={code} value={code}>
                                                    {t(`opsMarketplace.fleet.status.${cardKey}`)}
                                                </option>
                                            );
                                        })}
                                    </select>
                                </label>
                            </div>
                        </form>
                    </ModalDialog>

                    <SystemTable
                        label={t('opsMarketplace.fleet.uavs.title')}
                        caption={t('opsMarketplace.fleet.uavs.title')}
                        minWidthClass="min-w-[44rem]"
                        isEmpty={filteredUavs.length === 0}
                        empty={
                            <div className="flex flex-col items-center justify-center gap-2 rounded-panel border border-dashed border-border bg-card px-[1.25rem] py-[2rem] text-center">
                                <Plane size={20} className="text-slate-400" aria-hidden="true"/>
                                <p className="m-0 text-[0.8125rem] text-muted">{t('opsMarketplace.fleet.uavs.empty')}</p>
                            </div>
                        }
                        footer={
                            <SystemTablePagination
                                pageIndex={safePageIndex}
                                pageCount={pageCount}
                                pageSize={pageSize}
                                totalCount={filteredUavs.length}
                                visibleCount={pagedUavs.length}
                                onPageChange={setPageIndex}
                                onPageSizeChange={size => {
                                    setPageSize(size);
                                    setPageIndex(0);
                                }}
                                labels={{
                                    showing: t('console.table.showing'),
                                    rowsPerPage: t('console.table.rowsPerPage'),
                                    previous: t('console.table.previous'),
                                    next: t('console.table.next'),
                                }}
                            />
                        }
                    >
                        <SystemTableHead>
                            <tr>
                                <SystemTableTh>{t('opsMarketplace.fleet.uavs.col.modelSerial')}</SystemTableTh>
                                <SystemTableTh>{t('opsMarketplace.fleet.uavs.col.manufacturer')}</SystemTableTh>
                                <SystemTableTh>{t('opsMarketplace.fleet.uavs.col.registration')}</SystemTableTh>
                                <SystemTableTh>{t('opsMarketplace.fleet.uavs.col.status')}</SystemTableTh>
                                <SystemTableTh align="right">{t('opsMarketplace.fleet.uavs.col.actions')}</SystemTableTh>
                            </tr>
                        </SystemTableHead>
                        <SystemTableBody>
                            {pagedUavs.map(uav => {
                                const stateKey = normalizeUavStatusCardKey(uav.status);
                                const StateIcon =
                                    stateKey === 'FLYING'
                                        ? PlaneTakeoff
                                        : stateKey === 'MAINTENANCE'
                                          ? Wrench
                                          : CheckCircle2;

                                return (
                                    <SystemTableRow key={uav.id}>
                                        <SystemTableTd>
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <span
                                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-control border ${
                                                        stateKey === 'FLYING'
                                                            ? 'border-primary/20 bg-primary/10 text-primary'
                                                            : stateKey === 'MAINTENANCE'
                                                              ? 'border-amber-200 bg-amber-50 text-warning'
                                                              : 'border-border bg-[#fafafa] text-slate-600'
                                                    }`}
                                                >
                                                    <StateIcon size={15} aria-hidden="true"/>
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="truncate font-semibold text-foreground">
                                                        {sanitizeMarketplaceText(uav.model)}
                                                    </div>
                                                    <div className="font-mono text-[0.6875rem] whitespace-nowrap text-muted">
                                                        {sanitizeMarketplaceText(uav.serialNumber)}
                                                    </div>
                                                </div>
                                            </div>
                                        </SystemTableTd>
                                        <SystemTableTd className="whitespace-nowrap text-slate-600">
                                            {uav.manufacturer ? sanitizeMarketplaceText(uav.manufacturer) : '—'}
                                        </SystemTableTd>
                                        <SystemTableTd className="whitespace-nowrap text-slate-600">
                                            {uav.registrationNumber && uav.maxTakeoffWeightKg != null ? (
                                                <>{uav.registrationNumber} · {formatNumber(uav.maxTakeoffWeightKg)} kg</>
                                            ) : (
                                                <span className="font-semibold text-danger">{t('opsMarketplace.fleet.uavs.missingRegistration')}</span>
                                            )}
                                        </SystemTableTd>
                                        <SystemTableTd>
                                            <div className="inline-flex items-center gap-1">
                                                {([
                                                    {code: 'AVAILABLE' as const, key: 'READY' as const},
                                                    {code: 'IN_USE' as const, key: 'FLYING' as const},
                                                    {code: 'MAINTENANCE' as const, key: 'MAINTENANCE' as const},
                                                ]).map(btn => (
                                                    <button
                                                        key={btn.code}
                                                        type="button"
                                                        disabled={isMutating}
                                                        onClick={() => void handleStatusChange(uav, btn.code)}
                                                        className={`h-7 cursor-pointer rounded-control px-2 text-[0.6875rem] font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                                            stateKey === btn.key
                                                                ? 'bg-slate-900 text-white'
                                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                                        }`}
                                                    >
                                                        {t(`opsMarketplace.fleet.status.${btn.key}`)}
                                                    </button>
                                                ))}
                                            </div>
                                        </SystemTableTd>
                                        <SystemTableTd align="right">
                                            <div className="inline-flex items-center justify-end gap-1">
                                                <button
                                                    type="button"
                                                    disabled={isMutating}
                                                    onClick={() => openEdit(uav)}
                                                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                                                    aria-label={t('opsMarketplace.common.edit')}
                                                    title={t('opsMarketplace.common.edit')}
                                                >
                                                    <Edit3 size={14} aria-hidden="true"/>
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={isMutating}
                                                    onClick={() => void handleDelete(uav.id)}
                                                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control text-slate-400 transition-colors hover:bg-rose-50 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                                                    aria-label={t('opsMarketplace.common.delete')}
                                                    title={t('opsMarketplace.common.delete')}
                                                >
                                                    <Trash2 size={14} aria-hidden="true"/>
                                                </button>
                                            </div>
                                        </SystemTableTd>
                                    </SystemTableRow>
                                );
                            })}
                        </SystemTableBody>
                    </SystemTable>

                </div>
            )}
        </ProviderStudioShell>
    );
}
export default ProviderFleetView;
