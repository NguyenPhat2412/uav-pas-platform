'use client';

import {useState} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {FolderKanban, MapPin, Pencil, Plus, Radar, Search, Trash2} from 'lucide-react';
import {PageGuard} from '@/components/customer/CustomerLayout';
import {Status} from '@/components/customer/CustomerUi';
import {ProjectSubscriptionsSection} from '@/components/project/ProjectSubscriptionsSection';
import {ProjectUpsertDialog} from '@/components/project/ProjectUpsertDialog';
import {ProjectZoneMapPreview} from '@/components/project/ProjectZoneMapPreview';
import {IllustratedEmptyState} from '@/components/shared/IllustratedEmptyState';
import {Alert, Button} from '@/components/ui';
import {extractActionableError} from '@/forms/marketplace-forms';
import {useMissions} from '@/hooks/useCustomerMissions';
import {useCustomerProjects, useProjectActions} from '@/hooks/useCustomerProjects';
import {useDebouncedValue} from '@/hooks/useDebouncedValue';
import {ApiError} from '@/lib/api';
import {formatShortDate} from '@/lib/format';
import {resolveEntityCoverImage} from '@/lib/marketplace/cover-resolver';
import {toMissionSlug} from '@/lib/url-slugs';
import {useI18n} from '@/providers/I18nContext';
import type {CustomerProject} from '@/types/project.types';

export default function CustomerProjectsPage() {
    return <PageGuard><CustomerProjectsView/></PageGuard>;
}

