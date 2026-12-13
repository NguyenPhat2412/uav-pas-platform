import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {
    airspaceZoneDraftFromZone,
    canSubmitAirspaceZoneDraft,
    emptyAirspaceZoneDraft,
    formatPolygonVerticesText,
    parsePolygonVerticesText,
    toAirspaceCheckInput,
    toAirspaceZoneTogglePayload,
    toAirspaceZoneUpsertPayload,
    toDatetimeLocalValue,
} from '@/shared/forms/airspace-zone-form';
import type {AirspaceZone} from '@/shared/types/airspace.types';

vi.mock('@/lib/storage/preferences', () => ({
    readDevApiBaseUrl: vi.fn(async () => null),
    saveDevApiBaseUrl: vi.fn(async () => undefined),
}));

const sharedGlobal = globalThis as {
    __DEV__?: boolean;
    __uavDevApiBaseUrl?: string | null;
    __uavDevApiHydrated?: boolean;
};

describe('env.ts branch coverage', () => {
    const origEnv = {...process.env};
    const origDev = sharedGlobal.__DEV__;

    beforeEach(() => {
        vi.clearAllMocks();
        vi.resetModules();
        delete sharedGlobal.__uavDevApiBaseUrl;
        delete sharedGlobal.__uavDevApiHydrated;
        process.env = {...origEnv};
    });

    afterEach(() => {
        process.env = origEnv;
        if (origDev === undefined) delete sharedGlobal.__DEV__;
        else sharedGlobal.__DEV__ = origDev;
        delete sharedGlobal.__uavDevApiBaseUrl;
        delete sharedGlobal.__uavDevApiHydrated;
    });

    test('throws on invalid EXPO_PUBLIC_API_URL', async () => {
        process.env.EXPO_PUBLIC_API_URL = 'not-a-valid-url';
        await expect(import('@/config/env')).rejects.toThrow(/Invalid mobile environment/);
    });

    test('hydrates saved dev URL, overrides getApiBaseUrl, and updates via setDevApiBaseUrl in __DEV__', async () => {
        sharedGlobal.__DEV__ = true;
        const prefs = await import('@/lib/storage/preferences');
        vi.mocked(prefs.readDevApiBaseUrl).mockResolvedValueOnce('http://10.0.2.2:8080///');

        const envMod = await import('@/config/env');
        await vi.waitFor(() => {
            expect(envMod.getApiBaseUrl()).toBe('http://10.0.2.2:8080');
        });

        envMod.setDevApiBaseUrl('  https://dev.example.com///  ');
        expect(envMod.getApiBaseUrl()).toBe('https://dev.example.com');
        expect(prefs.saveDevApiBaseUrl).toHaveBeenCalledWith('https://dev.example.com');

        envMod.setDevApiBaseUrl('   ');
        expect(envMod.getApiBaseUrl()).toBe(envMod.API_BASE_URL);
        expect(prefs.saveDevApiBaseUrl).toHaveBeenCalledWith(null);

        envMod.setDevApiBaseUrl(null);
        expect(prefs.saveDevApiBaseUrl).toHaveBeenLastCalledWith(null);
    });

    test('skips hydration overwrite when saved dev url is invalid or already set', async () => {
        sharedGlobal.__DEV__ = true;
        const prefs = await import('@/lib/storage/preferences');
        vi.mocked(prefs.readDevApiBaseUrl).mockResolvedValueOnce('ftp://bad-scheme');
        const envMod = await import('@/config/env');
        await Promise.resolve();
        expect(envMod.getApiBaseUrl()).toBe(envMod.API_BASE_URL);
    });

    test('setDevApiBaseUrl is a no-op when __DEV__ is false', async () => {
        sharedGlobal.__DEV__ = false;
        const prefs = await import('@/lib/storage/preferences');
        const envMod = await import('@/config/env');
        envMod.setDevApiBaseUrl('https://ignored.example.com');
        expect(envMod.getApiBaseUrl()).toBe(envMod.API_BASE_URL);
        expect(prefs.saveDevApiBaseUrl).not.toHaveBeenCalled();
    });
});

