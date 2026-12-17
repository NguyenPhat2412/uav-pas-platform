'use client';
import {MEDIA_ACCEPT, mediaUploadPolicy, mediaUploadRetention} from "@/utils/media-policy";
import {displayLabel} from "@/lib/presentation";
import {useState} from 'react';
import {ChevronLeft, ChevronRight, FileText, Search, Upload, X} from 'lucide-react';
import {
    Badge,
    Button,
    Input,
    ModalDialog,
    OptionalMark,
    RequiredMark,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {useAuth} from '@/providers/AuthContext';
import {useMediaMutations} from '@/hooks/useMedia';
import {useCollection} from '@/hooks/useCollection';
import {MEDIA_VISIBILITIES, type MediaAsset, type MediaVisibility} from "@/types/resources";
import {Detail, ErrorNotice, selectClass} from "@/components/data/ResourceState";
import {EmptyState, QueryState} from '@/components/data/WorkspaceState';
import {useI18n} from '@/providers/I18nContext';

export function MediaPanel() {
    const {can} = useAuth();
    const {t} = useI18n();
    const query = useCollection('media');
    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(10);
    const [openUpload, setOpenUpload] = useState(false);
    const [file, setFile] = useState<File>();
    const [link, setLink] = useState({type: '', id: ''});
    const [visibility, setVisibility] = useState<MediaVisibility>('PRIVATE');
    const [stage, setStage] = useState<{ key: string; params?: Record<string, string | number> }>();
    const [incompleteUploadId, setIncompleteUploadId] = useState<number>();
    const [preview, setPreview] = useState<{ asset: MediaAsset; url: string }>();
    const [deleting, setDeleting] = useState<number>();
    const {upload, confirm, remove, open} = useMediaMutations();

    const runUpload = async (selected: File, existing?: MediaAsset) => {
        confirm.reset();
        open.reset();
        try {
            // The API accepts or rejects the type and size (MediaUploadPolicy) when the upload is registered.
            await upload.mutateAsync({
                file: selected, existing, link, visibility,
                onStep: (step, asset) => {
                    if (step === 'registering') {
                        setIncompleteUploadId(undefined);
                        setStage({key: 'opsAssets.media.stage.registering'});
                    } else if (step === 'uploading' && asset) {
                        setIncompleteUploadId(asset.id);
                        setStage({key: 'opsAssets.media.stage.uploading', params: {id: asset.id}});
                    } else setStage({key: 'opsAssets.media.stage.confirming'});
                },
            });
            setIncompleteUploadId(undefined);
            setStage({key: 'opsAssets.media.stage.uploaded'});
            setFile(undefined);
            if (!existing) setOpenUpload(false);
        } catch {
            setStage({key: 'opsAssets.media.stage.failed'});
        } finally {
            await query.refetch();
        }
    };

    const confirmAsset = async (id: number) => {
        upload.reset();
        open.reset();
        try {
            await confirm.mutateAsync(id);
            if (id === incompleteUploadId) setIncompleteUploadId(undefined);
            setStage({key: 'opsAssets.media.stage.confirmed'});
        } catch { /* Visible confirmation error replaces the preceding upload error. */
        }
    };

    const uploadButton = can('MEDIA_UPLOAD') ? (
        <Button size="sm" leftIcon={<Upload size={14}/>} onClick={() => setOpenUpload(true)}>
            {t('opsAssets.media.uploadAction')}
        </Button>
    ) : undefined;

    const filteredAssets = (query.data || []).filter(
        asset => (!typeFilter || asset.type === typeFilter) && (!search || asset.originalName.toLowerCase().includes(search.toLowerCase())),
    );
    const totalCount = filteredAssets.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const currentPage = Math.min(pageIndex, totalPages - 1);
    const pagedAssets = filteredAssets.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

    return <div className="space-y-4">
        <ModalDialog
            open={openUpload && can('MEDIA_UPLOAD')}
            onClose={() => {
                if (!upload.isPending) setOpenUpload(false);
            }}
            title={t('opsAssets.media.uploadAction')}
            closeLabel={t('opsShared.state.close')}
            maxWidth="xl"
            footer={
                <>
                    <Button
                        size="sm"
                        variant="secondary"
                        type="button"
                        disabled={upload.isPending}
                        onClick={() => setOpenUpload(false)}
                    >
                        {t('opsAssets.shared.closeForm')}
                    </Button>
                    <Button
                        size="sm"
                        type="submit"
                        form="media-upload-form"
                        disabled={upload.isPending || !file}
                        isLoading={upload.isPending}
                    >
                        {t('opsAssets.media.uploadAndConfirm')}
                    </Button>
                </>
            }
        >
            <form
                id="media-upload-form"
                className="space-y-4"
                onSubmit={event => {
                    event.preventDefault();
                    if (file) void runUpload(file);
                }}
            >
                <div className="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                        <span className="text-xs font-medium text-foreground">
                            {t('opsAssets.media.uploadFile')}
                            <RequiredMark/>
                        </span>
                        <div className="flex flex-wrap items-center gap-2.5 rounded-control border border-border-input bg-[#fafafa] p-2.5">
                            <label
                                htmlFor="media-upload-file"
                                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-border-input bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-slate-100 ${upload.isPending ? 'pointer-events-none opacity-60' : ''}`}
                            >
                                <Upload size={14} aria-hidden="true"/>
                                <span>{t('opsAssets.media.chooseFile')}</span>
                                <input
                                    id="media-upload-file"
                                    type="file"
                                    accept={MEDIA_ACCEPT}
                                    aria-required
                                    aria-label={t('opsAssets.media.uploadFile')}
                                    className="sr-only"
                                    disabled={upload.isPending}
                                    onChange={event => {
                                        const chosen = event.target.files?.[0];
                                        if (chosen) setFile(chosen);
                                        event.target.value = '';
                                    }}
                                />
                            </label>
                            {file ? (
                                <span className="inline-flex max-w-full items-center gap-1.5 rounded-badge bg-slate-200/70 px-2.5 py-1 text-xs font-medium text-foreground">
                                    <FileText size={13} className="shrink-0 text-slate-600" aria-hidden="true"/>
                                    <span className="truncate">{file.name}</span>
                                    <button
                                        type="button"
                                        disabled={upload.isPending}
                                        onClick={() => setFile(undefined)}
                                        aria-label={t('opsAssets.media.clearFile')}
                                        className="ml-0.5 inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-300/70 hover:text-foreground"
                                    >
                                        <X size={12} aria-hidden="true"/>
                                    </button>
                                </span>
                            ) : (
                                <span className="text-xs text-muted">{t('opsAssets.media.noFileSelected')}</span>
                            )}
                        </div>
                    </div>
                    <label className="flex flex-col gap-1 text-xs font-medium text-foreground">
                        <span>{t('opsAssets.media.linkResource')}<OptionalMark/></span>
                        <select
                            className={selectClass}
                            value={link.type}
                            onChange={event => setLink({type: event.target.value, id: ''})}
                        >
                            <option value="">{t('opsAssets.media.ownFile')}</option>
                            {['MISSION', 'STATION', 'UAV', 'EQUIPMENT'].map(type => (
                                <option key={type} value={type}>{displayLabel(type)}</option>
                            ))}
                        </select>
                    </label>
                    {link.type && (
                        <Input
                            id="media-resource-id"
                            required
                            label={t('opsAssets.media.resourceId')}
                            type="number"
                            aria-required
                            step={1}
                            value={link.id}
                            onChange={event => setLink({...link, id: event.target.value})}
                        />
                    )}
                    <label className="flex flex-col gap-1 text-xs font-medium text-foreground">
                        <span>{t('opsAssets.media.visibility.label')}<RequiredMark/></span>
                        <select
                            className={selectClass}
                            value={visibility}
                            onChange={event => setVisibility(event.target.value as MediaVisibility)}
                        >
                            {MEDIA_VISIBILITIES.map(level => (
                                <option key={level} value={level}>{t(`opsAssets.media.visibility.${level}`)}</option>
                            ))}
                        </select>
                    </label>
                </div>
                <p role="status" className="m-0 text-xs text-secondary">
                    {stage ? t(stage.key, stage.params) : mediaUploadPolicy(t) + ' ' + mediaUploadRetention(t)}
                </p>
                {upload.error && <ErrorNotice error={upload.error}/>}
            </form>
        </ModalDialog>
        {!openUpload && stage && <p role="status" className="m-0 text-sm text-secondary">{t(stage.key, stage.params)}</p>}
        <ErrorNotice error={(!openUpload ? upload.error : null) || confirm.error || open.error}/>
        <QueryState query={query}>
            <section className="overflow-visible bg-transparent" aria-label={t('opsShared.state.dataTable')}>
                <div className="flex flex-wrap items-center gap-2 pb-3">
                    <label className="relative flex min-w-[12.5rem] max-w-sm flex-1 items-center">
                        <span className="sr-only">{t('opsAssets.media.search')}</span>
                        <Search size={15} className="pointer-events-none absolute left-3 text-slate-400" aria-hidden="true"/>
                        <input
                            type="search"
                            aria-label={t('opsAssets.media.search')}
                            placeholder={t('opsAssets.media.searchPlaceholder')}
                            className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] pl-9 pr-3 text-[0.8125rem] text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                            value={search}
                            onChange={event => {
                                setSearch(event.target.value);
                                setPageIndex(0);
                            }}
                        />
                    </label>
                    <label className="inline-flex items-center">
                        <span className="sr-only">{t('opsAssets.media.typeFilter')}</span>
                        <select
                            aria-label={t('opsAssets.media.typeFilter')}
                            className={selectClass}
                            value={typeFilter}
                            onChange={event => {
                                setTypeFilter(event.target.value);
                                setPageIndex(0);
                            }}
                        >
                            <option value="">{t('opsAssets.media.allTypes')}</option>
                            {[...new Set((query.data || []).map(asset => asset.type))].map(type => (
                                <option key={type} value={type}>{displayLabel(type)}</option>
                            ))}
                        </select>
                    </label>
                    {uploadButton && <div className="ml-auto">{uploadButton}</div>}
                </div>
                <SystemTable
                    label={t('opsShared.state.dataTable')}
                    minWidthClass="min-w-[42.5rem]"
                    isEmpty={!filteredAssets.length}
                    empty={
                        <EmptyState
                            title={t('opsShared.state.noMatchingData')}
                            detail={t('opsShared.state.noMatchingDetail')}
                            action={!(query.data || []).length ? uploadButton : undefined}
                        />
                    }
                    footer={
                        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-transparent py-2.5 text-xs text-muted tabular-nums">
                            <span>
                                {currentPage * pageSize + 1}–{Math.min((currentPage + 1) * pageSize, totalCount)} / {totalCount}
                            </span>
                            <div className="flex items-center gap-2">
                                <label className="inline-flex items-center gap-1.5">
                                    <span className="sr-only">{t('console.table.showing')}</span>
                                    <select
                                        className="h-[1.75rem] rounded-control border border-border-input bg-card px-[0.5rem] text-[0.75rem] font-medium text-foreground"
                                        aria-label={t('console.table.rowsPerPage')}
                                        value={pageSize}
                                        onChange={event => {
                                            setPageSize(Number(event.target.value));
                                            setPageIndex(0);
                                        }}
                                    >
                                        {[5, 10, 20, 50].map(size => <option key={size} value={size}>{size}</option>)}
                                    </select>
                                </label>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={currentPage === 0}
                                    aria-label={t('console.table.previous')}
                                    title={t('console.table.previous')}
                                    onClick={() => setPageIndex(p => Math.max(0, p - 1))}
                                    className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                >
                                    <ChevronLeft size={14} aria-hidden="true"/>
                                </Button>
                                <span className="min-w-[3.5rem] text-center font-medium text-foreground">
                                    {currentPage + 1} / {totalPages}
                                </span>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={currentPage + 1 >= totalPages}
                                    aria-label={t('console.table.next')}
                                    title={t('console.table.next')}
                                    onClick={() => setPageIndex(p => Math.min(totalPages - 1, p + 1))}
                                    className="h-7 w-7 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                >
                                    <ChevronRight size={14} aria-hidden="true"/>
                                </Button>
                            </div>
                        </footer>
                    }
                >
                    <SystemTableHead>
                        <tr>
                            <SystemTableTh>{t('opsAssets.media.col.name')}</SystemTableTh>
                            <SystemTableTh>{t('opsAssets.media.col.typeSize')}</SystemTableTh>
                            <SystemTableTh>{t('opsAssets.media.col.status')}</SystemTableTh>
                            <SystemTableTh>{t('opsAssets.media.col.uploadedBy')}</SystemTableTh>
                            <SystemTableTh>{t('opsAssets.media.col.actions')}</SystemTableTh>
                        </tr>
                    </SystemTableHead>
                    <SystemTableBody>
                        {pagedAssets.map(asset => (
                            <SystemTableRow key={asset.id}>
                                <SystemTableTd>{asset.originalName}</SystemTableTd>
                                <SystemTableTd>{asset.contentType + ' · ' + asset.size + ' B'}</SystemTableTd>
                                <SystemTableTd>
                                    <Badge variant={asset.confirmed ? 'success' : 'warning'}>
                                        {asset.confirmed ? t('opsAssets.media.confirmed') : t('opsAssets.media.pending')}
                                    </Badge>
                                </SystemTableTd>
                                <SystemTableTd>
                                    {`${asset.uploadedBy || '—'} · ${t(`opsAssets.media.visibility.${asset.visibility ?? 'PRIVATE'}`)}`}
                                </SystemTableTd>
                                <SystemTableTd>
                                    <div className="flex flex-wrap gap-2">
                                        {asset.confirmed && can('MEDIA_DOWNLOAD') && (
                                            <Button size="sm" variant="outline" disabled={open.isPending} onClick={async () => {
                                                try {
                                                    const signed = await open.mutateAsync(asset.id);
                                                    setPreview({asset, url: signed.url});
                                                } catch { /* Visible error. */
                                                }
                                            }}>{t('opsAssets.media.viewDownload')}</Button>
                                        )}
                                        {!asset.confirmed && can('MEDIA_UPLOAD') && (
                                            <>
                                                <Button size="sm" variant="outline" disabled={confirm.isPending || upload.isPending} onClick={() => void confirmAsset(asset.id)}>
                                                    {t('opsAssets.media.confirm')}
                                                </Button>
                                                <label className="relative cursor-pointer rounded-control border border-border-input px-3 py-2 text-xs font-semibold">
                                                    {t('opsAssets.media.reupload')}
                                                    <input
                                                        aria-label={t('opsAssets.media.reuploadLabel', {name: asset.originalName})}
                                                        type="file"
                                                        accept={MEDIA_ACCEPT}
                                                        className="sr-only"
                                                        disabled={upload.isPending}
                                                        onChange={event => {
                                                            const chosen = event.target.files?.[0];
                                                            if (chosen) void runUpload(chosen, asset);
                                                            event.target.value = '';
                                                        }}
                                                    />
                                                </label>
                                            </>
                                        )}
                                        {can('MEDIA_DELETE') && (
                                            <Button size="sm" variant="outline" onClick={() => {
                                                remove.reset();
                                                setDeleting(asset.id);
                                            }}>{t('opsAssets.media.delete')}</Button>
                                        )}
                                    </div>
                                </SystemTableTd>
                            </SystemTableRow>
                        ))}
                    </SystemTableBody>
                </SystemTable>
            </section>
        </QueryState>
        {deleting && <Detail title={t('opsAssets.media.deleteTitle')} onClose={() => setDeleting(undefined)}><ErrorNotice
            error={remove.error?.message === 'Media is attached to a mission' ? new Error(t('opsAssets.media.attachedToMission')) : remove.error}/>
            <p className="text-sm">{t('opsAssets.media.deleteNote')}</p><Button variant="danger"
                                                                                            disabled={remove.isPending}
                                                                                            onClick={async () => {
                                                                                                try {
                                                                                                    await remove.mutateAsync(deleting);
                                                                                                    if (preview?.asset.id === deleting) setPreview(undefined);
                                                                                                    if (incompleteUploadId === deleting) {
                                                                                                        upload.reset();
                                                                                                        setIncompleteUploadId(undefined);
                                                                                                        setStage({key: 'opsAssets.media.stage.deletedIncomplete'});
                                                                                                    }
                                                                                                    setDeleting(undefined);
                                                                                                } catch { /* Visible error. */
                                                                                                }
                                                                                            }}>{t('opsAssets.media.confirmDelete')}</Button></Detail>}
        {preview && <Detail title={t('opsAssets.media.previewTitle', {name: preview.asset.originalName})} onClose={() => setPreview(undefined)}>
            {['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(preview.asset.contentType) ?
                /* Signed image URLs expire and cannot use Next image optimization. */
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview.url} alt={preview.asset.originalName}
                     className="max-h-96 max-w-full rounded-panel object-contain"/>
                : ['video/mp4', 'video/webm'].includes(preview.asset.contentType) ?
                    <video controls src={preview.url} className="max-h-96 w-full"/>
                    : <p className="text-sm text-secondary">{t('opsAssets.media.useDownload')}</p>}
            <a className="inline-flex rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white"
               href={preview.url} target="_blank" rel="noopener noreferrer">{t('opsAssets.media.openDownload')}</a><p
            className="text-xs text-secondary">{t('opsAssets.media.linkValidity')}</p>
        </Detail>}
    </div>;
}
