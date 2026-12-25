'use client';

import {useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {BadgeCheck, Clock, FileEdit, Layers, PauseCircle, Search, ShieldCheck, Store, XCircle} from 'lucide-react';
import {SystemTable, SystemTableBody, SystemTableHead, SystemTableTh} from '@/components/ui';
import {
    MarketplaceCardListSkeleton,
    MarketplaceEmptyPanel,
    MarketplaceErrorPanel,
    MarketplacePagination,
    MarketplaceStatusTabs,
} from '@/components/marketplace/MarketplaceShared';
import {ProviderDocumentViewer} from '@/components/marketplace/ProviderDocumentViewer';
import {ProviderKycDrawer} from '@/components/marketplace/ProviderKycDrawer';
import {ProviderModerationRow} from '@/components/marketplace/ProviderModerationRow';
import {
    useAdminProviders,
    useModerateProvider,
    useModerateProviderDocument,
} from '@/hooks/useAdminMarketplace';
import {usePlatformSettings} from '@/hooks/useSettings';
import {useDebouncedValue} from '@/hooks/useDebouncedValue';
import {toUserFacingAdminError, validateProviderModerationInput} from '@/forms/admin-marketplace-form';
import {computeProviderDocumentChecklist} from '@/forms/provider-verification-checklist';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {AdminProviderDocument, AdminProviderProfile, ProviderVerificationStatus} from '@/types/marketplace.types';

/** Viewer order follows the KYC checklist (required types first), skipping documents with nothing attached. */
function viewableDocuments(provider: AdminProviderProfile): AdminProviderDocument[] {
    const summary = computeProviderDocumentChecklist(provider.providerType, provider.documents ?? []);
    return [...summary.items.flatMap(item => item.documents), ...summary.otherDocuments]
        .filter(doc => doc.mediaAssetId || doc.fileUrl);
}

export function AdminMarketplaceProviders() {
    const {t} = useI18n();
    const {can} = useAuth();
    const searchParams = useSearchParams();
    const canModerate = can('MARKETPLACE_MODERATE');

    const [status, setStatus] = useState<ProviderVerificationStatus | ''>('');
    const [keyword, setKeyword] = useState(() => searchParams?.get('keyword') ?? '');
    const [page, setPage] = useState(0);
    const [selectedProviderId, setSelectedProviderId] = useState<number | null>(null);
    const [noteById, setNoteById] = useState<Record<number, string>>({});
    const [feePctById, setFeePctById] = useState<Record<number, string>>({});
    // Validation or backend 409 (INVALID_*_TRANSITION, REQUIRED_DOCUMENTS_NOT_APPROVED…) shown on the row/drawer that caused it.
    const [rowError, setRowError] = useState<{id: number; text: string} | null>(null);
    const [viewer, setViewer] = useState<{providerId: number; docId: number} | null>(null);

    const debouncedKeyword = useDebouncedValue(keyword, 250);
    const query = useAdminProviders(status, debouncedKeyword, page);
    const settingsQuery = usePlatformSettings();
    const moderate = useModerateProvider();
    const moderateDoc = useModerateProviderDocument();
    const providers = query.data?.content ?? [];
    const selectedProvider: AdminProviderProfile | null =
        providers.find(p => p.id === selectedProviderId) ?? null;
    const viewerProvider = viewer ? providers.find(p => p.id === viewer.providerId) : undefined;
    const viewerDocs = viewerProvider ? viewableDocuments(viewerProvider) : [];
    const viewerIndex = viewerDocs.findIndex(d => d.id === viewer?.docId);
    const openDoc = (providerId: number, doc: AdminProviderDocument) => setViewer({providerId, docId: doc.id});

    const configuredDefaultFeePct = (() => {
        const found = (settingsQuery.data ?? []).find(s => s.configKey === 'marketplace.platform_fee_rate');
        const rate = found ? Number(found.configValue) : 0.1;
        return Number.isFinite(rate) ? (rate * 100).toFixed(1) : '10.0';
    })();

    const handleModerate = (provider: AdminProviderProfile, nextStatus: ProviderVerificationStatus) => {
        setRowError(null);
        const checked = validateProviderModerationInput({
            status: nextStatus,
            rawFeePct: feePctById[provider.id],
            rawNote: noteById[provider.id] ?? undefined,
        });
        if (!checked.ok) {
            const msg =
                checked.code === 'INVALID_FEE_RATE'
                    ? t('adminCommerce.marketplace.providers.errInvalidFee')
                    : t('adminCommerce.marketplace.providers.errNoteRequired');
            if (selectedProviderId === provider.id) {
                setRowError({id: provider.id, text: msg});
            } else {
                toast.error(msg);
            }
            return;
        }
        moderate.mutate(
            {id: provider.id, payload: checked.payload},
            {
                onSuccess: () => {
                    setNoteById(s => {
                        if (!(provider.id in s)) return s;
                        const next = {...s};
                        delete next[provider.id];
                        return next;
                    });
                    toast.success(t('adminCommerce.marketplace.providers.moderatedToast', {name: provider.displayName}));
                },
                onError: err => {
                    const msg = toUserFacingAdminError(err, t('adminCommerce.marketplace.providers.updateError'));
                    if (selectedProviderId === provider.id) {
                        setRowError({id: provider.id, text: msg});
                    } else {
                        toast.error(msg);
                    }
                },
            },
        );
    };

    const statusTabs: { value: ProviderVerificationStatus | ''; label: string; icon: React.ReactNode }[] = [
        {value: '', label: t('adminCommerce.marketplace.providerStatus.ALL'), icon: <Layers size={14} aria-hidden="true"/>},
        {value: 'DRAFT', label: t('adminCommerce.marketplace.providerStatus.DRAFT'), icon: <FileEdit size={14} aria-hidden="true"/>},
        {value: 'PENDING_REVIEW', label: t('adminCommerce.marketplace.providerStatus.PENDING_REVIEW'), icon: <Clock size={14} aria-hidden="true"/>},
        {value: 'VERIFIED', label: t('adminCommerce.marketplace.providerStatus.VERIFIED'), icon: <BadgeCheck size={14} aria-hidden="true"/>},
        {value: 'REJECTED', label: t('adminCommerce.marketplace.providerStatus.REJECTED'), icon: <XCircle size={14} aria-hidden="true"/>},
        {value: 'SUSPENDED', label: t('adminCommerce.marketplace.providerStatus.SUSPENDED'), icon: <PauseCircle size={14} aria-hidden="true"/>},
    ];

    return (
        <div className="min-w-0 space-y-4">
            <section className="space-y-4">
                <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                            <h1 className="m-0 flex items-center gap-2 text-lg font-semibold text-on-surface">
                                <ShieldCheck size={20} className="shrink-0 text-primary" aria-hidden="true"/>
                                <span className="truncate">{t('adminCommerce.marketplace.providers.pageTitle')}</span>
                            </h1>
                        </div>
                        <label className="relative w-full sm:w-64">
                            <span className="sr-only">{t('adminCommerce.marketplace.providers.searchAria')}</span>
                            <Search size={14} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"/>
                            <input
                                type="search"
                                aria-label={t('adminCommerce.marketplace.providers.searchAria')}
                                value={keyword}
                                onChange={e => {
                                    setKeyword(e.target.value);
                                    setPage(0);
                                }}
                                placeholder={t('adminCommerce.marketplace.providers.searchPlaceholder')}
                                className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] pr-3 pl-8 text-xs font-medium text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                            />
                        </label>
                    </div>
                    <MarketplaceStatusTabs
                        ariaLabel={t('adminCommerce.marketplace.providers.filterAria')}
                        value={status}
                        items={statusTabs}
                        onChange={next => {
                            setStatus(next);
                            setPage(0);
                        }}
                    />
                </div>

                <div>
                    {query.isLoading ? (
                        <MarketplaceCardListSkeleton rows={3}/>
                    ) : query.isError ? (
                        <MarketplaceErrorPanel
                            message={t('adminCommerce.marketplace.providers.loadError')}
                            error={query.error}
                            onRetry={() => void query.refetch()}
                        />
                    ) : providers.length === 0 ? (
                        <MarketplaceEmptyPanel
                            icon={<Store size={20} aria-hidden="true"/>}
                            title={t('adminCommerce.marketplace.providers.emptyTitle')}
                            detail={
                                status || keyword.trim()
                                    ? t('adminCommerce.marketplace.providers.emptyFiltered')
                                    : t('adminCommerce.marketplace.providers.emptyDefault')
                            }
                            hasFilter={Boolean(status || keyword.trim())}
                            onClearFilter={() => {
                                setStatus('');
                                setKeyword('');
                                setPage(0);
                            }}
                            onRefresh={() => void query.refetch()}
                        />
                    ) : (
                        <SystemTable
                            minWidthClass="min-w-[51.25rem]"
                            maxHeightClass="max-h-[calc(100dvh-16.5625rem)]"
                            className={`relative transition-opacity ${query.isPlaceholderData ? 'opacity-60' : ''}`}
                        >
                            <SystemTableHead>
                                <tr>
                                    <SystemTableTh>{t('adminCommerce.marketplace.providers.col.partner')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.marketplace.providers.col.type')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.marketplace.providers.col.status')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.marketplace.providers.col.dossier')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.marketplace.providers.col.commission')}</SystemTableTh>
                                    <SystemTableTh align="right">{t('adminCommerce.marketplace.providers.col.actions')}</SystemTableTh>
                                </tr>
                            </SystemTableHead>
                            <SystemTableBody>
                                {providers.map(p => (
                                    <ProviderModerationRow
                                        key={p.id}
                                        provider={p}
                                        defaultFeePct={configuredDefaultFeePct}
                                        noteValue={noteById[p.id] ?? ''}
                                        feeValue={
                                            feePctById[p.id] ??
                                            (p.commissionRateOverride != null ? String(Number(p.commissionRateOverride) * 100) : '')
                                        }
                                        canModerate={canModerate}
                                        isPending={moderate.isPending}
                                        error={rowError?.id === p.id && selectedProviderId !== p.id ? rowError.text : undefined}
                                        onNoteChange={val => setNoteById(s => ({...s, [p.id]: val}))}
                                        onFeeChange={val => setFeePctById(s => ({...s, [p.id]: val}))}
                                        onInspect={() => setSelectedProviderId(p.id)}
                                        onOpenDoc={doc => openDoc(p.id, doc)}
                                        onModerate={nextStatus => handleModerate(p, nextStatus)}
                                    />
                                ))}
                            </SystemTableBody>
                        </SystemTable>
                    )}
                    <MarketplacePagination
                        page={page}
                        size={query.data?.size ?? 20}
                        totalElements={query.data?.totalElements ?? 0}
                        onPageChange={setPage}
                    />
                </div>
            </section>

            {selectedProvider && (
                <ProviderKycDrawer
                    provider={selectedProvider}
                    defaultFeePct={configuredDefaultFeePct}
                    noteValue={noteById[selectedProvider.id] ?? ''}
                    feeValue={
                        feePctById[selectedProvider.id] ??
                        (selectedProvider.commissionRateOverride != null
                            ? String(Number(selectedProvider.commissionRateOverride) * 100)
                            : '')
                    }
                    canModerate={canModerate}
                    isPending={moderate.isPending}
                    isModeratingDoc={moderateDoc.isPending}
                    error={rowError?.id === selectedProvider.id ? rowError.text : undefined}
                    onNoteChange={val => setNoteById(s => ({...s, [selectedProvider.id]: val}))}
                    onFeeChange={val => setFeePctById(s => ({...s, [selectedProvider.id]: val}))}
                    onModerate={nextStatus => handleModerate(selectedProvider, nextStatus)}
                    onModerateDoc={(doc, nextDocStatus, reviewerNote, expiresOn) => {
                        const rawNote = reviewerNote?.trim() ?? '';
                        if (nextDocStatus === 'REJECTED' && !rawNote) {
                            setRowError({id: selectedProvider.id, text: t('adminCommerce.marketplace.providers.docRejectReasonRequired')});
                            return;
                        }
                        setRowError(null);
                        moderateDoc.mutate(
                            {
                                providerId: selectedProvider.id,
                                docId: doc.id, status: nextDocStatus,
                                reviewerNote: rawNote || undefined,
                                expiresOn,
                            },
                            {
                                onSuccess: () =>
                                    toast.success(
                                        t('adminCommerce.marketplace.providers.moderatedToast', {
                                            name: doc.title,
                                        }),
                                    ),
                                onError: err =>
                                    setRowError({
                                        id: selectedProvider.id,
                                        text: toUserFacingAdminError(err, t('adminCommerce.marketplace.providers.updateError')),
                                    }),
                            },
                        );
                    }}
                    onOpenDoc={doc => openDoc(selectedProvider.id, doc)}
                    onClose={() => setSelectedProviderId(null)}
                />
            )}
            {viewerProvider && viewerIndex >= 0 && (
                <ProviderDocumentViewer
                    providerId={viewerProvider.id}
                    documents={viewerDocs}
                    index={viewerIndex}
                    onIndexChange={i => setViewer({providerId: viewerProvider.id, docId: viewerDocs[i].id})}
                    onClose={() => setViewer(null)}
                />
            )}
        </div>
    );
}
