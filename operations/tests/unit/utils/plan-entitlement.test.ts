import {describe, expect, it} from 'vitest';
import {
    hasPlanAccess,
    isAdminRole,
    normalizePlanCode,
    planTierRank,
    requiredPlanForListing,
    shortPlanTierLabel,
} from '@/utils/plan-entitlement';

describe('plan-entitlement', () => {
    it('normalizes and orders BASIC < PRO < ENTERPRISE', () => {
        expect(normalizePlanCode(undefined)).toBe('BASIC');
        expect(normalizePlanCode('pro')).toBe('PRO');
        expect(normalizePlanCode('ENTERPRISE')).toBe('ENTERPRISE');
        expect(planTierRank('BASIC')).toBeLessThan(planTierRank('PRO'));
        expect(planTierRank('PRO')).toBeLessThan(planTierRank('ENTERPRISE'));
    });

    it('always allows admins regardless of subscription tier', () => {
        expect(isAdminRole('ROLE_ADMIN')).toBe(true);
        expect(isAdminRole('ADMIN')).toBe(true);
        expect(isAdminRole('ROLE_PILOT')).toBe(false);
        expect(
            hasPlanAccess({
                currentPlanCode: 'BASIC',
                requiredPlan: 'ENTERPRISE',
                role: 'ROLE_ADMIN',
            }),
        ).toBe(true);
    });

    it('enforces tier hierarchy and allowSarAi override for non-admins', () => {
        expect(hasPlanAccess({currentPlanCode: 'BASIC', requiredPlan: null, role: 'ROLE_PILOT'})).toBe(true);
        expect(hasPlanAccess({currentPlanCode: 'BASIC', requiredPlan: 'PRO', role: 'ROLE_PILOT'})).toBe(false);
        expect(hasPlanAccess({currentPlanCode: 'PRO', requiredPlan: 'PRO', role: 'ROLE_PILOT'})).toBe(true);
        expect(hasPlanAccess({currentPlanCode: 'PRO', requiredPlan: 'ENTERPRISE', role: 'ROLE_PILOT'})).toBe(false);
        expect(hasPlanAccess({currentPlanCode: 'ENTERPRISE', requiredPlan: 'ENTERPRISE', role: 'ROLE_PILOT'})).toBe(true);
        expect(
            hasPlanAccess({
                currentPlanCode: 'BASIC',
                requiredPlan: 'PRO',
                role: 'ROLE_OPERATOR',
                allowSarAi: true,
                requiresSarAi: true,
            }),
        ).toBe(true);
    });

    it('maps marketplace listings to open, PRO, and ENTERPRISE tiers', () => {
        expect(
            requiredPlanForListing({
                listingType: 'FLIGHT_SERVICE',
                missionType: 'AERIAL_RECORDING',
                title: 'Ghi hình 4K sự kiện trên không',
            }),
        ).toBeNull();
        expect(
            requiredPlanForListing({
                listingType: 'FLIGHT_SERVICE',
                missionType: 'DATA_COLLECTION',
                title: 'Bản đồ trực giao 2D nông nghiệp',
            }),
        ).toBeNull();
        expect(
            requiredPlanForListing({
                listingType: 'FLIGHT_SERVICE',
                missionType: 'EMERGENCY_SAR',
                title: 'Tìm kiếm cứu nạn khẩn cấp',
            }),
        ).toBe('PRO');
        expect(
            requiredPlanForListing({
                listingType: 'FLIGHT_SERVICE',
                missionType: 'DATA_COLLECTION',
                title: 'Dựng mô hình 3D & LiDAR công trình',
            }),
        ).toBe('PRO');
        expect(
            requiredPlanForListing({
                listingType: 'FLIGHT_SERVICE',
                missionType: 'AREA_INSPECTION',
                title: 'Ảnh nhiệt kiểm tra trang trại điện mặt trời',
            }),
        ).toBe('PRO');
        expect(
            requiredPlanForListing({
                listingType: 'FLIGHT_SERVICE',
                missionType: 'AREA_INSPECTION',
                title: 'Khảo sát khu vực tổng quát',
            }),
        ).toBe('PRO');
        expect(
            requiredPlanForListing({
                listingType: 'WET_LEASE',
                missionType: 'AREA_INSPECTION',
                title: 'Thuê UAV kèm tổ lái chuyên nghiệp',
            }),
        ).toBe('ENTERPRISE');
        expect(
            requiredPlanForListing({
                listingType: 'DRY_LEASE',
                missionType: 'DATA_COLLECTION',
                title: 'Thuê UAV công nghiệp dài ngày',
            }),
        ).toBe('ENTERPRISE');
        expect(shortPlanTierLabel('PRO')).toBe('PRO');
        expect(shortPlanTierLabel('ENTERPRISE')).toBe('ENTERPRISE');
    });
});
