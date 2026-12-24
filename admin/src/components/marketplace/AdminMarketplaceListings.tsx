'use client';

import {useState} from 'react';
import {Boxes, CheckCircle2, Clock, Layers, PauseCircle, Search, XCircle} from 'lucide-react';
import {SystemTable, SystemTableBody, SystemTableHead, SystemTableTh} from '@/components/ui';
import {
    MarketplaceCardListSkeleton,
    MarketplaceEmptyPanel,
    MarketplaceErrorPanel,
    MarketplacePagination,
    MarketplaceStatusTabs,
} from '@/components/marketplace/MarketplaceShared';
import {ListingModerationDrawer} from '@/components/marketplace/ListingModerationDrawer';
import {ListingModerationRow} from '@/components/marketplace/ListingModerationRow';
import {useAdminListings, useModerateListing} from '@/hooks/useAdminMarketplace';
import {useDebouncedValue} from '@/hooks/useDebouncedValue';
import {toUserFacingAdminError, validateListingModerationInput} from '@/forms/admin-marketplace-form';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {AdminMarketplaceListing, ListingModerationStatus} from '@/types/marketplace.types';

export function AdminMarketplaceListings() {
    const {t} = useI18n();
    const {can} = useAuth();
    const canModerate = can('MARKETPLACE_MODERATE');

    const [status, setStatus] = useState<ListingModerationStatus | ''>('');
    const [keyword, setKeyword] = useState('');
    const [page, setPage] = useState(0);
    const [selectedListingId, setSelectedListingId] = useState<number | null>(null);
    const [noteById, setNoteById] = useState<Record<number, string>>({});
    const [featuredById, setFeaturedById] = useState<Record<number, boolean>>({});
    // Validation or backend 409 (INVALID_*_TRANSITION, REQUIRED_DOCUMENTS_NOT_APPROVED…) shown on the row/drawer that caused it.
    const [rowError, setRowError] = useState<{id: number; text: string} | null>(null);

    const debouncedKeyword = useDebouncedValue(keyword, 250);
    const query = useAdminListings(status, debouncedKeyword, page);
    const moderate = useModerateListing();
    const listings = query.data?.content ?? [];
    const selectedListing: AdminMarketplaceListing | null =
        listings.find(item => item.id === selectedListingId) ?? null;

    const handleModerate = (item: AdminMarketplaceListing, nextStatus: ListingModerationStatus, fromRow = false) => {
        setRowError(null);
        // A row click never shows the saved note, so a new decision must not silently reuse the previous one's reason.
        const savedNote = fromRow && nextStatus !== item.moderationStatus ? undefined : item.moderationNote;
        const checked = validateListingModerationInput({
            status: nextStatus,
            rawNote: noteById[item.id] ?? savedNote ?? undefined,
            featured: featuredById[item.id] ?? item.featured,
        });
        if (!checked.ok) {
            // The list row has no reason field: open the drawer so the admin can type one.
            setSelectedListingId(item.id);
            setRowError({id: item.id, text: t('adminCommerce.marketplace.listings.errNoteRequired')});
            return;
        }
        moderate.mutate(
            {id: item.id, payload: checked.payload},
            {
                onSuccess: () => {
                    toast.success(t('adminCommerce.marketplace.listings.moderatedToast', {title: item.title}));
                },
                onError: err => {
                    const msg = toUserFacingAdminError(err, t('adminCommerce.marketplace.listings.updateError'));
                    if (selectedListingId === item.id) setRowError({id: item.id, text: msg});
                    else toast.error(msg);
                },
            },
        );
    };

    const statusTabs: { value: ListingModerationStatus | ''; label: string; icon: React.ReactNode }[] = [
        {value: '', label: t('adminCommerce.marketplace.listingStatus.ALL'), icon: <Layers size={14} aria-hidden="true"/>},
        {value: 'PENDING_REVIEW', label: t('adminCommerce.marketplace.listingStatus.PENDING_REVIEW'), icon: <Clock size={14} aria-hidden="true"/>},
        {value: 'PUBLISHED', label: t('adminCommerce.marketplace.listingStatus.PUBLISHED'), icon: <CheckCircle2 size={14} aria-hidden="true"/>},
        {value: 'PAUSED', label: t('adminCommerce.marketplace.listingStatus.PAUSED'), icon: <PauseCircle size={14} aria-hidden="true"/>},
        {value: 'REJECTED', label: t('adminCommerce.marketplace.listingStatus.REJECTED'), icon: <XCircle size={14} aria-hidden="true"/>},
    ];

    return (
        <div className="space-y-4">
            <section className="space-y-4">
                <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                            <h1 className="m-0 flex items-center gap-2 text-lg font-semibold text-on-surface">
                                <Boxes size={20} className="shrink-0 text-primary" aria-hidden="true"/>
                                <span className="truncate">{t('adminCommerce.marketplace.listings.pageTitle')}</span>
                            </h1>
                        </div>
                        <label className="relative w-full sm:w-64">
                            <span className="sr-only">{t('adminCommerce.marketplace.listings.searchAria')}</span>
                            <Search size={14} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"/>
                            <input
                                type="search"
                                aria-label={t('adminCommerce.marketplace.listings.searchAria')}
                                value={keyword}
                                onChange={e => {
                                    setKeyword(e.target.value);
                                    setPage(0);
                                }}
                                placeholder={t('adminCommerce.marketplace.listings.searchPlaceholder')}
                                className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] pr-3 pl-8 text-xs font-medium text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                            />
                        </label>
                    </div>
                    <MarketplaceStatusTabs
                        ariaLabel={t('adminCommerce.marketplace.listings.filterAria')}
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
                            message={t('adminCommerce.marketplace.listings.loadError')}
                            error={query.error}
                            onRetry={() => void query.refetch()}
                        />
                    ) : listings.length === 0 ? (
                        <MarketplaceEmptyPanel
                            icon={<Boxes size={20} aria-hidden="true"/>}
                            title={t('adminCommerce.marketplace.listings.emptyTitle')}
                            detail={
                                status || keyword.trim()
                                    ? t('adminCommerce.marketplace.listings.emptyFiltered')
                                    : t('adminCommerce.marketplace.listings.emptyDefault')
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
                            minWidthClass="min-w-[48.75rem]"
                            maxHeightClass="max-h-[calc(100dvh-16.5625rem)]"
                            className={`relative transition-opacity ${query.isPlaceholderData ? 'opacity-60' : ''}`}
                        >
                            <SystemTableHead>
                                <tr>
                                    <SystemTableTh>{t('adminCommerce.marketplace.listings.col.service')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.marketplace.listings.col.partner')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.marketplace.listings.col.price')}</SystemTableTh>
                                    <SystemTableTh>{t('adminCommerce.marketplace.listings.col.status')}</SystemTableTh>
                                    <SystemTableTh align="right">{t('adminCommerce.marketplace.listings.col.actions')}</SystemTableTh>
                                </tr>
                            </SystemTableHead>
                            <SystemTableBody>
                                {listings.map(item => (
                                    <ListingModerationRow
                                        key={item.id}
                                        item={item}
                                        noteValue={noteById[item.id] ?? item.moderationNote ?? ''}
                                        isFeatured={featuredById[item.id] ?? item.featured}
                                        canModerate={canModerate}
                                        isPending={moderate.isPending}
                                        error={rowError?.id === item.id && selectedListingId !== item.id ? rowError.text : undefined}
                                        onNoteChange={val => setNoteById(s => ({...s, [item.id]: val}))}
                                        onFeaturedChange={val => setFeaturedById(s => ({...s, [item.id]: val}))}
                                        onInspect={() => setSelectedListingId(item.id)}
                                        onModerate={nextStatus => handleModerate(item, nextStatus, true)}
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

            {selectedListing && (
                <ListingModerationDrawer
                    listing={selectedListing}
                    noteValue={noteById[selectedListing.id] ?? selectedListing.moderationNote ?? ''}
                    isFeatured={featuredById[selectedListing.id] ?? selectedListing.featured}
                    canModerate={canModerate}
                    isPending={moderate.isPending}
                    error={rowError?.id === selectedListing.id ? rowError.text : undefined}
                    onNoteChange={val => setNoteById(s => ({...s, [selectedListing.id]: val}))}
                    onFeaturedChange={val => setFeaturedById(s => ({...s, [selectedListing.id]: val}))}
                    onModerate={nextStatus => handleModerate(selectedListing, nextStatus)}
                    onClose={() => setSelectedListingId(null)}
                />
            )}
        </div>
    );
}
