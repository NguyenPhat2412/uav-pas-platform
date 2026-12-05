import {describe, expect, it} from 'vitest';
import type {Mission} from '@/types/mission.types';
import {
    classifySellerOrderTab,
    extractActionableError,
    formatProviderConflictError,
    formatVndCompact,
    inferMissionTypeFromServiceCode,
    initialEquipmentForm,
    initialListingForm,
    initialOnboardingForm,
    initialPilotForm,
    initialUavForm,
    listingFormFromTemplate,
    normalizeUavStatusCardKey,
    sanitizeEntityName,
    sanitizeMarketplaceText,
} from '@/forms/marketplace-forms';

describe('forms/marketplace-forms', () => {
    it('classifies seller orders across all 4 tabs and normalizes UAV status keys', () => {
        const make = (partial: Partial<Mission>) => ({id: 1, status: 'CONFIRMED', ...partial}) as Mission;
        expect(classifySellerOrderTab(make({providerResponseStatus: 'PENDING_PROVIDER'}))).toBe('PENDING_ACCEPT');
        expect(classifySellerOrderTab(make({status: 'PENDING_CONFIRMATION'}))).toBe('PENDING_ACCEPT');
        expect(classifySellerOrderTab(make({status: 'DRAFT'}))).toBe('PENDING_ACCEPT');
        expect(classifySellerOrderTab(make({status: 'IN_PROGRESS'}))).toBe('IN_FLIGHT');
        expect(classifySellerOrderTab(make({status: 'COMPLETED'}))).toBe('DELIVERED');
        expect(classifySellerOrderTab(make({providerResponseStatus: 'DECLINED'}))).toBe('DELIVERED');
        expect(classifySellerOrderTab(make({status: 'READY'}))).toBe('WAITING_FLIGHT');

        expect(normalizeUavStatusCardKey('IN_FLIGHT')).toBe('FLYING');
        expect(normalizeUavStatusCardKey('ASSIGNED')).toBe('FLYING');
        expect(normalizeUavStatusCardKey('MAINTENANCE')).toBe('MAINTENANCE');
        expect(normalizeUavStatusCardKey('REPAIR')).toBe('MAINTENANCE');
        expect(normalizeUavStatusCardKey('AVAILABLE')).toBe('READY');
        expect(normalizeUavStatusCardKey(null)).toBe('READY');
    });

    it('extracts actionable errors prioritizing fields -> details -> message -> fallback and maps 409 provider conflicts', () => {
        expect(extractActionableError({fields: {title: 'Thiếu tiêu đề', price: 'Giá âm'}}, 'fb')).toBe('Thiếu tiêu đề · Giá âm');
        expect(extractActionableError({details: {reason: 'Không đủ số dư'}}, 'fb')).toBe('Không đủ số dư');
        expect(extractActionableError({message: 'Lỗi máy chủ'}, 'fb')).toBe('Lỗi máy chủ');
        expect(extractActionableError(null, 'fb')).toBe('fb');

        const t = (key: string) => (key === 'opsMarketplace.orders.conflicts.UAV_TIME_CONFLICT' ? 'UAV trùng lịch' : key);
        expect(formatProviderConflictError({code: 'UAV_TIME_CONFLICT'}, t)).toBe('UAV trùng lịch');
        expect(formatProviderConflictError({code: 'OTHER', message: 'Chi tiết'}, t)).toBe('Chi tiết');
    });

    it('formats VND rounded to nearest integer dong and sanitizes illustrative / RTK labels', () => {
        expect(formatVndCompact(null)).toBe('0 ₫');
        expect(formatVndCompact(Number.NaN)).toBe('0 ₫');
        expect(formatVndCompact(1_500_000.6)).toContain('1.500.001');
        expect(formatVndCompact(1_500_000.6)).toContain('₫');

        expect(sanitizeEntityName('Đội bay RTK (giá minh họa)')).toBe('Đội bay GNSS');
        expect(sanitizeMarketplaceText('Dịch vụ bay (mô phỏng) - Minh họa')).toBe('Dịch vụ bay');
        expect(sanitizeMarketplaceText(null)).toBe('');
    });

    it('infers mission types and builds onboarding, listing, template, UAV, pilot, and equipment defaults', () => {
        expect(inferMissionTypeFromServiceCode('AERIAL_VIDEO')).toBe('AERIAL_RECORDING');
        expect(inferMissionTypeFromServiceCode('LIDAR_MAP')).toBe('DATA_COLLECTION');
        expect(inferMissionTypeFromServiceCode('UAV_LEASE')).toBe('UAV_RENTAL');
        expect(inferMissionTypeFromServiceCode('OTHER')).toBe('AREA_INSPECTION');

        const onboarding = initialOnboardingForm({displayName: 'Đội RTK (minh hoạ)', province: 'Đà Nẵng'} as never, 120);
        expect(onboarding.displayName).toBe('Đội GNSS');
        expect(onboarding.province).toBe('Đà Nẵng');
        expect(onboarding.serviceRadiusKm).toBe(120);

        const fromTpl = listingFormFromTemplate({
            id: 7,
            code: 'LIDAR_SCAN',
            name: 'Quét LiDAR',
            description: 'Bản đồ 3D',
            sensors: ['L2', 'RGB'],
            onSiteHours: 12,
            deliveryHours: 36,
        } as never, 'TP.HCM', 80);
        expect(fromTpl).toMatchObject({
            categoryServiceId: 7,
            missionType: 'DATA_COLLECTION',
            equipmentSpecs: 'L2, RGB',
            onSiteSlaHours: 12,
            deliverySlaHours: 36,
            province: 'TP.HCM',
        });

        expect(initialListingForm('Huế', 50)).toMatchObject({province: 'Huế', serviceRadiusKm: 50, basePriceVnd: 1_500_000});
        expect(initialUavForm()).toMatchObject({manufacturer: 'DJI Enterprise', status: 'AVAILABLE'});
        expect(initialPilotForm()).toMatchObject({status: 'AVAILABLE', assignedUavId: null});
        expect(initialEquipmentForm()).toMatchObject({type: 'SENSOR', quantity: 1});
    });
});
