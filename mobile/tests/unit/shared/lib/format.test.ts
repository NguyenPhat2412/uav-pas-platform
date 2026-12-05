import {describe, expect, test} from 'vitest';
import {
    buildQueryString,
    formatFileSize,
    formatShortDate,
    formatTelemetryNumber,
    translateMessage,
} from '@/shared/lib/format';

describe('shared/lib/format', () => {
    test('translateMessage uses translator when provided and falls back otherwise', () => {
        expect(translateMessage(undefined, 'k.a', 'Fallback VI')).toBe('Fallback VI');
        expect(translateMessage((k, p) => `${k}:${p?.n}`, 'k.a', 'Fallback VI', {n: 5})).toBe('k.a:5');
    });

    test('buildQueryString omits null/undefined/empty string while keeping zero and false', () => {
        expect(
            buildQueryString({
                page: 0,
                active: false,
                q: 'hello world',
                empty: '',
                nil: null,
                undef: undefined,
            }),
        ).toBe('page=0&active=false&q=hello+world');
    });

    test('formatTelemetryNumber rounds to specified digits and returns em-dash for non-finite/null', () => {
        const fmt = (n: number) => String(n);
        expect(formatTelemetryNumber(null, fmt)).toBe('—');
        expect(formatTelemetryNumber(undefined, fmt)).toBe('—');
        expect(formatTelemetryNumber(Number.NaN, fmt)).toBe('—');
        expect(formatTelemetryNumber(12.345, fmt, 1)).toBe('12.3');
        expect(formatTelemetryNumber(12.345, fmt, 2)).toBe('12.35');
        expect(formatTelemetryNumber(0, fmt, 1)).toBe('0');
    });

    test('formatShortDate guards empty/invalid dates and forwards valid ISO strings', () => {
        const fmtDate = (v: string, opts?: Intl.DateTimeFormatOptions) => `${v}|${opts?.dateStyle}`;
        expect(formatShortDate(null, fmtDate)).toBe('—');
        expect(formatShortDate('', fmtDate)).toBe('—');
        expect(formatShortDate('not-a-date', fmtDate)).toBe('—');
        expect(formatShortDate('2026-12-05T10:00:00Z', fmtDate)).toBe('2026-12-05T10:00:00Z|short');
    });

    test('formatFileSize scales B, KB, MB, GB thresholds cleanly', () => {
        const fmt = (n: number, opts?: Intl.NumberFormatOptions) =>
            opts?.maximumFractionDigits != null ? n.toFixed(opts.maximumFractionDigits).replace(/\.?0+$/, '') : String(n);
        expect(formatFileSize(0, fmt)).toBe('0 B');
        expect(formatFileSize(999, fmt)).toBe('999 B');
        expect(formatFileSize(1_500, fmt)).toBe('2 KB');
        expect(formatFileSize(2_500_000, fmt)).toBe('2.5 MB');
        expect(formatFileSize(1_250_000_000, fmt)).toBe('1.25 GB');
    });
});
