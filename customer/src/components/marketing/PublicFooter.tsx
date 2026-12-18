'use client';

import Image from 'next/image';
import Link from 'next/link';
import {customerUrl} from "@/content/marketing/site-content";
import {LanguageSelect} from '@/components/shared/LanguageSelect';
import {LocaleFlag} from '@/components/shared/LocaleFlag';
import {useI18n} from '@/providers/I18nContext';
import {localeMetaMap, supportedLocales} from '@/i18n/config';

export function PublicFooter() {
    const {t, locale, setLocale} = useI18n();
    const year = new Date().getFullYear();

    return (
        <footer className="border-t border-border bg-background pt-14 pb-8 text-sm text-slate-600">
            <div className="mx-auto grid w-full max-w-[86.25rem] grid-cols-1 gap-8 px-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-12 lg:px-12">
                {/* Col 1: Brand & platform overview (5 cols) */}
                <div className="space-y-3.5 lg:col-span-5">
                    <Link className="inline-flex items-center gap-2.5 text-base font-extrabold tracking-wider text-foreground" href="/">
                        <Image
                            src="/uav-pas-logo.svg"
                            alt="Biểu trưng UAV PAS"
                            width={32}
                            height={32}
                            className="h-8 w-8 object-contain"
                        />
                        <div className="flex flex-col leading-tight">
                            <span>UAV PAS</span>
                            <span className="text-[0.6875rem] font-semibold tracking-normal text-primary">
                                {t('publicFooter.university')}
                            </span>
                        </div>
                    </Link>
                </div>

                {/* Col 2: Products & Services (2 cols) */}
                <div className="flex flex-col gap-2 text-xs lg:col-span-2">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                        {t('publicFooter.exploreHeading')}
                    </h2>
                    <Link className="hover:text-primary transition-colors" href="/services">
                        {t('publicFooter.services')}
                    </Link>
                    <Link className="hover:text-primary transition-colors" href="/solutions">
                        {t('publicFooter.solutions')}
                    </Link>
                    <Link className="hover:text-primary transition-colors" href="/pricing">
                        {t('publicFooter.pricing')}
                    </Link>
                    <Link className="hover:text-primary transition-colors" href="/how-it-works">
                        {t('publicFooter.howItWorks')}
                    </Link>
                </div>

                {/* Col 3: 3-Portal Ecosystem & Academy (3 cols) */}
                <div className="flex flex-col gap-2 text-xs lg:col-span-3">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                        {t('publicFooter.portalsHeading')}
                    </h2>
                    <Link className="hover:text-primary transition-colors" href={`${customerUrl}/dashboard`}>
                        {t('publicFooter.customerPortal')}
                    </Link>
                    <Link className="hover:text-primary transition-colors" href={`${customerUrl}/training`}>
                        {t('publicFooter.trainingAcademy')}
                    </Link>
                </div>

                {/* Col 4: Support & Legal (2 cols) */}
                <div className="flex flex-col gap-2 text-xs lg:col-span-2">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                        {t('publicFooter.supportHeading')}
                    </h2>
                    <Link className="hover:text-primary transition-colors" href="/about">
                        {t('publicFooter.about')}
                    </Link>
                    <Link className="hover:text-primary transition-colors" href="/faq">
                        {t('publicFooter.faq')}
                    </Link>
                    <Link className="hover:text-primary transition-colors" href="/contact">
                        {t('publicFooter.contact')}
                    </Link>
                    <Link className="hover:text-primary transition-colors" href="/privacy">
                        {t('publicFooter.privacy')}
                    </Link>
                    <Link className="hover:text-primary transition-colors" href="/terms">
                        {t('publicFooter.terms')}
                    </Link>
                    <Link className="hover:text-primary transition-colors" href="/credits">
                        {t('publicFooter.credits')}
                    </Link>
                </div>
            </div>

            <div className="mx-auto mt-10 flex w-full max-w-[86.25rem] flex-wrap items-center justify-between gap-4 border-t border-border px-5 pt-6 pb-16 text-xs text-slate-500 sm:px-8 sm:pr-20 sm:pb-6 lg:px-12 lg:pr-24">
                <span>{t('publicFooter.copyright', {year})}</span>
                <div className="flex items-center gap-4">
                    <LanguageSelect
                        value={locale}
                        onChange={setLocale}
                        placement="up"
                        ariaLabel="Language selector"
                        options={supportedLocales.map(code => ({
                            value: code,
                            shortLabel: code.toUpperCase(),
                            label: localeMetaMap[code].nativeName,
                            flag: <LocaleFlag code={code}/>,
                        }))}
                    />
                    <span>NguyenPhat2412</span>
                </div>
            </div>
        </footer>
    );
}
