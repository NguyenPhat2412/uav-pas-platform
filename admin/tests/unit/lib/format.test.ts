import {describe, expect, it} from 'vitest';
import {
    buildQueryString,
    formatFileSize,
    formatShortDate,
    formatTelemetryNumber,
    translateMessage,
} from '@/lib/format';

describe('lib/format', () => {
    it('translateMessage delegates to translator when provided and falls back otherwise', () => {
        expect(translateMessage(undefined, 'form.required', 'Bắt buộc')).toBe('Bắt buộc');
        const t = (key: string, params?: Record<string, string | number>) => `${key}:${params?.min ?? ''}`;
        expect(translateMessage(t, 'form.min', 'fallback', {min: 8})).toBe('form.min:8');
    });

    it('buildQueryString omits null/undefined/empty string while preserving 0 and false', () => {
        expect(
            buildQueryString({
                q: 'drone',
                page: 0,
                active: false,
                empty: '',
                missing: undefined,
                nil: null,
            }),
        ).toBe('q=drone&page=0&active=false');
        expect(buildQueryString({a: '', b: null, c: undefined})).toBe('');
    });

    it('formatTelemetryNumber returns em-dash for non-finite/null values and rounds to requested digits', () => {
        const fmt = (n: number) => String(n);
        expect(formatTelemetryNumber(null, fmt)).toBe('—');
        expect(formatTelemetryNumber(undefined, fmt)).toBe('—');
        expect(formatTelemetryNumber(Number.NaN, fmt)).toBe('—');
        expect(formatTelemetryNumber(Number.POSITIVE_INFINITY, fmt)).toBe('—');
        expect(formatTelemetryNumber(0, fmt)).toBe('0');
        expect(formatTelemetryNumber(12.36, fmt, 1)).toBe('12.4');
        expect(formatTelemetryNumber(12.345, fmt, 2)).toBe('12.35');
        expect(formatTelemetryNumber(99.6, fmt, 0)).toBe('100');
    });

    it('formatShortDate guards against empty or unparseable timestamps', () => {
        const fmt = (v: string, opts?: Intl.DateTimeFormatOptions) => `${v}|${opts?.dateStyle}`;
        expect(formatShortDate(null, fmt)).toBe('—');
        expect(formatShortDate('', fmt)).toBe('—');
        expect(formatShortDate('not-a-date', fmt)).toBe('—');
        expect(formatShortDate('2026-12-05T07:30:00+07:00', fmt)).toBe('2026-12-05T07:30:00+07:00|short');
    });

    it('formatFileSize formats bytes across B, KB, MB, and GB boundaries', () => {
        const fmt = (n: number, opts?: Intl.NumberFormatOptions) =>
            new Intl.NumberFormat('en-US', opts).format(n);
        expect(formatFileSize(0, fmt)).toBe('0 B');
        expect(formatFileSize(999, fmt)).toBe('999 B');
        expect(formatFileSize(1_500, fmt)).toBe('2 KB');
        expect(formatFileSize(2_560_000, fmt)).toBe('2.6 MB');
        expect(formatFileSize(1_250_000_000, fmt)).toBe('1.25 GB');
    });
});
