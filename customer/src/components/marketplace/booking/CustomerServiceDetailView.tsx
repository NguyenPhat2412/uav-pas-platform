'use client';

import {useState} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {CheckCircle2, ChevronLeft, ChevronRight, Clock3, Layers, MapPin, Navigation, ShieldCheck, Star} from 'lucide-react';
import {PageGuard} from '@/components/customer/CustomerLayout';
import {localizeOfficialListingTitle, resolveListingPhoto} from '@/components/marketplace/catalog/MarketplaceListingCard';
import {ServiceCategoryIcon} from '@/components/marketplace/shop/ServiceCategoryIcon';
import {ProjectSubscriptionWizardDialog} from '@/components/marketplace/booking/ProjectSubscriptionWizardDialog';
import {ServiceDetailStickyBar, ServicePlanLockBanner, ServiceTierCrownBadge} from '@/components/marketplace/booking/ServicePlanLockBanner';
import {Alert, Button} from '@/components/ui';
import {formatVndCompact, listingTypeLabel, pricingUnitLabel} from '@/forms/marketplace-forms';
import {resolveListingBadge, sanitizeMarketplaceText} from '@/forms/project-form';
import {useMyQuota} from '@/hooks/useCustomerBilling';
import {usePublicListingDetail} from '@/hooks/useMarketplace';
import {iconNameForMissionType} from '@/lib/marketplace/service-categories';
import {useAuth} from '@/providers/AuthContext';
import {cdnAsset} from '@/lib/cdn';
import {useI18n} from '@/providers/I18nContext';
import {hasPlanAccess, requiredPlanForListing} from '@/utils/plan-entitlement';

export default function CustomerServiceDetailPage({slug}: { slug: string }) {
    return <PageGuard><CustomerServiceDetailView slug={slug}/></PageGuard>;
}

