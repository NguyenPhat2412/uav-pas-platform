'use client';

import {useQuery} from '@tanstack/react-query';
import {fetchPublicSiteInfo} from '@/api/platform-settings.api';

const PUBLIC_SITE_INFO_KEY = ['public-site-info'] as const;

export function refreshSiteInfo() {
    // Kept for backwards compatibility; React Query manages freshness via PUBLIC_SITE_INFO_KEY.
}

function parseNumberSetting(raw: string | undefined, fallback: number, min?: number, max?: number): number {
    if (raw == null || raw.trim() === '') return fallback;
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    if (min != null && n < min) return fallback;
    if (max != null && n > max) return fallback;
    return n;
}

function parseBoolSetting(raw: string | undefined, fallback: boolean): boolean {
    if (raw == null || raw.trim() === '') return fallback;
    const v = raw.trim().toLowerCase();
    if (v === 'true') return true;
    if (v === 'false') return false;
    return fallback;
}

/**
 * Public contact details and dynamic marketplace/billing parameters from admin settings,
 * falling back to build-time env/default values so SSR markup stays stable until the API answers.
 * Shares the canonical React Query cache key (`public-site-info`) with `usePublicSiteInfo` and `useMapConfig`.
 */
export function useSiteInfo() {
    const query = useQuery({
        queryKey: PUBLIC_SITE_INFO_KEY,
        queryFn: ({signal}) => fetchPublicSiteInfo(signal),
        staleTime: 60_000,
        retry: 1,
    });
    const info = query.data;
    const settings = info?.settings ?? {};
    const envHotline = process.env.NEXT_PUBLIC_DISPATCH_HOTLINE?.trim() || undefined;
    const envZalo = process.env.NEXT_PUBLIC_ZALO_PHONE?.trim() || undefined;
    return {
        dispatchHotline: info?.dispatchHotline?.trim() || envHotline,
        zaloPhone: info?.zaloPhone?.trim() || envZalo,
        email: info?.email?.trim() || undefined,
        address: info?.address?.trim() || undefined,
        platformFeeRate: parseNumberSetting(settings['marketplace.platform_fee_rate'], 0.1, 0, 0.5),
        proFeeRate: parseNumberSetting(settings['marketplace.pro_fee_rate'], 0.06, 0, 0.5),
        enterpriseFeeRate: parseNumberSetting(settings['marketplace.enterprise_fee_rate'], 0.03, 0, 0.5),
        minPayoutVnd: parseNumberSetting(settings['marketplace.min_payout_vnd'], 100_000, 10_000),
        maxPayoutVnd: parseNumberSetting(settings['marketplace.max_payout_vnd'], 500_000_000, 50_000),
        defaultServiceRadiusKm: parseNumberSetting(settings['marketplace.default_service_radius_km'], 100, 5, 2000),
        rfqEnabled: parseBoolSetting(settings['marketplace.rfq_enabled'], true),
        requireEscrowBeforeStart: parseBoolSetting(settings['marketplace.require_escrow_before_start'], false),
        invoiceDueDays: parseNumberSetting(settings['billing.invoice_due_days'], 7, 1, 90),
        loaded: !query.isPending,
    };
}