function CustomerProjectsView() {
    const {t, formatDate} = useI18n();
    const searchParams = useSearchParams();
    const paramProjectId = Number(searchParams.get('project') || '');

    const [search, setSearch] = useState('');
    const debouncedSearch = useDebouncedValue(search, 250);
    const [page, setPage] = useState(0);
    const [selectedId, setSelectedId] = useState<number | null>(
        Number.isFinite(paramProjectId) && paramProjectId > 0 ? paramProjectId : null,
    );
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingProject, setEditingProject] = useState<CustomerProject | null>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const projectsQuery = useCustomerProjects(page, debouncedSearch, 20);
    const actions = useProjectActions();
    const projects = projectsQuery.data?.content ?? [];
    const activeProject = projects.find(p => p.id === selectedId) ?? projects[0] ?? null;

    const projectOrdersQuery = useMissions('', 0, undefined, undefined, {
        projectId: activeProject?.id ?? null,
        enabled: Boolean(activeProject?.id),
    });
    const projectOrders = activeProject ? projectOrdersQuery.data?.content ?? [] : [];

    const handleDelete = async (id: number) => {
        setDeleteError(null);
        try {
            await actions.deleteProject.mutateAsync(id);
            setConfirmDeleteId(null);
            if (selectedId === id) setSelectedId(null);
        } catch (err) {
            setDeleteError(extractActionableError(err, t('missionDetail.actionFailed')));
        }
    };

    const openCreate = () => { setEditingProject(null); setDialogOpen(true); };

    return (
        <div className="flex flex-1 flex-col gap-4">
            <header className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-slate-200 bg-card p-4">
                <h1 className="m-0 min-w-0 truncate text-xl font-bold text-slate-900">{t('marketplaceShop.projectsTitle')}</h1>
                <Button type="button" aria-label={t('marketplaceShop.newProjectBtn')} title={t('marketplaceShop.newProjectBtn')} onClick={openCreate} className="h-10 w-10 p-0">
                    <Plus size={17} aria-hidden="true"/>
                </Button>
            </header>

            {deleteError && <Alert variant="error" role="alert" className="text-xs">{deleteError}</Alert>}

            {projectsQuery.isLoading ? (
                <div role="status" aria-busy="true" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="space-y-2.5 lg:col-span-4">
                        {[0, 1, 2].map(i => <div key={i} className="h-20 animate-pulse rounded-panel bg-slate-100"/>)}
                    </div>
                    <div className="h-72 animate-pulse rounded-panel bg-slate-100 lg:col-span-8"/>
                </div>
            ) : projectsQuery.isError ? (
                <Alert variant="error" role="alert" className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                        {projectsQuery.error instanceof ApiError && projectsQuery.error.status === 404
                            ? t('marketplaceShop.bookingApiUnavailable')
                            : t('errorPage.detail')}
                    </span>
                    <Button type="button" variant="outline" size="sm" onClick={() => void projectsQuery.refetch()}>
                        {t('common.retry')}
                    </Button>
                </Alert>
            ) : projects.length === 0 && !search.trim() ? (
                <div className="rounded-panel border border-slate-200 bg-card">
                    <IllustratedEmptyState
                        imageSrc="/images/process/step-02-gis-planning.webp"
                        imageAlt={t('marketplaceShop.emptyProjectsTitle')}
                        icon={FolderKanban}
                        title={t('marketplaceShop.emptyProjectsTitle')}
                        description={t('marketplaceShop.emptyProjectsDesc')}
                        action={
                            <Button type="button" leftIcon={<Plus size={15}/>} onClick={openCreate} className="min-h-11 whitespace-nowrap">
                                {t('marketplaceShop.emptyProjectsFirstCta')}
                            </Button>
                        }
                    />
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    {/* Project Selector List */}
                    <aside className="space-y-2.5 lg:col-span-4">
                        <label className="relative block">
                            <span className="sr-only">{t('common.search')}</span>
                            <Search size={15} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"/>
                            <input
                                type="search"
                                value={search}
                                onChange={e => {
                                    setSearch(e.target.value);
                                    setPage(0);
                                }}
                                placeholder={t('common.search')}
                                className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] pr-3 pl-9 text-xs text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                            />
                        </label>
                        {projects.length === 0 ? (
                            <div role="status" className="space-y-2 rounded-panel border border-slate-200 bg-card p-4 text-center">
                                <p className="m-0 text-xs text-slate-600">{t('publicSite.catalog.emptyFiltered')}</p>
                                <Button type="button" size="sm" variant="outline" onClick={() => { setSearch(''); setPage(0); }}>
                                    {t('publicSite.catalog.resetFilters')}
                                </Button>
                            </div>
                        ) : null}
                        <div className="grid gap-2">
                            {projects.map(proj => {
                                const selected = activeProject?.id === proj.id;
                                const thumbSrc = resolveEntityCoverImage(proj.name, proj.province);
                                return (
                                    <button
                                        key={proj.id}
                                        type="button"
                                        onClick={() => setSelectedId(proj.id)}
                                        className={`flex w-full cursor-pointer items-center gap-3 rounded-panel border p-3 text-left transition-colors ${
                                            selected
                                                ? 'border-primary bg-uav-red-light/50'
                                                : 'border-slate-200 bg-card hover:bg-slate-50'
                                        }`}
                                    >
                                        <span className="relative h-13 w-13 shrink-0 overflow-hidden rounded-control border border-slate-200 bg-slate-100">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={thumbSrc} alt={proj.name} loading="lazy" decoding="async" className="h-full w-full object-cover"/>
                                            {proj.areaGeoJson && (
                                                <span title={t('missionMonitor.planTitle')} className="absolute right-1 bottom-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-primary text-white shadow-xs">
                                                    <Radar size={9} aria-hidden="true"/>
                                                </span>
                                            )}
                                        </span>
                                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                                            <strong className="line-clamp-2 text-sm font-semibold text-slate-900">{proj.name}</strong>
                                            <span className="inline-flex items-center gap-1 truncate whitespace-nowrap text-xs text-slate-500">
                                                <MapPin size={12} aria-hidden="true"/>{proj.province}
                                            </span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </aside>

                    {/* Active Project Workspace */}
                    {activeProject && (
                        <div className="space-y-4 lg:col-span-8">
                            <section className="rounded-panel border border-slate-200 bg-card p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0 space-y-1">
                                        <h2 className="m-0 line-clamp-2 text-lg font-bold text-slate-900">
                                            {activeProject.name}
                                        </h2>
                                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                            <MapPin size={13} className="text-primary" aria-hidden="true"/>
                                            {activeProject.province}
                                        </span>
                                        {activeProject.note && (
                                            <p className="m-0 pt-1 text-xs leading-relaxed text-slate-600">
                                                {activeProject.note}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Button type="button" variant="ghost" size="sm" aria-label={t('marketplaceShop.editProjectBtn')} title={t('marketplaceShop.editProjectBtn')} className="h-9 w-9 border-0 p-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground" onClick={() => { setEditingProject(activeProject); setDialogOpen(true); }}>
                                            <Pencil size={14} aria-hidden="true"/>
                                        </Button>
                                        <Button type="button" variant="danger" size="sm" aria-label={t('marketplaceShop.deleteProjectBtn')} title={t('marketplaceShop.deleteProjectBtn')} className="h-9 w-9 p-0" onClick={() => setConfirmDeleteId(activeProject.id)}>
                                            <Trash2 size={14} aria-hidden="true"/>
                                        </Button>
                                    </div>
                                </div>

                                <ProjectZoneMapPreview key={activeProject.id} areaGeoJson={activeProject.areaGeoJson}/>

                                {confirmDeleteId === activeProject.id && (
                                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-control border border-rose-200 bg-rose-50 p-3 text-xs text-danger">
                                        <span>{t('marketplaceShop.confirmDeleteProject')}</span>
                                        <div className="flex items-center gap-2">
                                            <Button type="button" variant="outline" size="sm" onClick={() => setConfirmDeleteId(null)}>{t('common.cancel')}</Button>
                                            <Button type="button" variant="danger" size="sm" isLoading={actions.deleteProject.isPending} onClick={() => void handleDelete(activeProject.id)}>
                                                {t('marketplaceShop.deleteProjectBtn')}
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </section>

                            <ProjectSubscriptionsSection projectId={activeProject.id}/>

                            {/* Orders under this Project */}
                            <section className="space-y-3 rounded-panel border border-slate-200 bg-card p-4">
                                <h3 className="m-0 whitespace-nowrap text-sm font-bold text-slate-900">
                                    {t('marketplaceShop.projectOrdersTitle')} ({projectOrders.length})
                                </h3>
                                {projectOrdersQuery.isLoading ? (
                                    <div className="h-16 animate-pulse rounded-control bg-slate-100"/>
                                ) : projectOrders.length === 0 ? (
                                    <p className="m-0 py-3 text-center text-xs text-slate-500">{t('marketplaceShop.emptyProjectOrders')}</p>
                                ) : (
                                    <div className="max-h-[340px] overflow-auto rounded-control border border-slate-200">
                                        <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                                            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500">
                                                <tr>
                                                    <th className="whitespace-nowrap px-3 py-2">{t('missions.code')}</th>
                                                    <th className="px-3 py-2">{t('missions.titleColumn')}</th>
                                                    <th className="whitespace-nowrap px-3 py-2">{t('missionDetail.plannedStart')}</th>
                                                    <th className="whitespace-nowrap px-3 py-2 text-right">{t('common.status')}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {projectOrders.map(mission => (
                                                    <tr key={mission.id} className="transition-colors hover:bg-slate-50">
                                                        <td className="whitespace-nowrap px-3 py-2 font-mono font-bold text-primary tabular-nums">
                                                            <Link href={`/customer/missions/${toMissionSlug(mission)}`} className="hover:underline">{mission.code}</Link>
                                                        </td>
                                                        <td className="max-w-[260px] px-3 py-2">
                                                            <Link href={`/customer/missions/${toMissionSlug(mission)}`} className="block truncate font-semibold text-slate-900 hover:text-primary" title={mission.title}>{mission.title}</Link>
                                                        </td>
                                                        <td className="whitespace-nowrap px-3 py-2 text-slate-500 tabular-nums">{formatShortDate(mission.startTime, formatDate)}</td>
                                                        <td className="whitespace-nowrap px-3 py-2 text-right"><Status value={mission.status}/></td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>
                        </div>
                    )}
                </div>
            )}

            <ProjectUpsertDialog
                key={editingProject?.id ?? 'create'}
                open={dialogOpen}
                editingProject={editingProject}
                onClose={() => setDialogOpen(false)}
                onSaved={saved => setSelectedId(saved.id)}
            />
        </div>
    );
}
