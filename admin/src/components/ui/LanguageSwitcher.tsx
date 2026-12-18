'use client';
import {LanguageSelect} from "@/components/shared";
import {useI18n} from '@/providers/I18nContext';
import {LocaleFlag} from '@/components/shared/LocaleFlag';
import {localeMetaMap, supportedLocales} from '@/i18n/config';
import type {LanguageSwitcherProps} from '@/types/ui';

export type {LanguageSwitcherProps};

export function LanguageSwitcher({className, tone = 'light', placement = 'down', align = 'right', iconOnly = false}: LanguageSwitcherProps) {
    const {locale, setLocale} = useI18n();
    return <LanguageSelect value={locale} onChange={setLocale} className={className}
                           tone={tone} placement={placement} align={align} iconOnly={iconOnly}
                           options={supportedLocales.map(value => ({
                               value,
                               shortLabel: value.toUpperCase(),
                               label: localeMetaMap[value].nativeName,
                               flag: <LocaleFlag code={value}/>,
                           }))}/>;
}
