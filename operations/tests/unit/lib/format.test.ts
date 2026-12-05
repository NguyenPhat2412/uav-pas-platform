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
        const t = (key: string, params?: Record<string, string | number>) => `${key}:${params?.n ?? ''}`;
        expect(translateMessage(t, 'form.min', 'fallback', {n: 5})).toBe('form.min:5');
    });

    it('buildQueryString skips undefined, null, and empty string while keeping 0 and false', () => {
        const qs = buildQueryString({
            page: 0,
            active: false,
            status: 'READY',
            empty: '',
            missing: undefined,
            nil: null,
        });
        expect(qs).toBe('page=0&active=false&status=READY');
    });

    it('formatTelemetryNumber rounds to specified decimal places and returns em-dash for invalid values', () => {
        const fmt = (n: number) => n.toFixed(2);
        expect(formatTelemetryNumber(null, fmt)).toBe('—');
        expect(formatTelemetryNumber(undefined, fmt)).toBe('—');
        expect(formatTelemetryNumber(Number.NaN, fmt)).toBe('—');
        expect(formatTelemetryNumber(Number.POSITIVE_INFINITY, fmt)).toBe('—');
        expect(formatTelemetryNumber(0, fmt, 1)).toBe('0.00');
        expect(formatTelemetryNumber(12.346, fmt, 2)).toBe('12.35');
        expect(formatTelemetryNumber(12.36, n => String(n), 1)).toBe('12.4');
    });

    it('formatShortDate returns em-dash for empty/invalid dates and delegates valid ISO dates', () => {
        const fmt = (v: string, opts?: Intl.DateTimeFormatOptions) => `${v}|${opts?.dateStyle}`;
        expect(formatShortDate('', fmt)).toBe('—');
        expect(formatShortDate(null, fmt)).toBe('—');
        expect(formatShortDate('not-a-date', fmt)).toBe('—');
        expect(formatShortDate('2026-05-01T08:00:00+07:00', fmt)).toBe('2026-05-01T08:00:00+07:00|short');
    });

    it('formatFileSize formats B, KB, MB, and GB boundaries', () => {
        const fmt = (n: number, opts?: Intl.NumberFormatOptions) =>
            new Intl.NumberFormat('en-US', opts).format(n);
        expect(formatFileSize(0, fmt)).toBe('0 B');
        expect(formatFileSize(999, fmt)).toBe('999 B');
        expect(formatFileSize(1_500, fmt)).toBe('2 KB');
        expect(formatFileSize(2_500_000, fmt)).toBe('2.5 MB');
        expect(formatFileSize(1_250_000_000, fmt)).toBe('1.25 GB');
    });
});
