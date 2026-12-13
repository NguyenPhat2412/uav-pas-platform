'use client';

import {useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {
    Calendar,
    ClipboardList,
    Eye,
    FolderKanban,
    Layers,
    MapPin,
    Radio,
    Search,
    Store,
    User,
} from 'lucide-react';
import {Button, StatusBadge} from '@/components/ui';
import {
    MarketplaceCardListSkeleton,
    MarketplaceEmptyPanel,
    MarketplaceErrorPanel,
    MarketplacePagination,
    MarketplaceStatusTabs,
} from '@/components/marketplace/MarketplaceShared';
import {OrderTwoSidedDrawer} from '@/components/marketplace/OrderTwoSidedDrawer';
import {formatMarketplaceVnd, sanitizeMarketplaceText} from '@/forms/admin-marketplace-form';
import {
    useAdminMarketplaceOrders,
    useAdminMarketplaceRealtime,
    useAdminProviders,
} from '@/hooks/useAdminMarketplace';
import {useDebouncedValue} from '@/hooks/useDebouncedValue';
import {displayLabel} from '@/lib/presentation';
import {useI18n} from '@/providers/I18nContext';
import type {AdminMarketplaceOrder} from '@/types/marketplace.types';

const ORDER_STATUS_TABS = [
    '',
    'PENDING_CONFIRMATION',
    'CONFIRMED',
    'READY',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED',
] as const;

export function AdminMarketplaceOrders() {
    const {t, formatDate} = useI18n();
    const {wsConnected} = useAdminMarketplaceRealtime();
    const searchParams = useSearchParams();

    const urlProjectId = (searchParams.get('projectId') ?? '').replace(/\D/g, '');
    const [status, setStatus] = useState<string>('');
    const [projectId, setProjectId] = useState<string>(() => urlProjectId);
    const [syncedUrlProjectId, setSyncedUrlProjectId] = useState<string>(urlProjectId);
    const [providerId, setProviderId] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(0);
    if (urlProjectId !== syncedUrlProjectId) {
        setSyncedUrlProjectId(urlProjectId);
        setProjectId(urlProjectId);
        setPage(0);
    }
    const [selectedOrder, setSelectedOrder] = useState<AdminMarketplaceOrder | null>(null);

    const providersQuery = useAdminProviders('VERIFIED', '', 0);
    const verifiedProviders = providersQuery.data?.content ?? [];

    const debouncedSearch = useDebouncedValue(search, 250);
    const query = useAdminMarketplaceOrders({
        status,
        projectId,
        providerId,
        search: debouncedSearch,
        page,
    });

    const rawOrders = query.data?.content ?? [];
    const orders = rawOrders.filter(order => {
        if (projectId.trim() && (order.projectId == null || String(order.projectId) !== projectId.trim())) {
            return false;
        }
        if (providerId.trim() && (order.providerId == null || String(order.providerId) !== providerId.trim())) {
            return false;
        }
        return true;
    });

    const hasFilter = Boolean(status || projectId.trim() || providerId.trim() || search.trim());

    const statusTabs = ORDER_STATUS_TABS.map(code => ({
        value: code,
        label: code ? displayLabel(code) : t('adminCommerce.marketplace.orders.allStatuses'),
        icon: code === '' ? <Layers size={14} aria-hidden="true"/> : undefined,
    }));

    return (
        <div className="space-y-4">
            <section className="space-y-4">
                <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                            <h1 className="m-0 flex items-center gap-2 text-lg font-semibold text-on-surface">
                                <ClipboardList size={20} className="shrink-0 text-primary" aria-hidden="true"/>
                                <span className="truncate">{t('adminCommerce.marketplace.orders.pageTitle')}</span>
                            </h1>
                        </div>
                        <span
                            className={`inline-flex items-center gap-1.5 rounded-badge border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                                wsConnected
                                    ? 'border-slate-300 bg-slate-900 text-white'
                                    : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                        >
                            <Radio size={12} aria-hidden="true"/>
                            {wsConnected
                                ? t('adminCommerce.marketplace.dispatch.liveConnected')
                                : t('adminCommerce.marketplace.dispatch.liveReconnecting')}
                        </span>
                    </div>

                    <MarketplaceStatusTabs
                        ariaLabel={t('adminCommerce.marketplace.orders.statusFilter')}
                        value={status}
                        items={statusTabs}
                        onChange={next => { setStatus(next); setPage(0); }}
                    />

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <label className="relative">
                            <span className="sr-only">{t('adminCommerce.marketplace.orders.searchPlaceholder')}</span>
                            <Search size={14} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"/>
                            <input
                                type="search"
                                aria-label={t('adminCommerce.marketplace.orders.searchPlaceholder')}
                                value={search}
                                onChange={e => { setSearch(e.target.value); setPage(0); }}
                                placeholder={t('adminCommerce.marketplace.orders.searchPlaceholder')}
                                className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] pr-3 pl-8 text-xs font-medium text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                            />
                        </label>
                        <input
                            type="text"
                            inputMode="numeric"
                            aria-label={t('adminCommerce.marketplace.orders.projectFilter')}
                            value={projectId}
                            onChange={e => { setProjectId(e.target.value.replace(/\D/g, '')); setPage(0); }}
                            placeholder={t('adminCommerce.marketplace.orders.projectPlaceholder')}
                            className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] px-3 text-xs font-medium text-foreground placeholder:text-slate-400 tabular-nums outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                        />
                        <select
                            aria-label={t('adminCommerce.marketplace.orders.providerFilter')}
                            value={providerId}
                            onChange={e => { setProviderId(e.target.value); setPage(0); }}
                            className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] px-3 text-xs font-medium text-foreground outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                        >
                            <option value="">{t('adminCommerce.marketplace.orders.allProviders')}</option>
                            {verifiedProviders.map(p => (
                                <option key={p.id} value={String(p.id)}>
                                    {sanitizeMarketplaceText(p.displayName)} ({p.province})
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div>
                    {query.isLoading ? (
                        <MarketplaceCardListSkeleton rows={4}/>
                    ) : query.isError ? (
                        <MarketplaceErrorPanel message={t('adminCommerce.marketplace.orders.loadError')} error={query.error} onRetry={() => void query.refetch()}/>
                    ) : orders.length === 0 ? (
                        <MarketplaceEmptyPanel
                            icon={<ClipboardList size={20} aria-hidden="true"/>}
                            title={t('adminCommerce.marketplace.orders.emptyTitle')}
                            detail={t('adminCommerce.marketplace.orders.emptyDetail')}
                            hasFilter={hasFilter}
                            onClearFilter={() => { setStatus(''); setProjectId(''); setProviderId(''); setSearch(''); setPage(0); }}
                            onRefresh={() => void query.refetch()}
                        />
                    ) : (
                        <div className={`relative max-h-[calc(100dvh-290px)] overflow-auto transition-opacity ${query.isPlaceholderData ? 'opacity-60' : ''}`}>
                            <table className="w-full min-w-[860px] border-collapse bg-transparent text-left text-[13px]">
                                <thead className="sticky top-0 z-10 border-y border-border bg-background text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="py-2.5 pr-3 pl-1">Đơn hàng</th>
                                        <th className="px-3 py-2.5">Khách hàng</th>
                                        <th className="px-3 py-2.5">Đối tác</th>
                                        <th className="px-3 py-2.5">Ngày bay</th>
                                        <th className="px-3 py-2.5 text-right">Giá trị</th>
                                        <th className="px-3 py-2.5">Trạng thái</th>
                                        <th className="py-2.5 pr-1 pl-3 text-right">Chi tiết</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {orders.map(order => (
                                        <tr key={order.id} className="border-b border-border/70 align-middle transition-colors hover:bg-slate-900/[0.03]">
                                            <td className="py-2.5 pr-3 pl-1">
                                                <div className="min-w-0 space-y-0.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="rounded-badge bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                                                            {order.code}
                                                        </span>
                                                        <strong className="max-w-56 truncate text-[13px] font-semibold text-on-surface">
                                                            {sanitizeMarketplaceText(order.title)}
                                                        </strong>
                                                    </div>
                                                    {order.locationName && (
                                                        <span className="inline-flex max-w-60 items-center gap-1 truncate text-[11px] text-muted">
                                                            <MapPin size={11} className="shrink-0" aria-hidden="true"/>
                                                            <span className="truncate">{sanitizeMarketplaceText(order.locationName)}</span>
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-3 py-2.5 text-xs">
                                                <div className="inline-flex max-w-40 items-center gap-1 font-medium text-on-surface">
                                                    <User size={12} className="shrink-0 text-muted" aria-hidden="true"/>
                                                    <span className="truncate">{sanitizeMarketplaceText(order.customerName) || (order.customerId ? `#${order.customerId}` : '—')}</span>
                                                </div>
                                                {(order.projectName || order.projectId) && (
                                                    <div className="flex max-w-40 items-center gap-1 text-[11px] text-muted">
                                                        <FolderKanban size={11} className="shrink-0" aria-hidden="true"/>
                                                        <span className="truncate">{sanitizeMarketplaceText(order.projectName) || `#${order.projectId}`}</span>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-3 py-2.5 text-xs">
                                                <span className="inline-flex max-w-40 items-center gap-1 font-medium text-on-surface">
                                                    <Store size={12} className="shrink-0 text-muted" aria-hidden="true"/>
                                                    <span className="truncate">
                                                        {sanitizeMarketplaceText(order.providerDisplayName) ||
                                                            t('adminCommerce.marketplace.orders.unassignedProvider')}
                                                    </span>
                                                </span>
                                            </td>
                                            <td className="px-3 py-2.5 text-xs whitespace-nowrap text-muted tabular-nums">
                                                {order.requestedDate ? (
                                                    <span className="inline-flex items-center gap-1">
                                                        <Calendar size={12} aria-hidden="true"/>
                                                        {formatDate(order.requestedDate)}
                                                    </span>
                                                ) : '—'}
                                            </td>
                                            <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                                                {order.quotedSubtotalVnd != null ? (
                                                    <strong className="text-[13px] font-bold text-primary">
                                                        {formatMarketplaceVnd(Number(order.quotedSubtotalVnd))}
                                                    </strong>
                                                ) : '—'}
                                            </td>
                                            <td className="px-3 py-2.5 whitespace-nowrap">
                                                <div className="flex flex-wrap items-center gap-1">
                                                    <StatusBadge status={order.status}/>
                                                    {order.providerResponseStatus && order.providerResponseStatus !== 'NOT_APPLICABLE' && (
                                                        <StatusBadge status={order.providerResponseStatus}/>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-2.5 pr-1 pl-3 text-right">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    aria-label={t('adminCommerce.marketplace.orders.detailBtn')}
                                                    title={t('adminCommerce.marketplace.orders.detailBtn')}
                                                    onClick={() => setSelectedOrder(order)}
                                                    className="h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                                >
                                                    <Eye size={14} aria-hidden="true"/>
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <MarketplacePagination
                        page={page}
                        size={query.data?.size ?? 20}
                        totalElements={query.data?.totalElements ?? 0}
                        onPageChange={setPage}
                    />
                </div>
            </section>
            {selectedOrder && (
                <OrderTwoSidedDrawer
                    initialOrder={selectedOrder}
                    onClose={() => setSelectedOrder(null)}
                />
            )}
        </div>
    );
}