describe('airspace-zone-form branch coverage', () => {
    const baseZone = (over: Partial<AirspaceZone> = {}): AirspaceZone => ({
        id: 1,
        code: 'Z-01',
        name: 'Zone 1',
        zoneType: 'RESTRICTED',
        geometryType: 'CIRCLE',
        centerLat: 21.02,
        centerLng: 105.85,
        radiusMeters: 500,
        vertices: null,
        maxAltitudeAglM: 120,
        authority: 'CAAV',
        active: true,
        description: 'Desc',
        effectiveFrom: '2026-12-01T08:00:00',
        effectiveUntil: '2026-12-31T18:00:00',
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        ...over,
    });

    test('handles short datetime, polygon parsing edge cases, and invalid coords', () => {
        expect(toDatetimeLocalValue('2026-12-01')).toBe('2026-12-01');
        expect(formatPolygonVerticesText(null)).toBe('');
        expect(parsePolygonVerticesText('   ')).toBeNull();
        // JSON array too few / non-array / bad pair / out of range
        expect(parsePolygonVerticesText('[[21,105]]')).toBeNull();
        expect(parsePolygonVerticesText('{"not":"array"}')).toBeNull();
        expect(parsePolygonVerticesText('[[21],[21,105],[22,106]]')).toBeNull();
        expect(parsePolygonVerticesText('[[95,105],[21,105],[22,106]]')).toBeNull();
        expect(parsePolygonVerticesText('[bad json')).toBeNull();
        // Text lines with out-of-range coordinates or invalid numbers
        expect(parsePolygonVerticesText('95, 105\n21, 105\n22, 106')).toBeNull();
        expect(parsePolygonVerticesText('abc, 105\n21, 105\n22, 106')).toBeNull();
        expect(parsePolygonVerticesText('21, 190\n21, 105\n22, 106')).toBeNull();
    });

    test('airspaceZoneDraftFromZone handles null optional fields and canSubmit rejects long description', () => {
        const draft = airspaceZoneDraftFromZone(
            baseZone({
                radiusMeters: null,
                maxAltitudeAglM: null,
                description: null,
                effectiveFrom: null,
                effectiveUntil: null,
            }),
        );
        expect(draft.radiusMeters).toBe('1000');
        expect(draft.maxAltitudeAglM).toBe('');
        expect(draft.description).toBe('');

        const tooLong = {...emptyAirspaceZoneDraft(), code: 'Z1', name: 'N', authority: 'A', description: 'x'.repeat(1001)};
        expect(canSubmitAirspaceZoneDraft(tooLong)).toBe(false);
    });

    test('toAirspaceZoneUpsertPayload handles empty altitude and polygon without valid vertices', () => {
        const emptyPoly = {
            ...emptyAirspaceZoneDraft(),
            code: 'p1',
            name: 'Poly',
            authority: 'CAAV',
            geometryType: 'POLYGON' as const,
            maxAltitudeAglM: '',
            verticesText: 'invalid',
            centerLat: '21.05',
            centerLng: '105.82',
        };
        const withFallbackCenter = toAirspaceZoneUpsertPayload(emptyPoly);
        expect(withFallbackCenter.maxAltitudeAglM).toBeNull();
        expect(withFallbackCenter.centerLat).toBe(21.05);
        expect(withFallbackCenter.centerLng).toBe(105.82);
        expect(withFallbackCenter.vertices).toEqual([]);

        const withoutCenter = toAirspaceZoneUpsertPayload({...emptyPoly, centerLat: '  ', centerLng: ''});
        expect(withoutCenter.centerLat).toBeUndefined();
        expect(withoutCenter.centerLng).toBeUndefined();
    });

    test('toAirspaceZoneTogglePayload handles circle null radius and polygon with & without vertices', () => {
        const circleNoRadius = toAirspaceZoneTogglePayload(baseZone({geometryType: 'CIRCLE', radiusMeters: null}), false);
        expect(circleNoRadius.radiusMeters).toBeNull();
        expect(circleNoRadius.vertices).toBeNull();

        const polyWithVertices = toAirspaceZoneTogglePayload(
            baseZone({
                geometryType: 'POLYGON',
                radiusMeters: null,
                vertices: [
                    [21.0, 105.8],
                    [21.1, 105.8],
                    [21.1, 105.9],
                ],
                maxAltitudeAglM: null,
                description: null,
                effectiveFrom: null,
                effectiveUntil: null,
            }),
            true,
        );
        expect(polyWithVertices.radiusMeters).toBeNull();
        expect(polyWithVertices.vertices).toEqual([
            [21.0, 105.8],
            [21.1, 105.8],
            [21.1, 105.9],
        ]);

        const polyNullVertices = toAirspaceZoneTogglePayload(
            baseZone({geometryType: 'POLYGON', vertices: null}),
            false,
        );
        expect(polyNullVertices.vertices).toEqual([]);
    });

    test('toAirspaceCheckInput covers non-finite altitude, polygon/circle without takeoff, and circle zero radius', () => {
        const polyNoTakeoff = toAirspaceCheckInput(
            {
                areaType: 'POLYGON',
                vertices: [
                    [21.0, 105.8],
                    [21.1, 105.8],
                    [21.1, 105.9],
                ],
                altitudeAglMeters: Number.NaN,
            } as never,
            null,
            null,
            '2026-12-10T09:00',
            '2026-12-10T08:00',
        );
        expect(polyNoTakeoff).toEqual({
            areaType: 'POLYGON',
            vertices: [
                [21.0, 105.8],
                [21.1, 105.8],
                [21.1, 105.9],
            ],
            altitudeAglMeters: 80,
        });

        const circleNoTakeoff = toAirspaceCheckInput(
            {
                areaType: 'CIRCLE',
                vertices: [[21.0, 105.8]],
                radiusMeters: 300,
                altitudeAglMeters: 90,
            } as never,
            null,
            null,
            null,
            '2026-12-10T10:00',
        );
        expect(circleNoTakeoff).toEqual({
            areaType: 'CIRCLE',
            vertices: [[21.0, 105.8]],
            radiusMeters: 300,
            altitudeAglMeters: 90,
            plannedEndTime: '2026-12-10T10:00:00',
        });

        const circleWithTakeoff = toAirspaceCheckInput(
            {
                areaType: 'CIRCLE',
                vertices: [[21.0, 105.8]],
                radiusMeters: 300,
                takeoffLatitude: 21.01,
                takeoffLongitude: 105.81,
            } as never,
            null,
            null,
            '2026-12-10T08:00',
            null,
        );
        expect(circleWithTakeoff?.takeoffLatitude).toBe(21.01);
        expect(circleWithTakeoff?.plannedStartTime).toBe('2026-12-10T08:00:00');

        const circleZeroRadiusFallsBackToPoint = toAirspaceCheckInput({
            areaType: 'CIRCLE',
            vertices: [[21.0, 105.8]],
            radiusMeters: 0,
        } as never);
        expect(circleZeroRadiusFallsBackToPoint?.areaType).toBe('POINT');
    });
});