function CustomerServiceDetailView({slug}: { slug: string }) {
    const {t, locale} = useI18n();
    const {user} = useAuth();
    const quotaQuery = useMyQuota();
    const searchParams = useSearchParams();
    const initialSubscribe = searchParams.get('subscribe') === '1';
    const initialUnitsParam = Number(searchParams.get('units') || '');
    const preselectedProjectParam = Number(searchParams.get('projectId') || '');

    const query = usePublicListingDetail(slug);
    const listing = query.data?.listing;
    const reviews = query.data?.reviews ?? [];

    const [slideIdx, setSlideIdx] = useState(0);
    const [imgFailed, setImgFailed] = useState(false);
    const [wizardOpen, setWizardOpen] = useState<boolean>(initialSubscribe);

    if (query.isLoading) {
        return (
            <div role="status" aria-busy="true" aria-label={t('common.loading')} className="space-y-4 p-4 sm:p-5">
                <div className="h-6 w-32 animate-pulse rounded bg-slate-100"/>
                <div className="aspect-[16/8] w-full animate-pulse rounded-panel bg-slate-100"/>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[0, 1, 2, 3].map(i => <div key={i} className="h-16 animate-pulse rounded-panel bg-slate-100"/>)}
                </div>
                <div className="h-40 animate-pulse rounded-panel bg-slate-100"/>
            </div>
        );
    }

    if (query.isError) {
        return (
            <div className="p-4 sm:p-5">
                <Alert variant="error" role="alert" className="flex flex-wrap items-center justify-between gap-3">
                    <span>{t('errorPage.detail')}</span>
                    <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>{t('common.retry')}</Button>
                </Alert>
            </div>
        );
    }

    if (!listing) {
        return (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center" role="status">
                <h1 className="m-0 text-xl font-bold text-slate-900">{t('marketplaceShop.notFoundTitle')}</h1>
                <p className="m-0 max-w-md text-sm text-slate-600">{t('marketplaceShop.notFoundDesc')}</p>
                <Link href="/customer/services" className="inline-flex min-h-10 items-center justify-center rounded-control bg-primary px-4 text-xs font-bold whitespace-nowrap text-primary-foreground">
                    {t('marketplaceShop.backToShop')}
                </Link>
            </div>
        );
    }

    const cleanTitle = localizeOfficialListingTitle(listing.title, locale);
    const cover = resolveListingPhoto(listing, true);
    const slides = cover
        ? [cover, {src: cdnAsset('/images/hero-slides/uav-hero-2.webp'), alt: cleanTitle}, {src: cdnAsset('/images/process/step-05-data-handover.webp'), alt: cleanTitle}]
        : [];
    const activeSlide = slides.length > 0 ? (slides[slideIdx % slides.length] ?? null) : null;
    const badge = resolveListingBadge(listing);
    const unitLabel = pricingUnitLabel(listing.pricingModel);
    const requiredPlan = requiredPlanForListing(listing);
    const isPlanLocked = Boolean(
        requiredPlan && !quotaQuery.isPending && !hasPlanAccess({
            currentPlanCode: quotaQuery.data?.planCode, requiredPlan, role: user?.role, allowSarAi: quotaQuery.data?.allowSarAi,
        }),
    );

    const deliverableBullets = listing.deliverablesSummary
        ? sanitizeMarketplaceText(listing.deliverablesSummary).split(/[,;•\n]+/).map(s => s.trim()).filter(Boolean)
        : [];
    const checklist = deliverableBullets.length > 0
        ? deliverableBullets
        : [
              t('marketplaceShop.deliverableRawData'),
              t('marketplaceShop.deliverableGeoMap'),
              t('marketplaceShop.deliverableFlightLog'),
              t('marketplaceShop.deliverableEscrow'),
          ];

    return (
        <div className="flex flex-1 flex-col bg-background pb-24">
            <div className="mx-auto w-full max-w-5xl space-y-4 p-3.5 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                    <Link
                        href="/customer/services"
                        className="inline-flex min-h-9 items-center text-xs font-bold whitespace-nowrap text-slate-600 hover:text-primary"
                    >
                        {t('marketplaceShop.backToShop')}
                    </Link>
                    <div className="flex items-center gap-1.5">
                        {requiredPlan && <ServiceTierCrownBadge requiredPlan={requiredPlan}/>}
                        <span className="rounded-badge bg-slate-100 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-slate-700">
                            {listingTypeLabel(listing.listingType)}
                        </span>
                    </div>
                </div>

                {/* Slideable Hero Photo Gallery or Brand-Consistent Category Icon Fallback */}
                <section
                    tabIndex={0}
                    aria-roledescription={slides.length > 1 ? 'carousel' : undefined}
                    aria-label={cleanTitle}
                    onKeyDown={e => {
                        if (slides.length <= 1) return;
                        if (e.key === 'ArrowLeft') setSlideIdx(i => (i - 1 + slides.length) % slides.length);
                        else if (e.key === 'ArrowRight') setSlideIdx(i => (i + 1) % slides.length);
                    }}
                    className="overflow-hidden rounded-panel border border-slate-200 bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                    <div className="relative aspect-[16/9] max-h-[360px] w-full overflow-hidden bg-uav-red-light">
                        {!imgFailed && activeSlide?.src ? (
                            <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={activeSlide.src}
                                    alt={activeSlide.alt}
                                    onError={() => setImgFailed(true)}
                                    className="h-full w-full object-cover"
                                />
                                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent"/>
                            </>
                        ) : (
                            <div className="flex h-full w-full items-center justify-center bg-uav-red-light text-primary">
                                <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-white/85 shadow-2xs ring-1 ring-primary/15">
                                    <ServiceCategoryIcon name={iconNameForMissionType(listing.missionType)} size={34}/>
                                </span>
                            </div>
                        )}
                        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 rounded-control bg-primary px-2.5 py-1 text-xs font-bold whitespace-nowrap text-white">
                                <ShieldCheck size={13} aria-hidden="true"/>
                                {t('publicSite.catalog.verifiedPartner')}
                            </span>
                            {slides.length > 1 && !imgFailed && (
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setSlideIdx(i => (i - 1 + slides.length) % slides.length)}
                                        aria-label={t('publicSite.catalog.prevPage')}
                                        className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-xs hover:bg-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                                    >
                                        <ChevronLeft size={18} aria-hidden="true"/>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSlideIdx(i => (i + 1) % slides.length)}
                                        aria-label={t('publicSite.catalog.nextPage')}
                                        className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-xs hover:bg-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                                    >
                                        <ChevronRight size={18} aria-hidden="true"/>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Title, Illustrative Price & Verified Rating */}
                    <div className="space-y-3 p-4 sm:p-5">
                        <h1 className="m-0 line-clamp-2 text-xl font-bold text-slate-900">
                            {cleanTitle}
                        </h1>
                        {listing.summary && (
                            <p className="m-0 text-sm leading-relaxed text-slate-600">{sanitizeMarketplaceText(listing.summary)}</p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 tabular-nums">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-2xl font-bold text-primary">
                                    {formatVndCompact(listing.basePriceVnd)}
                                </span>
                                <span className="text-xs font-medium text-slate-500">/ {unitLabel}</span>
                                <span className="rounded-badge bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                                    {t('marketplaceShop.illustrative')}
                                </span>
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-badge bg-amber-50 px-2.5 py-1 text-xs font-bold whitespace-nowrap text-amber-700">
                                <Star size={13} className="fill-amber-400 text-amber-500" aria-hidden="true"/>
                                {reviews.length > 0
                                    ? `${badge.ratingAvg.toFixed(1)} (${reviews.length})`
                                    : badge.reviewCount > 0
                                        ? t('marketplaceShop.providerRatingBadge', {rating: badge.ratingAvg.toFixed(1), count: badge.reviewCount})
                                        : t('publicSite.catalog.newListing')}
                            </span>
                        </div>
                    </div>
                </section>

                {isPlanLocked && requiredPlan && <ServicePlanLockBanner requiredPlan={requiredPlan}/>}

                <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {[
                        {icon: MapPin, label: t('marketplaceShop.specProvince'), value: listing.province},
                        {icon: Navigation, label: t('marketplaceShop.specRadius'), value: `${listing.serviceRadiusKm} km`},
                        {icon: Clock3, label: t('marketplaceShop.specTurnaround'), value: listing.deliverySlaHours != null ? `${listing.deliverySlaHours}h` : '—'},
                        {icon: Layers, label: t('marketplaceShop.specMinUnits'), value: `${listing.minBookingUnits || 1} ${unitLabel}`},
                    ].map(({icon: SpecIcon, label, value}) => (
                        <div key={label} className="flex items-center gap-2.5 rounded-panel border border-slate-200 bg-card p-3">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-uav-red-light text-primary">
                                <SpecIcon size={17} aria-hidden="true"/>
                            </span>
                            <div className="min-w-0 tabular-nums">
                                <span className="block text-xs leading-tight text-slate-500">{label}</span>
                                <strong className="mt-0.5 block line-clamp-2 text-sm leading-tight font-semibold text-slate-900">{value}</strong>
                            </div>
                        </div>
                    ))}
                </section>

                {/* "What You Get" Checklist */}
                <section className="rounded-panel border border-slate-200 bg-card p-4 sm:p-5">
                    <h2 className="m-0 text-base font-semibold text-slate-900">
                        {t('marketplaceShop.deliverablesHeading')}
                    </h2>
                    <ul className="m-0 mt-3 grid list-none grid-cols-1 gap-2.5 p-0 sm:grid-cols-2">
                        {checklist.map(line => (
                            <li key={line} className="flex items-start gap-2 text-sm text-slate-700">
                                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true"/>
                                <span>{line}</span>
                            </li>
                        ))}
                    </ul>
                </section>

                {/* Reviews */}
                <section className="rounded-panel border border-slate-200 bg-card p-4 sm:p-5">
                    <h2 className="m-0 text-base font-semibold text-slate-900 tabular-nums">
                        {t('marketplaceShop.reviewsHeading')} ({reviews.length})
                    </h2>
                    {reviews.length === 0 ? (
                        <p className="m-0 mt-2 text-xs text-slate-500">
                            {badge.reviewCount > 0 ? t('marketplaceShop.reviewsEmptyWithProviderRating', {rating: badge.ratingAvg.toFixed(1), count: badge.reviewCount}) : t('marketplaceShop.reviewsEmpty')}
                        </p>
                    ) : (
                        <div className="mt-3 divide-y divide-slate-100">
                            {reviews.map(rev => (
                                <article key={rev.id} className="py-3 first:pt-0 last:pb-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <strong className="truncate text-xs font-bold text-slate-900">{rev.customerName}</strong>
                                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold whitespace-nowrap text-amber-600 tabular-nums">
                                            <Star size={12} className="fill-amber-400 text-amber-500" aria-hidden="true"/>
                                            {rev.overallRating ?? 5}/5
                                        </span>
                                    </div>
                                    {rev.comment && <p className="m-0 mt-1 text-xs leading-relaxed text-slate-600">{rev.comment}</p>}
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </div>

            <ServiceDetailStickyBar
                priceLabel={formatVndCompact(listing.basePriceVnd)}
                unitLabel={unitLabel}
                requiredPlan={requiredPlan}
                isPlanLocked={isPlanLocked}
                onSubscribe={() => setWizardOpen(true)}
            />

            <ProjectSubscriptionWizardDialog
                open={wizardOpen && !isPlanLocked}
                listing={listing}
                initialUnits={Number.isFinite(initialUnitsParam) && initialUnitsParam > 0 ? initialUnitsParam : undefined}
                preselectedProjectId={Number.isFinite(preselectedProjectParam) && preselectedProjectParam > 0 ? preselectedProjectParam : null}
                onClose={() => setWizardOpen(false)}
            />
        </div>
    );
}
