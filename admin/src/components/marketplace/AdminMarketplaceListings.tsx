'use client';

import {useState} from 'react';
import {Boxes, CheckCircle2, Clock, Layers, PauseCircle, Search, XCircle} from 'lucide-react';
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

    const handleModerate = (item: AdminMarketplaceListing, nextStatus: ListingModerationStatus) => {
        setRowError(null);
        const checked = validateListingModerationInput({
            status: nextStatus,
            rawNote: noteById[item.id] ?? item.moderationNote ?? undefined,
            featured: featuredById[item.id] ?? item.featured,
        });
        if (!checked.ok) {
            setRowError({id: item.id, text: t('adminCommerce.marketplace.listings.errNoteRequired')});
            return;
        }
        moderate.mutate(
            {id: item.id, payload: checked.payload},
            {
                onSuccess: () => {
                    toast.success(t('adminCommerce.marketplace.listings.moderatedToast', {title: item.title}));
                },
                onError: err =>
                    setRowError({
                        id: item.id,
                        text: toUserFacingAdminError(err, t('adminCommerce.marketplace.listings.updateError')),
                    }),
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
                        <div className={`relative max-h-[calc(100dvh-265px)] overflow-auto transition-opacity ${query.isPlaceholderData ? 'opacity-60' : ''}`}>
                            <table className="w-full min-w-[780px] border-collapse bg-transparent text-left text-[13px]">
                                <thead className="sticky top-0 z-10 border-y border-border bg-background text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="py-2.5 pr-3 pl-1">Dịch vụ</th>
                                        <th className="px-3 py-2.5">Đối tác</th>
                                        <th className="px-3 py-2.5">Đơn giá</th>
                                        <th className="px-3 py-2.5">Trạng thái</th>
                                        <th className="py-2.5 pr-1 pl-3 text-right">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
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
                                            onModerate={nextStatus => handleModerate(item, nextStatus)}
                                        />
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
