'use client';
import {LanguageSelect} from "@/components/shared";
import {useI18n} from '@/providers/I18nContext';
import {LocaleFlag} from '@/components/shared/LocaleFlag';
import {localeMetaMap, supportedLocales} from '@/i18n/config';
import type {LanguageSwitcherProps} from '@/types/ui';

export type {LanguageSwitcherProps};

export function LanguageSwitcher({className}: LanguageSwitcherProps) {
    const {locale, setLocale} = useI18n();
    return <LanguageSelect value={locale} onChange={setLocale} className={className}
                           options={supportedLocales.map(value => ({
                               value,
                               shortLabel: value.toUpperCase(),
                               label: localeMetaMap[value].nativeName,
                               flag: <LocaleFlag code={value}/>,
                           }))}/>;
}
