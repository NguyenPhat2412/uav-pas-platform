'use client';

import {useState} from 'react';
import Link from 'next/link';
import {CheckCircle2, PlaneTakeoff, Plus, RefreshCw, ShieldAlert, Users, Wrench} from 'lucide-react';
import {Alert, Button, ModalDialog, OptionalMark, RequiredMark} from '@/components/ui';
import {ProviderPilotCard} from '@/components/marketplace/provider/ProviderPilotCard';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {ProviderUavSelectField} from '@/components/marketplace/provider/ProviderUavSelectField';
import {
    useMyProviderFleet,
    useMyProviderProfile,
    useProviderPilotActions,
    useProviderPilots,
} from '@/hooks/useMarketplace';
import {
    extractActionableError,
    initialPilotForm,
    normalizeUavStatusCardKey,
    PILOT_STATUS_CODES,
    sanitizeEntityName,
} from '@/forms/marketplace-forms';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import type {
    ProviderPilot,
    ProviderPilotStatus,
    ProviderPilotUpsertInput,
} from '@/types/marketplace.types';

const INPUT_CLASS =
    'h-[2.25rem] w-full rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20';

export function ProviderPilotsView() {
    const {t} = useI18n();
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;
    const pilotsQuery = useProviderPilots(true);
    const fleetQuery = useMyProviderFleet(true);
    const {createPilot, updatePilot, deletePilot} = useProviderPilotActions();
    const isMutating = createPilot.isPending || updatePilot.isPending || deletePilot.isPending;

    const [filter, setFilter] = useState<'ALL' | 'READY' | 'FLYING' | 'MAINTENANCE'>('ALL');
    const [showForm, setShowForm] = useState(false);
    const [editingPilotId, setEditingPilotId] = useState<number | null>(null);
    const [pilotForm, setPilotForm] = useState<ProviderPilotUpsertInput>(initialPilotForm);
    const [errorMsg, setErrorMsg] = useState('');

    const pilots = pilotsQuery.data ?? [];
    const uavs = fleetQuery.data?.uavs ?? [];

    const counts = {
        ALL: pilots.length,
        READY: pilots.filter(p => normalizeUavStatusCardKey(p.status) === 'READY').length,
        FLYING: pilots.filter(p => normalizeUavStatusCardKey(p.status) === 'FLYING').length,
        MAINTENANCE: pilots.filter(p => normalizeUavStatusCardKey(p.status) === 'MAINTENANCE').length,
    };

    const filteredPilots = filter === 'ALL'
        ? pilots
        : pilots.filter(p => normalizeUavStatusCardKey(p.status) === filter);

    const openAdd = () => {
        setErrorMsg('');
        setEditingPilotId(null);
        setPilotForm(initialPilotForm());
        setShowForm(true);
    };

    const openEdit = (pilot: ProviderPilot) => {
        setErrorMsg('');
        setEditingPilotId(pilot.id);
        const mappedStatus: ProviderPilotStatus =
            normalizeUavStatusCardKey(pilot.status) === 'FLYING'
                ? 'IN_FLIGHT'
                : normalizeUavStatusCardKey(pilot.status) === 'MAINTENANCE'
                  ? 'MAINTENANCE'
                  : 'AVAILABLE';
        setPilotForm({
            fullName: sanitizeEntityName(pilot.fullName),
            phone: pilot.phone ?? '',
            email: pilot.email ?? '',
            licenseNumber: pilot.licenseNumber ?? '',
            specialization: sanitizeEntityName(pilot.specialization),
            status: mappedStatus,
            assignedUavId: pilot.assignedUavId ?? null,
        });
        setShowForm(true);
    };

    const handleSavePilot = async (e: React.FormEvent) => {
        e.preventDefault();
        if (createPilot.isPending || updatePilot.isPending) return;
        setErrorMsg('');
        if (!pilotForm.fullName.trim()) return;
        if (!pilotForm.licenseNumber?.trim()) {
            setErrorMsg(t('opsMarketplace.fleet.pilots.licenseRequired'));
            return;
        }
        try {
            const payload: ProviderPilotUpsertInput = {
                fullName: pilotForm.fullName.trim(),
                phone: pilotForm.phone?.trim() || undefined,
                email: pilotForm.email?.trim() || undefined,
                licenseNumber: pilotForm.licenseNumber?.trim(),
                specialization: pilotForm.specialization?.trim() || undefined,
                status: pilotForm.status ?? 'AVAILABLE',
                assignedUavId: pilotForm.assignedUavId ?? null,
            };
            if (editingPilotId != null) {
                await updatePilot.mutateAsync({id: editingPilotId, payload});
            } else {
                await createPilot.mutateAsync(payload);
            }
            setPilotForm(initialPilotForm());
            setEditingPilotId(null);
            setShowForm(false);
        } catch (err) {
            setErrorMsg(extractActionableError(err, t('opsMarketplace.common.retry')));
        }
    };

    const handleStatusChange = async (pilot: ProviderPilot, status: ProviderPilotStatus) => {
        if (updatePilot.isPending) return;
        setErrorMsg('');
        try {
            await updatePilot.mutateAsync({id: pilot.id, payload: {status}});
        } catch (err) {
            setErrorMsg(extractActionableError(err, t('opsMarketplace.common.retry')));
        }
    };

    const handleDelete = async (id: number) => {
        if (deletePilot.isPending) return;
        if (!(await confirmDialog({description: t('opsMarketplace.common.deleteConfirm'), confirmLabel: t('opsMarketplace.common.delete'), cancelLabel: t('opsMarketplace.common.cancel')}))) return;
        setErrorMsg('');
        try {
            await deletePilot.mutateAsync(id);
        } catch (err) {
            setErrorMsg(extractActionableError(err, t('opsMarketplace.common.retry')));
        }
    };

    return (
        <ProviderStudioShell
            title={t('opsMarketplace.fleet.pilots.title')}
            activeResource="providerPilots"
        >
            {profileQuery.isLoading || pilotsQuery.isLoading ? (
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
            ) : !profile && pilots.length === 0 && uavs.length === 0 ? (
                <div className="mx-auto max-w-xl rounded-panel border border-border bg-card p-6 text-center" role="status">
                    <Users size={28} className="mx-auto text-primary" aria-hidden="true"/>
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
            ) : pilotsQuery.isError ? (
                <div className="mx-auto max-w-xl rounded-panel border border-border bg-card p-6 text-center" role="alert">
                    <ShieldAlert size={28} className="mx-auto text-danger" aria-hidden="true"/>
                    <p className="m-0 mt-2 text-sm font-semibold text-slate-900">
                        {extractActionableError(pilotsQuery.error, t('opsMarketplace.common.retry'))}
                    </p>
                    <Button type="button" variant="secondary" className="mt-4" onClick={() => void pilotsQuery.refetch()}>
                        <RefreshCw size={14} className="mr-1.5 inline" aria-hidden="true"/>
                        {t('opsMarketplace.common.retry')}
                    </Button>
                </div>
            ) : (
                <div className="w-full space-y-[1rem]">
                    <div className="flex flex-wrap items-center justify-between gap-[0.75rem]">
                        <div className="inline-flex w-fit flex-wrap items-center gap-[0.125rem] rounded-control bg-slate-200/70 p-[0.1875rem]" role="tablist">
                            {([
                                {key: 'ALL' as const, icon: Users},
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
                            {t('opsMarketplace.fleet.pilots.add')}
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
                            editingPilotId != null
                                ? t('opsMarketplace.fleet.pilots.edit')
                                : t('opsMarketplace.fleet.pilots.add')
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
                                    form="provider-pilot-form"
                                    disabled={createPilot.isPending || updatePilot.isPending}
                                >
                                    {t('opsMarketplace.common.save')}
                                </Button>
                            </>
                        }
                    >
                        <form id="provider-pilot-form" onSubmit={handleSavePilot} className="flex flex-col gap-4">
                            {errorMsg && (
                                <Alert variant="error" className="py-2.5 text-xs font-semibold">
                                    {errorMsg}
                                </Alert>
                            )}
                            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                    <span>
                                        {t('opsMarketplace.fleet.pilots.fullName')}
                                        <RequiredMark/>
                                    </span>
                                    <input
                                        required
                                        className={INPUT_CLASS}
                                        value={pilotForm.fullName}
                                        onChange={e => setPilotForm(s => ({...s, fullName: e.target.value}))}
                                        placeholder={t('opsMarketplace.fleet.pilots.fullNamePlaceholder')}
                                    />
                                </label>

                                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                    <span>
                                        {t('opsMarketplace.fleet.pilots.phone')}
                                        <OptionalMark/>
                                    </span>
                                    <input
                                        className={INPUT_CLASS}
                                        value={pilotForm.phone ?? ''}
                                        onChange={e => setPilotForm(s => ({...s, phone: e.target.value}))}
                                    />
                                </label>

                                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                    <span>
                                        {t('opsMarketplace.fleet.pilots.licenseNumber')}
                                        <RequiredMark/>
                                    </span>
                                    <input
                                        aria-required
                                        className={INPUT_CLASS}
                                        value={pilotForm.licenseNumber ?? ''}
                                        onChange={e => setPilotForm(s => ({...s, licenseNumber: e.target.value}))}
                                        placeholder={t('opsMarketplace.fleet.pilots.licensePlaceholder')}
                                    />
                                </label>

                                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                    <span>
                                        {t('opsMarketplace.fleet.pilots.specialization')}
                                        <OptionalMark/>
                                    </span>
                                    <input
                                        className={INPUT_CLASS}
                                        value={pilotForm.specialization ?? ''}
                                        onChange={e => setPilotForm(s => ({...s, specialization: e.target.value}))}
                                        placeholder={t('opsMarketplace.fleet.pilots.specializationPlaceholder')}
                                    />
                                </label>

                                <div className="grid gap-1 text-xs font-semibold text-slate-700">
                                    <span>
                                        {t('opsMarketplace.fleet.pilots.assignedUav')}
                                        <OptionalMark/>
                                    </span>
                                    <ProviderUavSelectField
                                        uavs={uavs}
                                        value={pilotForm.assignedUavId ?? ''}
                                        onChange={nextUavId =>
                                            setPilotForm(s => ({
                                                ...s,
                                                assignedUavId: typeof nextUavId === 'number' ? nextUavId : null,
                                            }))
                                        }
                                        unassignedLabel={t('opsMarketplace.fleet.pilots.noUav')}
                                        ariaLabel={t('opsMarketplace.fleet.pilots.assignedUav')}
                                    />
                                </div>

                                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                                    <span>
                                        {t('opsMarketplace.fleet.pilots.status')}
                                        <OptionalMark/>
                                    </span>
                                    <select
                                        className={INPUT_CLASS}
                                        value={pilotForm.status ?? 'AVAILABLE'}
                                        onChange={e =>
                                            setPilotForm(s => ({...s, status: e.target.value as ProviderPilotStatus}))
                                        }
                                    >
                                        {PILOT_STATUS_CODES.map(code => {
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

                    {/* Lưới thẻ icon trạng thái Kỹ sư điều khiển */}
                    {filteredPilots.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-[0.625rem] rounded-panel border border-dashed border-border bg-transparent px-[1rem] py-[1.5rem] text-center">
                            <Users size={20} className="text-slate-400" aria-hidden="true"/>
                            <p className="m-0 text-[0.8125rem] text-slate-500">{t('opsMarketplace.fleet.pilots.empty')}</p>
                            <Button type="button" size="sm" variant="outline" onClick={openAdd}>
                                <Plus size={13} aria-hidden="true"/>
                                {t('opsMarketplace.fleet.pilots.add')}
                            </Button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {filteredPilots.map(pilot => (
                                <ProviderPilotCard
                                    key={pilot.id}
                                    pilot={pilot}
                                    disabled={isMutating}
                                    onStatusChange={status => void handleStatusChange(pilot, status)}
                                    onEdit={() => openEdit(pilot)}
                                    onDelete={() => void handleDelete(pilot.id)}
                                />
                            ))}
                        </div>
                    )}

                </div>
            )}
        </ProviderStudioShell>
    );
}
export default ProviderPilotsView;
