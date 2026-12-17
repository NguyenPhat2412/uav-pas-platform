'use client';

import {useRef, useState, type FormEvent} from 'react';
import {Check, Minus, Pencil, Plus, X} from 'lucide-react';
import {useDialogFocusTrap} from '@/hooks/useDialogFocusTrap';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import {planName} from '@/lib/presentation';
import {ErrorNotice, QueryState} from '@/components/data/WorkspaceState';
import {OptionalMark, RequiredMark} from '@/components/shared/RequiredMark';
import {
    Switch,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {cn} from '@/lib/utils';
import {useAllPlans, usePlanMutations, usePlanStats} from '@/hooks/useBillingAdmin';
import {
    canSubmitServicePlan,
    createServicePlanDraft,
    servicePlanFieldErrors,
    toServicePlanPayload,
} from '@/forms/billing-form';
import type {ServicePlan} from '@/types';
import type {PlanStatsRow} from '@/types/billing.types';
import {clampPercent} from '@/utils/plan-stats';
import {AdminPlanStats} from '@/components/billing/plans/AdminPlanStats';

/** BASIC is assigned to every new customer, so the backend refuses to deactivate it. */

export function AdminPlansManager() {
    const {t, formatCurrency} = useI18n();
    const [editing, setEditing] = useState<ServicePlan | 'new' | null>(null);
    const [months, setMonths] = useState(6);
    const query = useAllPlans();
    const stats = usePlanStats(months);
    const statsByPlan = new Map((stats.data?.plans ?? []).map(row => [row.planId, row]));
    // Active plans, every plan and the statistics share one key prefix, so a refresh updates all three.
    const {toggle, refreshPlans: refresh} = usePlanMutations();

    return <div className="space-y-5">
        <section className="space-y-3">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="m-0 text-sm font-bold text-slate-900">{t('admin.plans.table')}</h2>
                <button type="button" onClick={() => setEditing('new')}
                        className="inline-flex h-8 items-center gap-1.5 rounded-control bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90">
                    <Plus size={14} aria-hidden="true"/>{t('admin.plans.add')}</button>
            </header>
            <ErrorNotice error={toggle.error}/>
            <QueryState query={query}>
                <SystemTable
                    label={t('admin.plans.table')}
                    tabIndex={0}
                    minWidthClass="min-w-[55rem]"
                    isEmpty={!query.data?.length}
                    empty={<p className="px-6 py-10 text-center text-[0.8125rem] text-slate-500">{t('admin.plans.empty')}</p>}
                >
                    <SystemTableHead>
                        <tr>
                            <SystemTableTh>{t('admin.plans.col.plan')}</SystemTableTh>
                            <SystemTableTh align="right">{t('admin.plans.col.price')}</SystemTableTh>
                            <SystemTableTh>{t('admin.plans.col.limits')}</SystemTableTh>
                            <SystemTableTh align="right">{t('admin.plans.col.customers')}</SystemTableTh>
                            <SystemTableTh align="right">{t('admin.plans.col.pending')}</SystemTableTh>
                            <SystemTableTh align="right">{t('admin.plans.col.revenueMonth')}</SystemTableTh>
                            <SystemTableTh className="w-28">{t('admin.plans.col.avgUsage')}</SystemTableTh>
                            <SystemTableTh className="w-32">{t('admin.plans.col.status')}</SystemTableTh>
                            <SystemTableTh className="w-12"/>
                        </tr>
                    </SystemTableHead>
                    <SystemTableBody>
                        {(query.data ?? []).map(p => (
                            <SystemTableRow key={p.id} className={cn(!p.active && 'opacity-65 text-slate-500')}>
                                <SystemTableTd title={p.description || undefined}>
                                    <strong className="block whitespace-nowrap text-slate-900">{planName(p.name)}</strong>
                                    <span className="font-mono text-[0.6875rem] text-slate-500">{p.code}</span>
                                </SystemTableTd>
                                <SystemTableTd align="right" className="tabular-nums">
                                    <span className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap"><strong className="text-slate-900">{formatCurrency(p.price)}</strong></span>
                                    <span className="block text-[0.6875rem] whitespace-nowrap text-slate-500">{t(`admin.plans.cycle.${p.billingCycle}`)}</span>
                                </SystemTableTd>
                                <SystemTableTd className="whitespace-nowrap tabular-nums">
                                    <span className="font-medium text-slate-800">{t('admin.plans.hours', {count: p.maxMonthlyFlightHours})} · {t('admin.plans.uavsCount', {count: p.maxConcurrentUavs})}</span>
                                    <span className="mt-0.5 flex items-center gap-1 text-[0.6875rem] text-slate-500">{p.allowSarAi
                                        ? <Check size={12} className="text-slate-700" aria-label={t('admin.plans.yes')}/>
                                        : <Minus size={12} className="text-slate-300" aria-label={t('admin.plans.no')}/>}{t('admin.plans.col.sarAi')}</span>
                                </SystemTableTd>
                                <PlanStatCells row={statsByPlan.get(p.id)} loading={stats.isPending}/>
                                <SystemTableTd>
                                    <Switch
                                        checked={p.active}
                                        disabled={toggle.isPending}
                                        aria-label={t('admin.plans.toggleLabel', {name: planName(p.name)})}
                                        label={t(p.active ? 'admin.plans.active' : 'admin.plans.inactive')}
                                        onCheckedChange={(nextActive) => void (async () => {
                                            if (!nextActive && !(await confirmDialog(t('admin.plans.deactivateConfirm', {name: planName(p.name)})))) return;
                                            toggle.mutate({id: p.id, active: nextActive});
                                        })()}
                                    />
                                </SystemTableTd>
                                <SystemTableTd align="right">
                                    <button
                                        type="button"
                                        onClick={() => setEditing(p)}
                                        title={t('admin.plans.edit', {name: planName(p.name)})}
                                        aria-label={t('admin.plans.edit', {name: planName(p.name)})}
                                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground"
                                    >
                                        <Pencil size={14} aria-hidden="true"/>
                                    </button>
                                </SystemTableTd>
                            </SystemTableRow>
                        ))}
                    </SystemTableBody>
                </SystemTable>
            </QueryState>
            {editing && <PlanDialog plan={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => {
                setEditing(null);
                void refresh();
            }}/>}
        </section>
        <AdminPlanStats query={stats} months={months} onMonthsChange={setMonths}/>
    </div>;
}

/** Customers, open invoices, revenue and usage for one table row, joined from the stats by plan id. */
function PlanStatCells({row, loading}: { row?: PlanStatsRow; loading: boolean }) {
    const {t, formatCurrency, formatNumber} = useI18n();
    if (!row) {
        const empty = <span className="text-slate-300">{loading ? '…' : '—'}</span>;
        return <>
            <SystemTableTd align="right">{empty}</SystemTableTd>
            <SystemTableTd align="right">{empty}</SystemTableTd>
            <SystemTableTd align="right">{empty}</SystemTableTd>
            <SystemTableTd>{empty}</SystemTableTd>
        </>;
    }
    const usage = row.avgUsagePercent;
    return <>
        <SystemTableTd align="right" className="whitespace-nowrap tabular-nums"><strong className="text-slate-900">{row.payingSubscribers}</strong>
            <span className="text-slate-500">/{row.subscribers}</span></SystemTableTd>
        <SystemTableTd align="right" className="whitespace-nowrap tabular-nums">
            <span className="text-slate-900">{row.pendingInvoices.count} · {formatCurrency(row.pendingInvoices.amount)}</span>
            {row.overdueInvoices.count > 0 && <span className="block text-[0.6875rem] font-semibold text-[#c43a4a]">
                {t('admin.plans.overdueCount', {count: row.overdueInvoices.count})}</span>}</SystemTableTd>
        <SystemTableTd align="right" className="whitespace-nowrap tabular-nums"><strong className="text-slate-900">{formatCurrency(row.revenueThisMonth)}</strong>
            <span className="block text-[0.6875rem] text-slate-500">{t('admin.plans.revenueTotal', {amount: formatCurrency(row.revenueTotal)})}</span></SystemTableTd>
        <SystemTableTd>
            <span className={cn('block text-right font-mono text-xs font-semibold tabular-nums', usage >= 80 ? 'text-[#c43a4a]' : 'text-slate-700')}>
                {formatNumber(usage, {maximumFractionDigits: 1})}%</span>
            <span className="mt-1 block h-1.5 bg-slate-100" aria-hidden="true">
                <span className={cn('block h-full', usage >= 80 ? 'bg-[#c43a4a]' : 'bg-slate-500')} style={{width: `${clampPercent(usage)}%`}}/></span>
        </SystemTableTd>
    </>;
}

function PlanDialog({plan, onClose, onSaved}: { plan: ServicePlan | null; onClose: () => void; onSaved: () => void }) {
    const {t} = useI18n();
    const dialogRef = useRef<HTMLFormElement>(null);
    useDialogFocusTrap(dialogRef, true, onClose);
    const [draft, setDraft] = useState(() => createServicePlanDraft(plan));
    const {save} = usePlanMutations();
    const fieldErrors = servicePlanFieldErrors(save.error);
    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (save.isPending) return;
        try {
            await save.mutateAsync({
                id: plan?.id,
                body: toServicePlanPayload(draft),
            });
            onSaved();
        } catch {/* Shown below. */
        }
    };
    const field = 'mt-1 w-full rounded-control border border-border-input bg-card px-3 py-2 text-[0.8125rem] font-normal focus:border-primary focus:outline-none aria-[invalid=true]:border-danger';
    const label = 'block text-[0.8125rem] font-semibold text-slate-600';
    return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4" role="presentation"
                onMouseDown={e => e.target === e.currentTarget && onClose()}>
        <form ref={dialogRef} noValidate role="dialog" aria-modal="true" aria-labelledby="plan-dialog-title" onSubmit={e => void submit(e)}
              className="flex max-h-[calc(100dvh-2rem)] w-full max-w-xl flex-col gap-4 overflow-y-auto rounded-panel bg-white p-6 shadow-2xl">
            <header className="flex items-center justify-between">
                <h2 id="plan-dialog-title" className="text-lg font-bold">{t(plan ? 'admin.plans.editTitle' : 'admin.plans.addTitle')}</h2>
                <button type="button" onClick={onClose} aria-label={t('admin.plans.cancel')} className="p-1 text-slate-400 hover:bg-slate-100"><X size={18}/></button>
            </header>
            {plan ? <p className="m-0 text-[0.8125rem] text-slate-600">{t('admin.plans.code')}: <span className="font-mono font-semibold">{plan.code}</span></p> :
                <label className={label}>{t('admin.plans.code')}<RequiredMark/>
                    <input aria-required aria-invalid={Boolean(fieldErrors?.code)} autoFocus value={draft.code} onChange={e => setDraft(f => ({...f, code: e.target.value}))}
                           className={cn(field, 'font-mono uppercase')} placeholder="ENTERPRISE"/>
                    {fieldErrors?.code && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.code}</span>}</label>}
            <label className={label}>{t('admin.plans.name')}<RequiredMark/>
                <input aria-required aria-invalid={Boolean(fieldErrors?.name)} autoFocus={!!plan} value={draft.name} onChange={e => setDraft(f => ({...f, name: e.target.value}))} className={field}/>
                {fieldErrors?.name && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.name}</span>}</label>
            <div className="grid gap-3 sm:grid-cols-2">
                <label className={label}>{t('admin.plans.price')}<RequiredMark/>
                    <input aria-required aria-invalid={Boolean(fieldErrors?.price)} type="number" min={0} step="any" placeholder="1000" value={draft.price} onChange={e => setDraft(f => ({...f, price: e.target.value}))} className={cn(field, 'tabular-nums')}/>
                    {fieldErrors?.price && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.price}</span>}</label>
                <label className={label}>{t('admin.plans.cycleLabel')}<RequiredMark/>
                    <select value={draft.billingCycle} onChange={e => setDraft(f => ({...f, billingCycle: e.target.value}))} className={field}>
                        <option value="MONTHLY">{t('admin.plans.cycle.MONTHLY')}</option>
                        <option value="YEARLY">{t('admin.plans.cycle.YEARLY')}</option>
                    </select></label>
                <label className={label}>{t('admin.plans.hoursLabel')}<RequiredMark/>
                    <input aria-required aria-invalid={Boolean(fieldErrors?.maxMonthlyFlightHours)} type="number" step={0.5} value={draft.maxMonthlyFlightHours} onChange={e => setDraft(f => ({...f, maxMonthlyFlightHours: e.target.value}))} className={cn(field, 'tabular-nums')}/>
                    {fieldErrors?.maxMonthlyFlightHours && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.maxMonthlyFlightHours}</span>}</label>
                <label className={label}>{t('admin.plans.uavsLabel')}<RequiredMark/>
                    <input aria-required aria-invalid={Boolean(fieldErrors?.maxConcurrentUavs)} type="number" value={draft.maxConcurrentUavs} onChange={e => setDraft(f => ({...f, maxConcurrentUavs: e.target.value}))} className={cn(field, 'tabular-nums')}/>
                    {fieldErrors?.maxConcurrentUavs && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.maxConcurrentUavs}</span>}</label>
            </div>
            <label className="flex items-center gap-2 text-[0.8125rem] font-semibold text-slate-600">
                <input type="checkbox" checked={draft.allowSarAi} onChange={e => setDraft(f => ({...f, allowSarAi: e.target.checked}))}/>{t('admin.plans.sarAiLabel')}</label>
            <label className={label}>{t('admin.plans.description')}<OptionalMark/>
                <textarea rows={2} aria-invalid={Boolean(fieldErrors?.description)} value={draft.description} onChange={e => setDraft(f => ({...f, description: e.target.value}))} className={field}/>
                {fieldErrors?.description && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.description}</span>}</label>
            {save.error && !fieldErrors && <ErrorNotice error={save.error}/>}
            <footer className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="h-9 rounded-control border border-border px-4 text-[0.8125rem] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer">
                    {t('admin.plans.cancel')}</button>
                <button type="submit" disabled={save.isPending || !canSubmitServicePlan(draft, Boolean(plan))}
                        className="h-9 bg-primary px-4 text-[0.8125rem] font-semibold text-primary-foreground disabled:opacity-50">{t('admin.plans.save')}</button>
            </footer>
        </form>
    </div>;
}
