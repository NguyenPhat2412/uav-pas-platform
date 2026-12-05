import {describe, expect, it} from 'vitest';
import {
    airspaceZoneDraftFromZone,
    airspaceZoneFieldErrors,
    canSubmitAirspaceZoneDraft,
    emptyAirspaceZoneDraft,
    formatPolygonVerticesText,
    normalizeOptionalLocalDateTime,
    parsePolygonVerticesText,
    toAirspaceCheckInput,
    toAirspaceZoneTogglePayload,
    toAirspaceZoneUpsertPayload,
    toDatetimeLocalValue,
} from '@/forms/airspace-zone-form';
import type {AirspaceZone} from '@/types/airspace.types';

describe('airspace-zone-form', () => {
    it('normalizes datetimes and parses polygon vertices from JSON and line formats', () => {
        expect(toDatetimeLocalValue(null)).toBe('');
        expect(toDatetimeLocalValue('2026-05-01T08:30:00Z')).toBe('2026-05-01T08:30');
        expect(toDatetimeLocalValue('2026-05-01')).toBe('2026-05-01');
        expect(normalizeOptionalLocalDateTime('  ')).toBeNull();
        expect(normalizeOptionalLocalDateTime('2026-05-01T08:30')).toBe('2026-05-01T08:30:00');
        expect(normalizeOptionalLocalDateTime('2026-05-01T08:30:45')).toBe('2026-05-01T08:30:45');

        expect(formatPolygonVerticesText(null)).toBe('');
        expect(formatPolygonVerticesText([[21.0285, 105.8542], [21.03, 105.86]])).toBe('21.0285, 105.8542\n21.03, 105.86');

        expect(parsePolygonVerticesText('')).toBeNull();
        expect(parsePolygonVerticesText('[[21.01, 105.8], [21.02, 105.81], [21.03, 105.82]]')).toEqual([
            [21.01, 105.8],
            [21.02, 105.81],
            [21.03, 105.82],
        ]);
        expect(parsePolygonVerticesText('[[21.01, 105.8], [21.02, 105.81]]')).toBeNull();
        expect(parsePolygonVerticesText('[[99, 105.8], [21.02, 105.81], [21.03, 105.82]]')).toBeNull();
        expect(parsePolygonVerticesText('[bad json')).toBeNull();
        expect(parsePolygonVerticesText('21.01, 105.8; 21.02 105.81\n21.03, 105.82')).toEqual([
            [21.01, 105.8],
            [21.02, 105.81],
            [21.03, 105.82],
        ]);
        expect(parsePolygonVerticesText('21.01, 105.8\n21.02, 105.81')).toBeNull();
        expect(parsePolygonVerticesText('21.01\n21.02, 105.81\n21.03, 105.82')).toBeNull();
        expect(parsePolygonVerticesText('21.01, 200\n21.02, 105.81\n21.03, 105.82')).toBeNull();
    });

    it('validates drafts and produces CIRCLE and POLYGON upsert/toggle payloads', () => {
        const base = {
            ...emptyAirspaceZoneDraft(),
            code: ' nfz-hn ',
            name: 'Nội Bài',
            authority: 'CAAV',
        };
        expect(canSubmitAirspaceZoneDraft(base)).toBe(true);
        expect(canSubmitAirspaceZoneDraft({...base, code: ''})).toBe(false);
        expect(canSubmitAirspaceZoneDraft({...base, description: 'a'.repeat(1001)})).toBe(false);
        expect(canSubmitAirspaceZoneDraft({...base, maxAltitudeAglM: '20000'})).toBe(false);
        expect(canSubmitAirspaceZoneDraft({
            ...base,
            effectiveFrom: '2026-05-02T10:00',
            effectiveUntil: '2026-05-02T09:00',
        })).toBe(false);
        expect(canSubmitAirspaceZoneDraft({...base, radiusMeters: '5'})).toBe(false);

        const circlePayload = toAirspaceZoneUpsertPayload({
            ...base,
            maxAltitudeAglM: '120.4',
            effectiveFrom: '2026-05-01T08:00',
            effectiveUntil: '2026-05-02T08:00',
        });
        expect(circlePayload).toMatchObject({
            code: 'NFZ-HN',
            geometryType: 'CIRCLE',
            radiusMeters: 1000,
            vertices: null,
            maxAltitudeAglM: 120,
            effectiveFrom: '2026-05-01T08:00:00',
        });

        const polyDraft = {
            ...base,
            geometryType: 'POLYGON' as const,
            verticesText: '21.0, 105.0\n21.0, 106.0\n22.0, 105.5',
            maxAltitudeAglM: '',
        };
        expect(canSubmitAirspaceZoneDraft(polyDraft)).toBe(true);
        const polyPayload = toAirspaceZoneUpsertPayload(polyDraft);
        expect(polyPayload.geometryType).toBe('POLYGON');
        expect(polyPayload.radiusMeters).toBeNull();
        expect(polyPayload.centerLat).toBeCloseTo(21.333333, 5);
        expect(polyPayload.centerLng).toBeCloseTo(105.5, 5);
        expect(polyPayload.maxAltitudeAglM).toBeNull();

        const zone: AirspaceZone = {
            id: 1,
            code: 'NFZ-1',
            name: 'Airport',
            zoneType: 'PROHIBITED',
            geometryType: 'POLYGON',
            centerLat: 21.2,
            centerLng: 105.8,
            radiusMeters: null,
            vertices: [[21.1, 105.7], [21.2, 105.9], [21.3, 105.8]],
            maxAltitudeAglM: 0,
            authority: 'CAAV',
            active: true,
            description: null,
            effectiveFrom: '2026-01-01T00:00:00',
            effectiveUntil: null,
        };
        const roundtrip = airspaceZoneDraftFromZone(zone);
        expect(roundtrip.verticesText).toContain('21.1, 105.7');
        expect(toAirspaceZoneTogglePayload(zone, false)).toMatchObject({active: false, radiusMeters: null, vertices: zone.vertices});
        expect(toAirspaceZoneTogglePayload({...zone, geometryType: 'CIRCLE', radiusMeters: 500, vertices: null}, true))
            .toMatchObject({active: true, radiusMeters: 500, vertices: null});
        expect(airspaceZoneFieldErrors({fields: {code: 'Duplicate'}})).toEqual({code: 'Duplicate'});
        expect(airspaceZoneFieldErrors({fields: {}})).toBeNull();
    });

    it('builds live airspace check inputs for POLYGON, CIRCLE, POINT takeoff, vertex fallback, and null', () => {
        expect(toAirspaceCheckInput(null, null, null)).toBeNull();

        expect(toAirspaceCheckInput({
            areaType: 'POLYGON',
            vertices: [[21.0, 105.8], [21.1, 105.8], [21.1, 105.9]],
            altitudeAglMeters: 15000,
        }, 21.05, 105.85, '2026-05-01T08:00', '2026-05-01T10:00')).toEqual({
            areaType: 'POLYGON',
            vertices: [[21.0, 105.8], [21.1, 105.8], [21.1, 105.9]],
            takeoffLatitude: 21.05,
            takeoffLongitude: 105.85,
            altitudeAglMeters: 10000,
            plannedStartTime: '2026-05-01T08:00:00',
            plannedEndTime: '2026-05-01T10:00:00',
        });

        expect(toAirspaceCheckInput({
            areaType: 'CIRCLE',
            vertices: [[21.0, 105.8]],
            radiusMeters: 999999,
            altitudeAglMeters: -5,
        }, null, null, '2026-05-01T08:00', null)).toEqual({
            areaType: 'CIRCLE',
            vertices: [[21.0, 105.8]],
            radiusMeters: 50000,
            altitudeAglMeters: 0,
            plannedStartTime: '2026-05-01T08:00:00',
        });

        expect(toAirspaceCheckInput(undefined, 21.02, 105.85, null, '2026-05-01T10:00')).toEqual({
            areaType: 'POINT',
            takeoffLatitude: 21.02,
            takeoffLongitude: 105.85,
            altitudeAglMeters: 80,
            plannedEndTime: '2026-05-01T10:00:00',
        });

        expect(toAirspaceCheckInput({
            areaType: 'POLYGON',
            vertices: [[21.0, 105.8]],
        })).toEqual({
            areaType: 'POINT',
            takeoffLatitude: 21.0,
            takeoffLongitude: 105.8,
            altitudeAglMeters: 80,
        });
    });
});
