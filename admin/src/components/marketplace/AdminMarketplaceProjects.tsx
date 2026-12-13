'use client';

import {useState} from 'react';
import Link from 'next/link';
import {
    ClipboardList,
    Eye,
    FolderKanban,
    Layers,
    MapPin,
    Search,
    User,
} from 'lucide-react';
import {ProvinceSelect} from '@/components/shared/ProvinceSelect';
import {Button} from '@/components/ui';
import {
    MarketplaceCardListSkeleton,
    MarketplaceEmptyPanel,
    MarketplaceErrorPanel,
    MarketplacePagination,
} from '@/components/marketplace/MarketplaceShared';
import {ProjectSubscriptionsDrawer} from '@/components/marketplace/ProjectSubscriptionsDrawer';
import {sanitizeMarketplaceText} from '@/forms/admin-marketplace-form';
import {useAdminCustomerProjects} from '@/hooks/useAdminMarketplace';
import {useDebouncedValue} from '@/hooks/useDebouncedValue';
import {useI18n} from '@/providers/I18nContext';
import type {AdminCustomerProject, AdminProjectStatus} from '@/types/marketplace.types';

export function AdminMarketplaceProjects() {
    const {t} = useI18n();
    const [keyword, setKeyword] = useState('');
    const [province, setProvince] = useState('');
    const [status, setStatus] = useState<AdminProjectStatus | ''>('');
    const [page, setPage] = useState(0);
    const [selectedProject, setSelectedProject] = useState<AdminCustomerProject | null>(null);

    const debouncedKeyword = useDebouncedValue(keyword, 250);
    const debouncedProvince = useDebouncedValue(province, 250);
    const query = useAdminCustomerProjects({
        keyword: debouncedKeyword,
        province: debouncedProvince,
        status,
        page,
        size: 20,
    });
    const projects = query.data?.content ?? [];
    const totalElements = query.data?.totalElements ?? projects.length;
    const hasFilter = Boolean(keyword.trim() || province.trim() || status);

    const clearFilters = () => {
        setKeyword('');
        setProvince('');
        setStatus('');
        setPage(0);
    };

    return (
        <div className="space-y-4">
            <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="m-0 flex items-center gap-2 text-lg font-semibold text-on-surface">
                            <FolderKanban size={20} className="shrink-0 text-primary" aria-hidden="true"/>
                            <span className="truncate">{t('adminCommerce.marketplace.projects.pageTitle')}</span>
                        </h1>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                    <div className="relative sm:col-span-2">
                        <Search
                            size={14}
                            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
                            aria-hidden="true"
                        />
                        <input
                            type="search"
                            aria-label={t('adminCommerce.marketplace.projects.searchPlaceholder')}
                            value={keyword}
                            onChange={e => {
                                setKeyword(e.target.value);
                                setPage(0);
                            }}
                            placeholder={t('adminCommerce.marketplace.projects.searchPlaceholder')}
                            className="h-9 w-full rounded-control border border-border-input bg-transparent pr-3 pl-8 text-xs focus:bg-background"
                        />
                    </div>
                    <ProvinceSelect
                        ariaLabel={t('adminCommerce.marketplace.projects.provincePlaceholder')}
                        value={province}
                        onChange={next => {
                            setProvince(next);
                            setPage(0);
                        }}
                        placeholder={t('adminCommerce.marketplace.projects.provincePlaceholder')}
                        className="h-9 w-full rounded-control border border-border-input bg-transparent px-2.5 text-xs"
                    />
                    <div className="flex items-center gap-2">
                        <select
                            aria-label={t('adminCommerce.marketplace.projects.statusFilter')}
                            value={status}
                            onChange={e => {
                                setStatus(e.target.value as AdminProjectStatus | '');
                                setPage(0);
                            }}
                            className="h-9 flex-1 rounded-control border border-border-input bg-transparent px-2.5 text-xs"
                        >
                            <option value="">{t('adminCommerce.marketplace.projects.statusAll')}</option>
                            <option value="ACTIVE">{t('adminCommerce.marketplace.projects.statusActive')}</option>
                            <option value="ARCHIVED">{t('adminCommerce.marketplace.projects.statusArchived')}</option>
                        </select>
                        {hasFilter && (
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={clearFilters}
                                className="whitespace-nowrap"
                            >
                                {t('adminCommerce.marketplace.clearFilter')}
                            </Button>
                        )}
                    </div>
                </div>

                <div>
                    {query.isLoading ? (
                        <MarketplaceCardListSkeleton rows={4}/>
                    ) : query.isError ? (
                        <MarketplaceErrorPanel
                            message={t('adminCommerce.marketplace.projects.loadError')}
                            error={query.error}
                            onRetry={() => void query.refetch()}
                        />
                    ) : projects.length === 0 ? (
                        <MarketplaceEmptyPanel
                            icon={<FolderKanban size={24} aria-hidden="true"/>}
                            title={t('adminCommerce.marketplace.projects.emptyTitle')}
                            detail={t('adminCommerce.marketplace.projects.emptyDetail')}
                            hasFilter={hasFilter}
                            onClearFilter={clearFilters}
                            onRefresh={() => void query.refetch()}
                        />
                    ) : (
                        <>
                            <div className="relative max-h-[calc(100dvh-265px)] overflow-auto">
                                <table className="w-full min-w-[780px] border-collapse bg-transparent text-left text-[13px]">
                                    <thead className="sticky top-0 z-10 border-y border-border bg-background text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
                                        <tr>
                                            <th className="py-2.5 pr-3 pl-1">Dự án</th>
                                            <th className="px-3 py-2.5">Khách hàng</th>
                                            <th className="px-3 py-2.5">Khu vực</th>
                                            <th className="px-3 py-2.5">Gói / Chuyến</th>
                                            <th className="px-3 py-2.5">Trạng thái</th>
                                            <th className="py-2.5 pr-1 pl-3 text-right">Thao tác</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {projects.map(project => {
                                            const customerDisplay =
                                                sanitizeMarketplaceText(project.customerFullName) ||
                                                project.customerUsername ||
                                                (project.customerId ? `#${project.customerId}` : '—');
                                            return (
                                                <tr key={project.id} className="border-b border-border/70 align-middle transition-colors hover:bg-slate-900/[0.03]">
                                                    <td className="py-2.5 pr-3 pl-1">
                                                        <div className="flex items-center gap-2">
                                                            <span className="rounded-badge bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] font-semibold whitespace-nowrap text-white">
                                                                {project.code}
                                                            </span>
                                                            <strong className="max-w-60 truncate text-[13px] font-semibold text-on-surface">
                                                                {sanitizeMarketplaceText(project.name)}
                                                            </strong>
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-2.5 text-xs">
                                                        <span className="inline-flex max-w-44 items-center gap-1 font-medium text-on-surface">
                                                            <User size={12} className="shrink-0 text-muted" aria-hidden="true"/>
                                                            <span className="truncate">{customerDisplay}</span>
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2.5 text-xs whitespace-nowrap text-muted">
                                                        {project.province ? (
                                                            <span className="inline-flex items-center gap-1">
                                                                <MapPin size={12} aria-hidden="true"/>{project.province}
                                                            </span>
                                                        ) : '—'}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-xs whitespace-nowrap text-muted tabular-nums">
                                                        <span className="inline-flex items-center gap-2.5">
                                                            <span className="inline-flex items-center gap-1">
                                                                <Layers size={12} aria-hidden="true"/>
                                                                {t('adminCommerce.marketplace.projects.activeSubsBadge', {count: project.activeSubscriptionCount ?? 0})}
                                                            </span>
                                                            <span className="inline-flex items-center gap-1">
                                                                <ClipboardList size={12} aria-hidden="true"/>
                                                                {t('adminCommerce.marketplace.projects.missionsBadge', {count: project.missionCount ?? 0})}
                                                            </span>
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2.5 whitespace-nowrap">
                                                        <span className={`rounded-badge px-2 py-0.5 text-[11.5px] font-semibold ${
                                                            project.status === 'ACTIVE' ? 'bg-slate-100 text-on-surface' : 'bg-amber-100 text-amber-800'
                                                        }`}>
                                                            {project.status === 'ACTIVE'
                                                                ? t('adminCommerce.marketplace.projects.statusActive')
                                                                : t('adminCommerce.marketplace.projects.statusArchived')}
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 pr-1 pl-3 text-right">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <Link
                                                                href={`/admin/marketplace/orders?projectId=${project.id}`}
                                                                aria-label={t('adminCommerce.marketplace.projects.viewOrdersBtn')}
                                                                title={t('adminCommerce.marketplace.projects.viewOrdersBtn')}
                                                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground"
                                                            >
                                                                <ClipboardList size={14} aria-hidden="true"/>
                                                            </Link>
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="ghost"
                                                                aria-label={t('adminCommerce.marketplace.projects.inspectBtn')}
                                                                title={t('adminCommerce.marketplace.projects.inspectBtn')}
                                                                onClick={() => setSelectedProject(project)}
                                                                className="h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                                            >
                                                                <Eye size={14} aria-hidden="true"/>
                                                            </Button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            <MarketplacePagination
                                page={page}
                                size={20}
                                totalElements={totalElements}
                                onPageChange={setPage}
                            />
                        </>
                    )}
                </div>
            </section>

            {selectedProject && (
                <ProjectSubscriptionsDrawer
                    project={selectedProject}
                    onClose={() => setSelectedProject(null)}
                />
            )}
        </div>
    );
}
