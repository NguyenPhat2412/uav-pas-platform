'use client';

import {useEffect, useState} from 'react';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Copy, Eye, FolderOpen, PackageSearch, Plus, RotateCcw, Search} from 'lucide-react';
import {PageGuard} from '@/components/customer/CustomerLayout';
import {Button, Status} from '@/components/customer/CustomerUi';
import {
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {LoadingRows} from '@/components/data/WorkspaceState';
import {OrderStatusBar} from '@/components/mission/customer/OrderStatusBar';
import {IllustratedEmptyState} from '@/components/shared/IllustratedEmptyState';
import {formatVndCompact} from '@/forms/marketplace-forms';
import {resolveEntityCoverImage} from '@/lib/marketplace/cover-resolver';
import {missionListFilters, missionPageRange} from '@/forms/mission-form';
import {mapMissionToOrderStatusGroup, ORDER_STATUS_GROUPS} from '@/forms/project-form';
import {useMissionActions, useMissions} from '@/hooks/useCustomerMissions';
import {useCustomerProjects} from '@/hooks/useCustomerProjects';
import {formatDate} from '@/lib/presentation';
import {toMissionSlug} from '@/lib/url-slugs';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import type {OrderStatusGroup} from '@/types/project.types';

export default function MissionsPage() {
    return (
        <PageGuard>
            <Missions/>
        </PageGuard>
    );
}

function Missions() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const initialGroup = (searchParams.get('group') || '') as OrderStatusGroup | '';
    const validInitialGroup = ORDER_STATUS_GROUPS.includes(initialGroup as OrderStatusGroup) ? initialGroup : '';

    const actions = useMissionActions();
    const {can} = useAuth();
    const {t} = useI18n();

    const [cloningId, setCloningId] = useState<number | null>(null);
    const [filters, setFilters] = useState(missionListFilters('', ''));
    const [statusGroup, setStatusGroup] = useState<OrderStatusGroup | ''>(validInitialGroup);
    const [projectId, setProjectId] = useState<number | ''>('');
    const [search, setSearch] = useState('');

    useEffect(() => {
        const timer = setTimeout(() => setSearch(filters.search.trim()), 300);
        return () => clearTimeout(timer);
    }, [filters.search]);

    const projectsQuery = useCustomerProjects(0, '', 50);
    const projects = projectsQuery.data?.content ?? [];

    const query = useMissions(search, filters.page, undefined, undefined, {
        projectId: projectId === '' ? null : projectId,
        statusGroup,
    });

    const page = query.data;
    const rawItems = page?.content ?? [];
    const items = statusGroup
        ? rawItems.filter(m => mapMissionToOrderStatusGroup(m) === statusGroup)
        : rawItems;
    const range = page ? missionPageRange(page) : undefined;
    const filtered = Boolean(filters.search || statusGroup || projectId !== '');

    const resetFilters = () => {
        setFilters(missionListFilters('', ''));
        setStatusGroup('');
        setProjectId('');
    };

    return (
        <div className="flex flex-1 flex-col gap-4">
            {/* Shopee-style 5 Status Icon Strip */}
            <OrderStatusBar
                showAllTab
                activeGroup={statusGroup}
                onSelectGroup={next => {
                    setStatusGroup(next);
                    setFilters(v => ({...v, page: 0}));
                }}
            />

            {/* Search + Project Filter + Book Service CTA */}
            <div className="flex flex-wrap items-center gap-2">
                <label className="relative min-w-[12.5rem] max-w-md flex-1">
                    <span className="sr-only">{t('missions.search')}</span>
                    <Search size={14} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"/>
                    <input
                        type="search"
                        aria-label={t('missions.search')}
                        placeholder={t('missions.searchPlaceholder')}
                        value={filters.search}
                        onChange={e => setFilters(missionListFilters(e.target.value, filters.status))}
                        className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] pr-3 pl-9 text-[0.8125rem] text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                    />
                </label>

                {projects.length > 0 && (
                    <select
                        value={projectId}
                        aria-label={t('marketplaceShop.filterByProject')}
                        onChange={e => {
                            setProjectId(e.target.value ? Number(e.target.value) : '');
                            setFilters(v => ({...v, page: 0}));
                        }}
                        className="h-9 appearance-none rounded-control border-0 bg-slate-900/[0.04] pl-3 pr-8 text-xs font-medium text-foreground outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                    >
                        <option value="">{t('marketplaceShop.allProjects')}</option>
                        {projects.map(p => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </select>
                )}

                {filtered && (
                    <Button variant="ghost" onClick={resetFilters} aria-label={t('missions.clearFilters')} title={t('missions.clearFilters')} className="h-9 w-9 border-0 p-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground">
                        <RotateCcw size={14} aria-hidden="true"/>
                    </Button>
                )}

                {can('MISSION_CREATE') && (
                    <Link href="/customer/services" aria-label={t('marketplaceShop.subscribeForProject')} title={t('marketplaceShop.subscribeForProject')} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(171,37,35,0.2)] transition-colors hover:bg-primary-hover">
                        <Plus size={16} aria-hidden="true"/>
                    </Link>
                )}
            </div>

            {/* List Body */}
            <div className="overflow-hidden bg-transparent">
                {query.isError ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-rose-50 px-4 py-3 text-xs text-danger" role="alert">
                        <span>{t('missions.loadError')}</span>
                        <Button variant="secondary" onClick={() => void query.refetch()}>
                            {t('common.retry')}
                        </Button>
                    </div>
                ) : query.isLoading ? (
                    <LoadingRows/>
                ) : items.length === 0 ? (
                    <IllustratedEmptyState
                        imageSrc="/images/hero-slides/uav-hero-1.webp"
                        imageAlt={t('marketplaceShop.emptyOrdersTitle')}
                        icon={PackageSearch}
                        title={filtered ? t('missions.emptyFiltered') : t('marketplaceShop.emptyOrdersTitle')}
                        description={filtered ? t('marketplaceShop.emptyCatalogDesc') : t('marketplaceShop.emptyOrdersDesc')}
                        action={
                            filtered ? (
                                <Button variant="secondary" onClick={resetFilters}>
                                    <RotateCcw size={13} className="mr-1 inline" aria-hidden="true"/>
                                    {t('missions.clearFilters')}
                                </Button>
                            ) : (
                                <Link
                                    href="/customer/services"
                                    className="inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-4 text-xs font-bold whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary-hover"
                                >
                                    {t('marketplaceShop.exploreCatalog')}
                                </Link>
                            )
                        }
                    />
                ) : (
                    <>
                        {!!range?.total && (
                            <div className="pb-2 text-xs font-medium text-muted tabular-nums" role="status">
                                {t('missions.range', {first: range.first, last: range.last, total: range.total})}
                            </div>
                        )}
                        <SystemTable
                            label={t('nav.missions')}
                            maxHeightClass="max-h-[calc(100dvh-18.125rem)]"
                            minWidthClass="min-w-[42rem]"
                            className={`transition-opacity duration-150 ${
                                query.isPlaceholderData ? 'opacity-65' : 'opacity-100'
                            }`}
                        >
                            <SystemTableHead>
                                <tr>
                                    <SystemTableTh>Mã đơn</SystemTableTh>
                                    <SystemTableTh>Nhiệm vụ & Dự án</SystemTableTh>
                                    <SystemTableTh>Lịch bay</SystemTableTh>
                                    <SystemTableTh>Giá trị</SystemTableTh>
                                    <SystemTableTh>{t('common.status')}</SystemTableTh>
                                    <SystemTableTh align="right">{t('billingPage.actions')}</SystemTableTh>
                                </tr>
                            </SystemTableHead>
                            <SystemTableBody>
                                {items.map(mission => {
                                    const slugHref = `/customer/missions/${toMissionSlug(mission)}`;
                                    const thumbSrc = resolveEntityCoverImage(mission.title, mission.missionType);
                                    return (
                                        <SystemTableRow key={mission.id}>
                                            <SystemTableTd className="whitespace-nowrap font-mono font-bold text-primary tabular-nums">
                                                <Link href={slugHref} className="hover:underline">
                                                    {mission.code}
                                                </Link>
                                            </SystemTableTd>
                                            <SystemTableTd className="max-w-[20rem]">
                                                <div className="flex min-w-0 items-center gap-2.5">
                                                    <Link href={slugHref} className="relative h-9 w-9 shrink-0 overflow-hidden rounded-control border border-slate-200 bg-slate-100">
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img src={thumbSrc} alt={mission.title} loading="lazy" decoding="async" className="h-full w-full object-cover"/>
                                                    </Link>
                                                    <div className="min-w-0">
                                                        <Link href={slugHref} className="block truncate text-xs font-semibold text-slate-900 hover:text-primary" title={mission.title}>{mission.title}</Link>
                                                        {mission.projectName && (
                                                            <span className="mt-0.5 inline-flex items-center gap-1 text-[0.6875rem] text-slate-500">
                                                                <FolderOpen size={10} aria-hidden="true"/>
                                                                <span className="max-w-[12.5rem] truncate">{mission.projectName}</span>
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </SystemTableTd>
                                            <SystemTableTd className="whitespace-nowrap tabular-nums text-slate-600">{formatDate(mission.startTime)}</SystemTableTd>
                                            <SystemTableTd className="whitespace-nowrap font-bold tabular-nums text-slate-900">{mission.quotedSubtotalVnd != null ? formatVndCompact(mission.quotedSubtotalVnd) : '—'}</SystemTableTd>
                                            <SystemTableTd className="whitespace-nowrap"><Status value={mission.status}/></SystemTableTd>
                                            <SystemTableTd align="right" className="whitespace-nowrap">
                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                    <Link href={slugHref} aria-label={t('marketplaceShop.homeViewDetails')} title={t('marketplaceShop.homeViewDetails')} className="inline-flex h-8 w-8 items-center justify-center rounded-control bg-primary text-primary-foreground transition-colors hover:bg-primary-hover">
                                                        <Eye size={14} aria-hidden="true"/>
                                                    </Link>
                                                    {can('MISSION_CREATE') && (
                                                        <Button
                                                            variant="ghost"
                                                            disabled={cloningId !== null}
                                                            aria-label={cloningId === mission.id ? t('capabilities.clone.cloning') : t('capabilities.clone.action')}
                                                            title={cloningId === mission.id ? t('capabilities.clone.cloning') : t('capabilities.clone.action')}
                                                            className="h-8 w-8 border-0 p-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                                            onClick={async () => {
                                                                setCloningId(mission.id);
                                                                const cloned = await actions.clone.mutateAsync(mission.id).catch(() => null);
                                                                setCloningId(null);
                                                                if (cloned) router.push(`/customer/missions/${toMissionSlug(cloned)}`);
                                                            }}
                                                        >
                                                            <Copy size={14} aria-hidden="true"/>
                                                        </Button>
                                                    )}
                                                </div>
                                            </SystemTableTd>
                                        </SystemTableRow>
                                    );
                                })}
                            </SystemTableBody>
                        </SystemTable>
                    </>
                )}

                {page && (page.totalPages > 1 || filters.page > 0) && (
                    <nav className="flex items-center justify-between gap-[0.75rem] border-t border-border/70 bg-transparent py-[0.625rem] text-[0.75rem] tabular-nums" aria-label={t('missions.pagination')}>
                        <Button
                            variant="secondary"
                            disabled={filters.page === 0 || query.isFetching}
                            onClick={() => setFilters(v => ({...v, page: Math.max(0, v.page - 1)}))}
                        >
                            {t('missions.prevPage')}
                        </Button>
                        <span aria-live="polite" className="whitespace-nowrap font-semibold text-slate-600">
                            {t('missions.pageOf', {page: page.page + 1, total: Math.max(page.totalPages, page.page + 1)})}
                        </span>
                        <Button
                            variant="secondary"
                            disabled={!page.hasNext || query.isFetching}
                            onClick={() => setFilters(v => ({...v, page: v.page + 1}))}
                        >
                            {t('missions.nextPage')}
                        </Button>
                    </nav>
                )}
            </div>
        </div>
    );
}
