'use client';

import React, {useState} from 'react';
import {RotateCw, Send} from 'lucide-react';
import {
    Alert,
    Badge,
    Button,
    Card,
    Spinner,
    StatusBadge,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {AdminPage} from '@/components/layout/AdminPage';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import {WebhookSubscriptions} from '@/components/webhook/WebhookSubscriptions';
import {ErrorNotice} from '@/components/data/WorkspaceState';
import {toast} from '@/providers/ToastContext';
import {useRetryDelivery, useWebhookOverview, useWebhookTestDispatch} from '@/hooks/useWebhooks';
import type {Translate} from '@/types';

const knownStatuses = ['QUEUED', 'DELIVERED', 'FAILED', 'RETRYING', 'CANCELLED', 'UNCONFIGURED', 'LEGACY_UNVERIFIED'];
// Without a translator the Vietnamese label is returned, which keeps this mapper testable outside React.
const statusLabel = (status: string, t?: Translate) => t
    ? t(`admin.webhooks.status.${knownStatuses.includes(status) ? status : 'unknown'}`)
    : ({
        QUEUED: 'Đã xếp hàng',
        DELIVERED: 'Đã nhận HTTP 2xx',
        FAILED: 'Gửi thất bại',
        RETRYING: 'Đang chờ gửi lại',
        CANCELLED: 'Đã hủy — đích nhận đã xóa',
        UNCONFIGURED: 'Chưa cấu hình',
        LEGACY_UNVERIFIED: 'Lịch sử chưa xác minh',
    }[status] ?? 'Chưa xác định');

function WebhooksContent() {
    const overview = useWebhookOverview();
    const webhooks = overview.data?.subscriptions ?? [];
    const logs = overview.data?.deliveries ?? [];
    const status = overview.data?.status ?? 'UNKNOWN';
    const loading = overview.isPending;
    const testDispatch = useWebhookTestDispatch();
    const isDispatching = testDispatch.isPending;
    // Errors are catalog keys rendered through t(), so they follow language changes.
    const [actionError, setError] = useState<string | null>(null);
    const error = actionError ?? (overview.isError && !overview.isFetching ? 'admin.webhooks.loadError' : null);
    const [message, setMessage] = useState<string | null>(null);
    const {t, formatDate} = useI18n();
    const refresh = () => overview.refetch();

    // Manual requeue of a FAILED delivery; the delivery worker sends it on its next run.
    const retryDelivery = useRetryDelivery({
        onSuccess: () => {
            toast.success(t('adminCommerce.webhooks.retried'));
            void refresh();
        },
    });

    async function handleTestDispatch() {
        setError(null);
        setMessage(null);
        try {
            const result = await testDispatch.mutateAsync();
            setMessage(`${statusLabel(result.status, t)}. ${result.message}`);
            await refresh();
        } catch {
            setError('admin.webhooks.testError');
        }
    }

    return (
        <div className="space-y-6">
            <Card className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5" role="status">
                    <StatusBadge status={status === 'QUEUED' ? 'READY' : status} label={statusLabel(status, t)}/>
                    <p className="m-0 min-w-0 flex-1 text-sm text-slate-600">
                        {status === 'UNCONFIGURED'
                            ? t('admin.webhooks.runtime.unconfigured')
                            : status === 'QUEUED'
                                ? t('admin.webhooks.runtime.queued')
                                : t('admin.webhooks.runtime.unknown')}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        variant="primary"
                        isLoading={isDispatching}
                        loadingText={t('admin.webhooks.recording')}
                        disabled={loading || status !== 'QUEUED'}
                        leftIcon={<Send size={16}/>}
                        onClick={() => void handleTestDispatch()}
                    >
                        {t('admin.webhooks.testEvent')}
                    </Button>
                </div>
            </Card>

            {error && <Alert variant="error" role="alert">{t(error)}</Alert>}
            {message && <Alert variant="info" role="status">{message}</Alert>}

            {loading ? (
                <div className="py-6">
                    <Spinner label={t('admin.webhooks.loading')}/>
                </div>
            ) : (
                <>
                    <WebhookSubscriptions items={webhooks} onChanged={() => void refresh()}/>
                    <section className="space-y-3 bg-transparent">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="m-0 text-base font-semibold text-foreground">
                                {t('admin.webhooks.deliveryLog', {count: logs.length})}
                            </h3>
                            <Badge variant="outline" size="sm" className="tabular-nums">
                                {logs.length}
                            </Badge>
                        </div>
                        {retryDelivery.error && <ErrorNotice error={retryDelivery.error}/>}
                        <SystemTable
                            label={t('admin.webhooks.logTable')}
                            tabIndex={0}
                            minWidthClass="min-w-[47.5rem]"
                            maxHeightClass="max-h-[calc(100dvh-18.125rem)]"
                            isEmpty={logs.length === 0}
                            empty={<p className="py-5 text-sm text-slate-500">{t('admin.webhooks.noDeliveries')}</p>}
                        >
                            <SystemTableHead>
                                <tr>
                                    <SystemTableTh>{t('admin.webhooks.col.destination')}</SystemTableTh>
                                    <SystemTableTh>{t('admin.webhooks.col.event')}</SystemTableTh>
                                    <SystemTableTh>{t('admin.webhooks.col.status')}</SystemTableTh>
                                    <SystemTableTh>HTTP</SystemTableTh>
                                    <SystemTableTh>{t('admin.webhooks.col.attempts')}</SystemTableTh>
                                    <SystemTableTh>{t('admin.webhooks.col.time')}</SystemTableTh>
                                    <SystemTableTh align="right">{t('admin.webhooks.col.actions')}</SystemTableTh>
                                </tr>
                            </SystemTableHead>
                            <SystemTableBody>
                                {logs.map(log => (
                                    <SystemTableRow key={log.id}>
                                        <SystemTableTd className="text-foreground">{log.subscriptionName}</SystemTableTd>
                                        <SystemTableTd className="text-foreground">
                                            {log.eventType}
                                            <div className="text-xs text-slate-500">{log.eventId ?? t('admin.webhooks.legacyEvent')}</div>
                                        </SystemTableTd>
                                        <SystemTableTd>
                                            <StatusBadge
                                                status={log.deliveryStatus === 'DELIVERED' ? 'COMPLETED' : log.deliveryStatus === 'RETRYING' ? 'PENDING' : log.deliveryStatus}
                                                label={statusLabel(log.deliveryStatus, t)}
                                            />
                                        </SystemTableTd>
                                        <SystemTableTd className="tabular-nums text-foreground">{log.responseStatusCode ?? t('admin.webhooks.noResponse')}</SystemTableTd>
                                        <SystemTableTd className="tabular-nums text-foreground">{log.retryCount}</SystemTableTd>
                                        <SystemTableTd className="tabular-nums text-foreground">{formatDate(log.attemptedAt)}</SystemTableTd>
                                        <SystemTableTd align="right">
                                            {log.deliveryStatus === 'FAILED' && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    disabled={retryDelivery.isPending}
                                                    aria-label={t('adminCommerce.webhooks.retry')}
                                                    title={t('adminCommerce.webhooks.retry')}
                                                    className="ml-auto h-8 w-8 shrink-0 px-0"
                                                    onClick={() => void (async () => {
                                                        if (await confirmDialog(t('adminCommerce.webhooks.retryConfirm', {event: log.eventType, name: log.subscriptionName}))) {
                                                            retryDelivery.mutate(log.id);
                                                        }
                                                    })()}
                                                >
                                                    <RotateCw size={13} aria-hidden="true"/>
                                                </Button>
                                            )}
                                        </SystemTableTd>
                                    </SystemTableRow>
                                ))}
                            </SystemTableBody>
                        </SystemTable>
                    </section>
                </>
            )}
        </div>
    );
}

export default function WebhooksPage() {
    return (
        <AdminPage title="admin.pages.webhooks.title" permission="USER_MANAGE" activeResource="webhooks">
            <WebhooksContent/>
        </AdminPage>
    );
}
