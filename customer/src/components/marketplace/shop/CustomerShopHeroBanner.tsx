'use client';

import {useState} from 'react';
import Link from 'next/link';
import {ChevronLeft, ChevronRight, FolderKanban, ShieldCheck} from 'lucide-react';
import {cdnAsset} from '@/lib/cdn';
import {useI18n} from '@/providers/I18nContext';

const HERO_SLIDES = [
    {
        src: '/images/hero-slides/uav-hero-1.webp',
        altKey: 'marketplaceShop.platformManagedTitle',
        eyebrowKey: 'publicSite.catalog.verifiedPartner',
    },
    {
        src: '/images/hero-slides/uav-hero-2.webp',
        altKey: 'marketplaceShop.projectBannerTitle',
        eyebrowKey: 'marketplaceShop.projectBannerEyebrow',
    },
    {
        src: '/images/hero-slides/uav-hero-3.webp',
        altKey: 'marketplaceShop.recommendedTitle',
        eyebrowKey: 'publicSite.catalog.eyebrow',
    },
] as const;

export function CustomerShopHeroBanner() {
    const {t} = useI18n();
    const [index, setIndex] = useState(0);
    const slide = HERO_SLIDES[index] ?? HERO_SLIDES[0];

    const prev = () => setIndex(curr => (curr - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
    const next = () => setIndex(curr => (curr + 1) % HERO_SLIDES.length);

    return (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div
                tabIndex={0}
                role="region"
                aria-roledescription="carousel"
                aria-label={t('publicSite.catalog.title')}
                onKeyDown={e => {
                    if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        prev();
                    } else if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        next();
                    }
                }}
                className="relative overflow-hidden rounded-panel border border-border bg-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:col-span-8"
            >
                <div className="relative aspect-[16/7] min-h-[10.5rem] w-full sm:min-h-[12.25rem]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={cdnAsset(slide.src)}
                        alt={t(slide.altKey)}
                        className="h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent"/>
                    <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-3">
                        <div className="flex min-w-0 flex-col gap-1">
                            <span className="inline-flex w-fit max-w-full items-center gap-1 rounded-badge bg-primary px-2 py-0.5 text-[0.6875rem] font-semibold text-white">
                                <ShieldCheck size={12} className="shrink-0" aria-hidden="true"/>
                                <span className="line-clamp-1">{t(slide.eyebrowKey)}</span>
                            </span>
                            <h1 className="m-0 line-clamp-2 text-base leading-snug font-semibold text-white sm:text-lg">
                                {t(slide.altKey)}
                            </h1>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                            <button
                                type="button"
                                onClick={prev}
                                aria-label={t('publicSite.catalog.prevPage')}
                                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                            >
                                <ChevronLeft size={16} aria-hidden="true"/>
                            </button>
                            <button
                                type="button"
                                onClick={next}
                                aria-label={t('publicSite.catalog.nextPage')}
                                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                            >
                                <ChevronRight size={16} aria-hidden="true"/>
                            </button>
                        </div>
                    </div>
                    <div className="absolute top-3 right-3 flex items-center gap-1" aria-hidden="true">
                        {HERO_SLIDES.map((s, idx) => (
                            <span
                                key={s.src}
                                className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                                    idx === index ? 'w-5 bg-white' : 'w-1.5 bg-white/45'
                                }`}
                            />
                        ))}
                    </div>
                </div>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-panel border border-border bg-card p-4 lg:col-span-4">
                <div className="flex items-start gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-primary/10 text-primary">
                        <FolderKanban size={19} aria-hidden="true"/>
                    </span>
                    <div className="flex min-w-0 flex-col gap-1">
                        <span className="block text-xs font-semibold text-primary">
                            {t('marketplaceShop.projectBannerEyebrow')}
                        </span>
                        <h2 className="m-0 line-clamp-2 text-sm font-semibold text-foreground">
                            {t('marketplaceShop.projectBannerTitle')}
                        </h2>
                    </div>
                </div>
                <Link
                    href="/customer/projects"
                    className="inline-flex h-9 w-full items-center justify-center rounded-control bg-primary px-4 text-center text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
                >
                    <span>{t('marketplaceShop.projectBannerAction')}</span>
                </Link>
            </div>
        </div>
    );
}
