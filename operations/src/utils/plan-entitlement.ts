import type {ListingType, MarketplaceListing} from '@/types/marketplace.types';

export type PlanTierCode = 'BASIC' | 'PRO' | 'ENTERPRISE';
export type RequiredPlanTier = 'PRO' | 'ENTERPRISE';

const TIER_RANK: Record<PlanTierCode, number> = {
    BASIC: 0,
    PRO: 1,
    ENTERPRISE: 2,
};

const BASIC_LISTING_PATTERN = /(?:^|\b)(?:2d|ortho|trực giao|ghi hình|4k|phun thuốc|spray)(?:\b|$)/i;
const PRO_LISTING_PATTERN = /(?:3d|lidar|multispectral|đa phổ|thermal|nhiệt|điện mặt trời|cầu|tháp|\bai\b|\bsar\b|kiểm tra hạ tầng)/i;

/** Normalizes any service plan code string into a known tier (`BASIC` fallback). */
export function normalizePlanCode(code?: string | null): PlanTierCode {
    const upper = code?.trim().toUpperCase();
    if (upper === 'ENTERPRISE') return 'ENTERPRISE';
    if (upper === 'PRO') return 'PRO';
    return 'BASIC';
}

export function planTierRank(code?: string | null): number {
    return TIER_RANK[normalizePlanCode(code)];
}

export function isAdminRole(role?: string | null): boolean {
    const upper = role?.trim().toUpperCase();
    return upper === 'ROLE_ADMIN' || upper === 'ADMIN';
}

export interface PlanAccessInput {
    currentPlanCode?: string | null;
    requiredPlan?: RequiredPlanTier | null;
    role?: string | null;
    allowSarAi?: boolean | null;
    requiresSarAi?: boolean;
}

/**
 * Evaluates whether the signed-in user can unlock a feature gated by `requiredPlan`.
 * Platform administrators always bypass plan gates.
 */
export function hasPlanAccess({
    currentPlanCode,
    requiredPlan,
    role,
    allowSarAi,
    requiresSarAi = false,
}: PlanAccessInput): boolean {
    if (!requiredPlan) return true;
    if (isAdminRole(role)) return true;
    if (requiresSarAi && allowSarAi === true) return true;
    return planTierRank(currentPlanCode) >= planTierRank(requiredPlan);
}

export type ListingTierInput = Pick<MarketplaceListing, 'listingType' | 'missionType' | 'title'> & {
    slug?: string | null;
};

/**
 * Resolves the minimum subscription tier required to book a marketplace UAV service listing.
 * Returns `null` when available to all plans (including `BASIC`).
 */
export function requiredPlanForListing(listing: ListingTierInput): RequiredPlanTier | null {
    const listingType: ListingType = listing.listingType;
    if (listingType === 'WET_LEASE' || listingType === 'DRY_LEASE') {
        return 'ENTERPRISE';
    }

    const missionType = listing.missionType?.toUpperCase() ?? '';
    if (missionType === 'EMERGENCY_SAR') {
        return 'PRO';
    }

    if (missionType === 'AREA_INSPECTION' || missionType === 'DATA_COLLECTION') {
        const text = `${listing.title ?? ''} ${listing.slug ?? ''}`;
        if (PRO_LISTING_PATTERN.test(text)) return 'PRO';
        if (BASIC_LISTING_PATTERN.test(text)) return null;
        return 'PRO';
    }

    return null;
}

/** Short tier label displayed inside compact Crown badges (e.g. sidebars and cards). */
export function shortPlanTierLabel(tier: RequiredPlanTier): string {
    return tier === 'ENTERPRISE' ? 'ENTERPRISE' : 'PRO';
}
