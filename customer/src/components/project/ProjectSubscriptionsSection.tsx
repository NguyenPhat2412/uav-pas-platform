'use client';

import {useState} from 'react';
import Link from 'next/link';
import {CalendarClock, Pause, Play, Plus, Trash2} from 'lucide-react';
import {Alert, Button, StatusBadge} from '@/components/ui';
import {extractActionableError, formatVndCompact} from '@/forms/marketplace-forms';
import {PROJECT_SCHEDULE_TYPES} from '@/forms/project-form';
import {useProjectActions, useProjectSubscriptions} from '@/hooks/useCustomerProjects';
import {ApiError} from '@/lib/api';
import {useI18n} from '@/providers/I18nContext';
import type {ProjectScheduleType, ProjectSubscription} from '@/types/project.types';

export function ProjectSubscriptionsSection({projectId}: { projectId: number }) {
    const {t, formatDate} = useI18n();
    const subsQuery = useProjectSubscriptions(projectId, 0, 20);
    const actions = useProjectActions();
    const [reschedulingId, setReschedulingId] = useState<number | null>(null);
    const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
    const [nextSchedule, setNextSchedule] = useState<ProjectScheduleType>('WEEKLY');
    const [nextDate, setNextDate] = useState<string>('');
    const [actionError, setActionError] = useState<string | null>(null);

    const items = subsQuery.data?.content ?? [];
    const busy = actions.updateSubscription.isPending || actions.cancelSubscription.isPending;

    const scheduleLabel = (kind: ProjectScheduleType) => {
        if (kind === 'WEEKLY') return t('marketplaceShop.scheduleWeekly');
        if (kind === 'MONTHLY') return t('marketplaceShop.scheduleMonthly');
        return t('marketplaceShop.scheduleOnce');
    };

    const statusLabel = (status: ProjectSubscription['status']) => {
        if (status === 'PAUSED') return t('marketplaceShop.statusPaused');
        if (status === 'ENDED') return t('marketplaceShop.statusEnded');
        return t('marketplaceShop.statusActive');
    };

    const runAction = async (fn: () => Promise<unknown>) => {
        setActionError(null);
        try {
            await fn();
            setReschedulingId(null);
            setConfirmCancelId(null);
        } catch (err) {
            setActionError(
                err instanceof ApiError && err.status === 404
                    ? t('marketplaceShop.bookingApiUnavailable')
                    : extractActionableError(err, t('missionDetail.actionFailed')),
            );
        }
    };

    const reschedulingSub = items.find(s => s.id === reschedulingId) ?? null;
    const cancellingSub = items.find(s => s.id === confirmCancelId) ?? null;

    return (
        <section className="space-y-3 rounded-panel border border-slate-200 bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="m-0 whitespace-nowrap text-sm font-bold text-slate-900">
                    {t('marketplaceShop.subscriptionsTitle')} ({items.length})
                </h3>
                <Link
                    href={`/customer/services?projectId=${projectId}`}
                    aria-label={t('marketplaceShop.addServiceToProject')}
                    title={t('marketplaceShop.addServiceToProject')}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-control bg-primary text-primary-foreground transition-colors hover:bg-primary-hover"
                >
                    <Plus size={16} aria-hidden="true"/>
                </Link>
            </div>

            {actionError && <Alert variant="error" role="alert" className="text-xs">{actionError}</Alert>}

            {subsQuery.isLoading ? (
                <div role="status" aria-busy="true" className="space-y-2">
                    {[0, 1].map(idx => <div key={idx} className="h-12 animate-pulse rounded-control bg-slate-100"/>)}
                </div>
            ) : subsQuery.isError ? (
                <Alert variant="error" role="alert" className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>
                        {subsQuery.error instanceof ApiError && subsQuery.error.status === 404
                            ? t('marketplaceShop.bookingApiUnavailable')
                            : t('errorPage.detail')}
                    </span>
                    <Button type="button" variant="outline" size="sm" onClick={() => void subsQuery.refetch()}>
                        {t('common.retry')}
                    </Button>
                </Alert>
            ) : items.length === 0 ? (
                <p className="m-0 py-4 text-center text-xs text-slate-500">{t('marketplaceShop.emptySubscriptions')}</p>
            ) : (
                <div className="space-y-2.5">
                    <div className="max-h-[340px] overflow-auto rounded-control border border-slate-200">
                        <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500">
                                <tr>
                                    <th className="px-3 py-2">{t('missionCreate.service')}</th>
                                    <th className="whitespace-nowrap px-3 py-2">{t('marketplaceShop.scheduleType')}</th>
                                    <th className="whitespace-nowrap px-3 py-2">{t('marketplaceShop.startDate')}</th>
                                    <th className="whitespace-nowrap px-3 py-2 text-right">{t('billingPage.amount')}</th>
                                    <th className="whitespace-nowrap px-3 py-2">{t('common.status')}</th>
                                    <th className="whitespace-nowrap px-3 py-2 text-right">{t('billingPage.actions')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {items.map(sub => {
                                    const isRescheduling = reschedulingId === sub.id;
                                    const toggleLabel = sub.status === 'ACTIVE' ? t('marketplaceShop.pauseAction') : t('marketplaceShop.resumeAction');
                                    return (
                                        <tr key={sub.id} className="transition-colors hover:bg-slate-50">
                                            <td className="max-w-[220px] px-3 py-2 font-semibold text-slate-900">
                                                <span className="block truncate" title={sub.listingTitle || `#${sub.listingId}`}>
                                                    {sub.listingTitle || `#${sub.listingId}`}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-2">
                                                <span className="rounded-badge bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                                                    {scheduleLabel(sub.scheduleType)}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-2 text-slate-600 tabular-nums">
                                                {sub.startDate ? formatDate(sub.startDate, {dateStyle: 'short'}) : '—'}
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-2 text-right font-bold text-primary tabular-nums">
                                                {sub.estimatedTotalVnd != null ? formatVndCompact(sub.estimatedTotalVnd) : '—'}
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-2">
                                                <StatusBadge status={sub.status} label={statusLabel(sub.status)}/>
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-2 text-right">
                                                {sub.status !== 'ENDED' && (
                                                    <div className="inline-flex items-center justify-end gap-1">
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            disabled={busy}
                                                            aria-label={toggleLabel}
                                                            title={toggleLabel}
                                                            className="h-8 w-8 p-0"
                                                            onClick={() => void runAction(() => actions.updateSubscription.mutateAsync({projectId, subId: sub.id, payload: {status: sub.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'}}))}
                                                        >
                                                            {sub.status === 'ACTIVE' ? <Pause size={13} aria-hidden="true"/> : <Play size={13} aria-hidden="true"/>}
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            disabled={busy}
                                                            aria-label={t('marketplaceShop.rescheduleAction')}
                                                            title={t('marketplaceShop.rescheduleAction')}
                                                            className="h-8 w-8 p-0"
                                                            onClick={() => {
                                                                setConfirmCancelId(null);
                                                                setReschedulingId(isRescheduling ? null : sub.id);
                                                                setNextSchedule(sub.scheduleType);
                                                                setNextDate(sub.startDate?.slice(0, 10) || '');
                                                            }}
                                                        >
                                                            <CalendarClock size={13} aria-hidden="true"/>
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="danger"
                                                            size="sm"
                                                            disabled={busy}
                                                            aria-label={t('marketplaceShop.cancelSubAction')}
                                                            title={t('marketplaceShop.cancelSubAction')}
                                                            className="h-8 w-8 p-0"
                                                            onClick={() => {
                                                                setReschedulingId(null);
                                                                setConfirmCancelId(confirmCancelId === sub.id ? null : sub.id);
                                                            }}
                                                        >
                                                            <Trash2 size={13} aria-hidden="true"/>
                                                        </Button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {reschedulingSub && (
                        <div className="flex flex-wrap items-center gap-2 rounded-control border border-slate-200 bg-slate-50 p-2.5 text-xs">
                            <strong className="truncate text-slate-800">{reschedulingSub.listingTitle || `#${reschedulingSub.listingId}`}</strong>
                            <select
                                value={nextSchedule}
                                aria-label={t('marketplaceShop.scheduleType')}
                                onChange={e => setNextSchedule(e.target.value as ProjectScheduleType)}
                                className="h-8 rounded-control border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-800"
                            >
                                {PROJECT_SCHEDULE_TYPES.map(k => (
                                    <option key={k} value={k}>{scheduleLabel(k)}</option>
                                ))}
                            </select>
                            <input
                                type="date"
                                value={nextDate}
                                aria-label={t('marketplaceShop.startDate')}
                                onChange={e => setNextDate(e.target.value)}
                                className="h-8 rounded-control border border-slate-300 bg-white px-2 text-xs text-slate-800 tabular-nums"
                            />
                            <Button
                                type="button"
                                size="sm"
                                disabled={busy}
                                onClick={() => void runAction(() => actions.updateSubscription.mutateAsync({projectId, subId: reschedulingSub.id, payload: {scheduleType: nextSchedule, ...(nextDate ? {startDate: nextDate} : {})}}))}
                            >
                                {t('common.save')}
                            </Button>
                            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setReschedulingId(null)}>
                                {t('common.cancel')}
                            </Button>
                        </div>
                    )}

                    {cancellingSub && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-rose-200 bg-rose-50 p-2.5 text-xs text-danger" role="alert">
                            <span>{t('marketplaceShop.cancelSubAction')}: <strong>{cancellingSub.listingTitle || `#${cancellingSub.listingId}`}</strong>?</span>
                            <div className="flex items-center gap-1.5">
                                <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setConfirmCancelId(null)}>
                                    {t('common.cancel')}
                                </Button>
                                <Button
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    disabled={busy}
                                    onClick={() => void runAction(() => actions.cancelSubscription.mutateAsync({projectId, subId: cancellingSub.id}))}
                                >
                                    {t('marketplaceShop.cancelSubAction')}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}
