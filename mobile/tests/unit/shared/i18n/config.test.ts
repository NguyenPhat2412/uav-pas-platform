import {describe, expect, test} from 'vitest';
import {defaultLocale, localeMetaMap, normalizeLocale, supportedLocales} from '@/shared/i18n/config';

describe('shared/i18n/config', () => {
    test('exposes supported locales and metadata for vi, en, ja', () => {
        expect(defaultLocale).toBe('vi');
        expect(supportedLocales).toEqual(['vi', 'en', 'ja']);
        expect(localeMetaMap.vi.displayCode).toBe('VN');
        expect(localeMetaMap.en.displayCode).toBe('EN');
        expect(localeMetaMap.ja.displayCode).toBe('JP');
    });

    test('normalizes locale aliases, BCP-47 tags, whitespace, and unknown inputs to canonical SupportedLocale', () => {
        expect(normalizeLocale(null)).toBe('vi');
        expect(normalizeLocale('')).toBe('vi');
        expect(normalizeLocale('  EN-US ')).toBe('en');
        expect(normalizeLocale('en')).toBe('en');
        expect(normalizeLocale('jp')).toBe('ja');
        expect(normalizeLocale('ja-JP')).toBe('ja');
        expect(normalizeLocale('vn')).toBe('vi');
        expect(normalizeLocale('nv')).toBe('vi');
        expect(normalizeLocale('vi-VN')).toBe('vi');
        expect(normalizeLocale('fr-FR')).toBe('vi');
    });
});
