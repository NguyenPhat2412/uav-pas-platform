import {describe, expect, test} from 'vitest';
import {
    SERVICE_CATEGORIES,
    WEB_ALL_SERVICE_CATEGORY,
    WEB_SERVICE_CATEGORIES,
    iconNameForMissionType,
} from '@/shared/lib/marketplace/service-categories';

describe('shared/lib/marketplace/service-categories', () => {
    test('defines canonical 6 mobile categories and 7 web categories with unique keys', () => {
        expect(SERVICE_CATEGORIES).toHaveLength(6);
        expect(WEB_SERVICE_CATEGORIES).toEqual([WEB_ALL_SERVICE_CATEGORY, ...SERVICE_CATEGORIES]);
        const keys = new Set(WEB_SERVICE_CATEGORIES.map(c => c.key));
        expect(keys.size).toBe(7);
    });

    test('maps every MissionType to its Lucide icon name and falls back to Package', () => {
        expect(iconNameForMissionType('AREA_INSPECTION')).toBe('Map');
        expect(iconNameForMissionType('DATA_COLLECTION')).toBe('Zap');
        expect(iconNameForMissionType('AERIAL_RECORDING')).toBe('Camera');
        expect(iconNameForMissionType('UAV_RENTAL')).toBe('Plane');
        expect(iconNameForMissionType('OTHER')).toBe('Package');
        expect(iconNameForMissionType(null)).toBe('Package');
    });
});
