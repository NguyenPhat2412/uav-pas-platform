'use client';

import {useState} from 'react';
import {RotateCw} from 'lucide-react';
import {
    Button,
    StatusBadge,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {Drawer, Metadata} from '@/components/data/Drawer';
import {Pagination} from '@/components/data/Pagination';
import {ErrorNotice, QueryState} from '@/components/data/WorkspaceState';
import {AdminPage} from '@/components/layout/AdminPage';
import {FilterSelect} from '@/components/shared/FilterSelect';
import {useBillingOutbox, useRetryOutbox} from '@/hooks/useBillingAdmin';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {FinancialOutboxEvent} from '@/types/billing-admin.types';

const filters = ['ALL', 'PENDING', 'WAITING_SUBSCRIBERS', 'FAILED', 'LOCAL_COMPLETED'] as const;

function prettyJson(payload: string) {
    try {
        return JSON.stringify(JSON.parse(payload), null, 2);
    } catch {
        return payload;
    }
}

export function AdminOutboxPanel() {
    const {t, formatDate} = useI18n();
    const [filter, setFilter] = useState<(typeof filters)[number]>('ALL');
    const [page, setPage] = useState(0);
    const [selected, setSelected] = useState<FinancialOutboxEvent | null>(null);
    const query = useBillingOutbox(page, filter === 'ALL' ? undefined : filter);
    const retry = useRetryOutbox({
        onSuccess: event => {
            toast.success(t('adminCommerce.outbox.retried', {id: event.id}));
            setSelected(current => (current?.id === event.id ? event : current));
        },
    });
    const askRetry = async (event: FinancialOutboxEvent) => {
        if (await confirmDialog(t('adminCommerce.outbox.retryConfirm', {id: event.id}))) retry.mutate(event.id);
    };
    const statusLabel = (status: string) => {
        const key = `adminCommerce.outboxStatus.${status}`;
        const text = t(key);
        return text === key ? status : text;
    };
    const statusBadge = (status: string) => (
        <StatusBadge
            status={status === 'LOCAL_COMPLETED' ? 'COMPLETED' : status === 'WAITING_SUBSCRIBERS' ? 'DRAFT' : status}
            label={statusLabel(status)}
        />
    );
    const retryButton = (event: FinancialOutboxEvent) =>
        event.retryable && (
            <Button
                type="button"
                variant="ghost"
                size="sm"
                isLoading={retry.isPending && retry.variables === event.id}
                disabled={retry.isPending}
                leftIcon={<RotateCw size={13} aria-hidden="true"/>}
                aria-label={t('adminCommerce.outbox.retry')}
                title={t('adminCommerce.outbox.retry')}
                onClick={e => {
                    e.stopPropagation();
                    void askRetry(event);
                }}
                className="h-7 w-7 shrink-0 justify-center px-0 text-xs"
            />
        );

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
                <FilterSelect
                    label={t('adminCommerce.outbox.col.status')}
                    value={filter}
                    onChange={key => {
                        setFilter(key);
                        setPage(0);
                    }}
                    options={filters.map(key => ({value: key, label: key === 'ALL' ? t('adminCommerce.common.all') : statusLabel(key)}))}
                />
            </div>
            <ErrorNotice error={retry.error}/>

            <div className="bg-transparent">
                <QueryState query={query}>
                    {query.data && (
                        <SystemTable
                            label={t('adminCommerce.outbox.table')}
                            tabIndex={0}
                            minWidthClass="min-w-[56.25rem]"
                            maxHeightClass="max-h-[calc(100dvh-18.125rem)]"
                            isEmpty={!query.data.content.length}
                            empty={<p className="px-6 py-12 text-center text-[0.8125rem] text-slate-500">{t('adminCommerce.outbox.empty')}</p>}
                            footer={<Pagination page={page} totalPages={query.data.totalPages} total={query.data.totalElements} onChange={setPage}/>}
                        >
                            <SystemTableHead>
                                <tr>
                                    <SystemTableTh>{t('adminCommerce.outbox.col.event')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.outbox.col.invoice')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.outbox.col.status')}</SystemTableTh>
                                    <SystemTableTh align="right">{t('adminCommerce.outbox.col.attempts')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.outbox.col.lastError')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.outbox.col.nextAttempt')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.outbox.col.created')}</SystemTableTh>
                                    <SystemTableTh align="right">{t('adminCommerce.outbox.col.actions')}</SystemTableTh>
                                </tr>
                            </SystemTableHead>
                            <SystemTableBody>
                                {query.data.content.map(event => (
                                    <SystemTableRow
                                        key={event.id}
                                        tabIndex={0}
                                        onClick={() => setSelected(event)}
                                        onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && setSelected(event)}
                                        className="cursor-pointer align-top focus:bg-slate-900/[0.04] focus:outline-none"
                                    >
                                        <SystemTableTd>
                                            <span className="font-mono font-semibold text-slate-900">{event.eventType}</span>
                                            <span className="block break-all font-mono text-[0.6875rem] text-slate-500">{event.id}</span>
                                        </SystemTableTd>
                                        <SystemTableTd className="font-mono text-slate-700">#{event.invoiceId}</SystemTableTd>
                                        <SystemTableTd>{statusBadge(event.status)}</SystemTableTd>
                                        <SystemTableTd align="right" className="tabular-nums">{event.attempts}</SystemTableTd>
                                        <SystemTableTd className="font-mono text-red-700">{event.lastError ?? '—'}</SystemTableTd>
                                        <SystemTableTd className="whitespace-nowrap text-slate-500">{formatDate(event.nextAttemptAt)}</SystemTableTd>
                                        <SystemTableTd className="whitespace-nowrap text-slate-500">{formatDate(event.createdAt)}</SystemTableTd>
                                        <SystemTableTd align="right">{retryButton(event)}</SystemTableTd>
                                    </SystemTableRow>
                                ))}
                            </SystemTableBody>
                        </SystemTable>
                    )}
                </QueryState>
            </div>

            {selected && (
                <Drawer title={t('adminCommerce.outbox.detailTitle', {type: selected.eventType})} onClose={() => setSelected(null)}>
                    <Metadata
                        items={[
                            [t('adminCommerce.outbox.col.event'), <span key="id" className="break-all font-mono text-xs">{selected.id}</span>],
                            [t('adminCommerce.outbox.col.status'), statusBadge(selected.status)],
                            [t('adminCommerce.outbox.col.invoice'), `#${selected.invoiceId}`],
                            [t('adminCommerce.outbox.customer'), `#${selected.userId}`],
                            [t('adminCommerce.outbox.col.attempts'), String(selected.attempts)],
                            [t('adminCommerce.outbox.notification'), t(selected.notificationCreated ? 'adminCommerce.outbox.notificationDone' : 'adminCommerce.outbox.notificationPending')],
                            [t('adminCommerce.outbox.col.lastError'), selected.lastError ?? '—'],
                            [t('adminCommerce.outbox.col.nextAttempt'), formatDate(selected.nextAttemptAt)],
                            [t('adminCommerce.outbox.col.created'), formatDate(selected.createdAt)],
                        ]}
                    />
                    <section className="space-y-1.5">
                        <h3 className="text-sm font-semibold text-slate-700">{t('adminCommerce.outbox.payload')}</h3>
                        <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-control border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800">
                            {prettyJson(selected.payload)}
                        </pre>
                    </section>
                    {selected.retryable ? (
                        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                            <p className="text-xs text-slate-500">{t('adminCommerce.outbox.retryHint')}</p>
                            {retryButton(selected)}
                        </div>
                    ) : (
                        <p className="text-xs text-slate-500">{t('adminCommerce.outbox.notRetryable')}</p>
                    )}
                </Drawer>
            )}
        </div>
    );
}

export default function AdminOutboxPage() {
    return (
        <AdminPage title="adminCommerce.pages.outbox" permission="USER_MANAGE" activeResource="/admin/billing/outbox">
            <AdminOutboxPanel/>
        </AdminPage>
    );
}
