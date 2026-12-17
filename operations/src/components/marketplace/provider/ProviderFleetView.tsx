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
import {Alert, Button, ModalDialog, OptionalMark, RequiredMark} from '@/components/ui';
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
    const {t} = useI18n();
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;
    const fleetQuery = useMyProviderFleet(true);
    const {registerUav, updateUav, deleteUav} = useProviderFleetActions();
    const isMutating = registerUav.isPending || updateUav.isPending || deleteUav.isPending;

    const [filter, setFilter] = useState<'ALL' | 'READY' | 'FLYING' | 'MAINTENANCE'>('ALL');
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
            status: mappedStatus,
        });
        setShowForm(true);
    };

    const handleSaveUav = async (e: React.FormEvent) => {
        e.preventDefault();
        if (registerUav.isPending || updateUav.isPending) return;
        setErrorMsg('');
        if (!uavForm.model.trim() || !uavForm.serialNumber.trim()) return;
        try {
            const payload = {
                model: uavForm.model.trim(),
                serialNumber: uavForm.serialNumber.trim(),
                manufacturer: uavForm.manufacturer.trim() || 'DJI Enterprise',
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
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {[1, 2, 3].map(n => (
                            <div key={n} className="h-44 animate-pulse rounded-panel bg-slate-200/70"/>
                        ))}
                    </div>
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
                                        onClick={() => setFilter(item.key)}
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

                    {/* Lưới thẻ icon trạng thái UAV */}
                    {filteredUavs.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-[0.625rem] rounded-panel border border-dashed border-border bg-transparent px-[1rem] py-[1.5rem] text-center">
                            <Plane size={20} className="text-slate-400" aria-hidden="true"/>
                            <p className="m-0 text-[0.8125rem] text-slate-500">{t('opsMarketplace.fleet.uavs.empty')}</p>
                            <Button type="button" size="sm" variant="outline" onClick={openAdd}>
                                <Plus size={13} aria-hidden="true"/>
                                {t('opsMarketplace.fleet.uavs.add')}
                            </Button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {filteredUavs.map(uav => {
                                const stateKey = normalizeUavStatusCardKey(uav.status);
                                const StateIcon =
                                    stateKey === 'FLYING'
                                        ? PlaneTakeoff
                                        : stateKey === 'MAINTENANCE'
                                          ? Wrench
                                          : CheckCircle2;

                                return (
                                    <article
                                        key={uav.id}
                                        className="flex flex-col justify-between rounded-panel border border-border bg-card p-4"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-start gap-3 min-w-0">
                                                <span
                                                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control ${
                                                        stateKey === 'FLYING'
                                                            ? 'bg-primary text-white'
                                                            : stateKey === 'MAINTENANCE'
                                                              ? 'bg-amber-100 text-amber-800'
                                                              : 'bg-uav-red-light text-primary'
                                                    }`}
                                                >
                                                    <StateIcon size={20} aria-hidden="true"/>
                                                </span>
                                                <div className="min-w-0">
                                                    <h3 className="m-0 line-clamp-2 break-words text-base font-semibold text-slate-900">
                                                        {sanitizeMarketplaceText(uav.model)}
                                                    </h3>
                                                    <p className="m-0 mt-0.5 font-mono text-xs font-medium whitespace-nowrap text-slate-600">
                                                        {sanitizeMarketplaceText(uav.serialNumber)}
                                                    </p>
                                                    {uav.manufacturer && (
                                                        <p className="m-0 mt-0.5 line-clamp-2 break-words text-xs text-slate-500">
                                                            {sanitizeMarketplaceText(uav.manufacturer)}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                            <span
                                                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
                                                    stateKey === 'FLYING'
                                                        ? 'bg-primary text-white'
                                                        : stateKey === 'MAINTENANCE'
                                                          ? 'bg-amber-100 text-amber-800'
                                                          : 'bg-slate-100 text-slate-800'
                                                }`}
                                            >
                                                {t(`opsMarketplace.fleet.status.${stateKey}`)}
                                            </span>
                                        </div>

                                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                                            <div className="flex items-center gap-1">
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
                                                        className={`min-h-8 rounded-control px-2 text-xs font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                                            stateKey === btn.key
                                                                ? 'bg-slate-900 text-white'
                                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                                        }`}
                                                    >
                                                        {t(`opsMarketplace.fleet.status.${btn.key}`)}
                                                    </button>
                                                ))}
                                            </div>

                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={isMutating}
                                                    onClick={() => openEdit(uav)}
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-control text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                                                    aria-label={t('opsMarketplace.common.edit')}
                                                    title={t('opsMarketplace.common.edit')}
                                                >
                                                    <Edit3 size={14} aria-hidden="true"/>
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={isMutating}
                                                    onClick={() => void handleDelete(uav.id)}
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-control text-slate-400 hover:bg-rose-50 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                                                    aria-label={t('opsMarketplace.common.delete')}
                                                    title={t('opsMarketplace.common.delete')}
                                                >
                                                    <Trash2 size={14} aria-hidden="true"/>
                                                </button>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}

                </div>
            )}
        </ProviderStudioShell>
    );
}
export default ProviderFleetView;
