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

describe('forms/airspace-zone-form', () => {
    it('normalizes datetime-local values and parses polygon vertices from JSON or lines', () => {
        expect(toDatetimeLocalValue('2026-12-05T08:30:00Z')).toBe('2026-12-05T08:30');
        expect(toDatetimeLocalValue(null)).toBe('');
        expect(normalizeOptionalLocalDateTime('2026-12-05T08:30')).toBe('2026-12-05T08:30:00');
        expect(normalizeOptionalLocalDateTime('2026-12-05T08:30:45')).toBe('2026-12-05T08:30:45');
        expect(normalizeOptionalLocalDateTime('  ')).toBeNull();

        expect(parsePolygonVerticesText('[[21.0, 105.8], [21.1, 105.8], [21.1, 105.9]]')).toEqual([
            [21, 105.8],
            [21.1, 105.8],
            [21.1, 105.9],
        ]);
        expect(parsePolygonVerticesText('21.0, 105.8\n21.1 105.8; 21.1, 105.9')).toEqual([
            [21, 105.8],
            [21.1, 105.8],
            [21.1, 105.9],
        ]);
        // Rejects fewer than 3 points, malformed JSON, out-of-range coordinates
        expect(parsePolygonVerticesText('21.0, 105.8\n21.1, 105.8')).toBeNull();
        expect(parsePolygonVerticesText('[bad json')).toBeNull();
        expect(parsePolygonVerticesText('[[95, 105.8], [21.1, 105.8], [21.1, 105.9]]')).toBeNull();
        expect(parsePolygonVerticesText('21.0, 185\n21.1, 105.8\n21.1, 105.9')).toBeNull();
        expect(formatPolygonVerticesText([[21.01, 105.85], [21.02, 105.86]])).toBe('21.01, 105.85\n21.02, 105.86');
        expect(formatPolygonVerticesText(null)).toBe('');
    });

    it('validates CIRCLE and POLYGON zone drafts including altitude, radius, and effective window bounds', () => {
        const base = {
            ...emptyAirspaceZoneDraft(),
            code: 'nfz-01',
            name: 'Vùng cấm sân bay',
            authority: 'Cục Tác chiến',
        };
        expect(canSubmitAirspaceZoneDraft(base)).toBe(true);
        expect(canSubmitAirspaceZoneDraft({...base, radiusMeters: '9'})).toBe(false);
        expect(canSubmitAirspaceZoneDraft({...base, radiusMeters: '100001'})).toBe(false);
        expect(canSubmitAirspaceZoneDraft({...base, maxAltitudeAglM: '10001'})).toBe(false);
        expect(canSubmitAirspaceZoneDraft({...base, effectiveFrom: '2026-12-05T10:00', effectiveUntil: '2026-12-05T09:00'})).toBe(false);
        expect(canSubmitAirspaceZoneDraft({...base, effectiveFrom: '2026-12-05T08:00', effectiveUntil: '2026-12-05T10:00'})).toBe(true);

        const poly = {
            ...base,
            geometryType: 'POLYGON' as const,
            verticesText: '21.0, 105.8\n21.1, 105.8\n21.1, 105.9',
        };
        expect(canSubmitAirspaceZoneDraft(poly)).toBe(true);
        expect(canSubmitAirspaceZoneDraft({...poly, verticesText: '21.0, 105.8'})).toBe(false);
    });

    it('builds CIRCLE/POLYGON upsert payloads (computing polygon centroid), toggle payload, and extracts field errors', () => {
        const circle = {
            ...emptyAirspaceZoneDraft(),
            code: ' nfz-nb ',
            name: ' Nội Bài ',
            authority: ' CAAV ',
            maxAltitudeAglM: '120.4',
            effectiveFrom: '2026-12-05T08:00',
        };
        expect(toAirspaceZoneUpsertPayload(circle)).toMatchObject({
            code: 'NFZ-NB',
            name: 'Nội Bài',
            geometryType: 'CIRCLE',
            radiusMeters: 1000,
            vertices: null,
            maxAltitudeAglM: 120,
            effectiveFrom: '2026-12-05T08:00:00',
            effectiveUntil: null,
        });

        const polyPayload = toAirspaceZoneUpsertPayload({
            ...circle,
            geometryType: 'POLYGON',
            verticesText: '21.0, 105.0\n21.0, 105.3\n21.3, 105.0',
            maxAltitudeAglM: '',
        });
        expect(polyPayload.geometryType).toBe('POLYGON');
        expect(polyPayload.radiusMeters).toBeNull();
        expect(polyPayload.centerLat).toBe(21.1);
        expect(polyPayload.centerLng).toBe(105.1);
        expect(polyPayload.maxAltitudeAglM).toBeNull();

        const zone: AirspaceZone = {
            id: 5,
            code: 'Z1',
            name: 'Zone 1',
            zoneType: 'RESTRICTED',
            geometryType: 'POLYGON',
            centerLat: 21.1,
            centerLng: 105.1,
            radiusMeters: null,
            vertices: [[21, 105], [21, 105.3], [21.3, 105]],
            maxAltitudeAglM: 80,
            authority: 'CAAV',
            active: true,
            description: 'Note',
            effectiveFrom: '2026-12-05T08:00:00',
            effectiveUntil: null,
        } as AirspaceZone;

        expect(airspaceZoneDraftFromZone(zone).verticesText).toContain('21, 105');
        expect(toAirspaceZoneTogglePayload(zone, false)).toMatchObject({active: false, geometryType: 'POLYGON', radiusMeters: null});
        expect(airspaceZoneFieldErrors({fields: {code: 'Trùng mã'}})).toEqual({code: 'Trùng mã'});
        expect(airspaceZoneFieldErrors({})).toBeNull();
    });

    it('builds live airspace check inputs for POLYGON, CIRCLE (clamped radius), POINT fallback, and null when empty', () => {
        expect(toAirspaceCheckInput(null, null, null)).toBeNull();

        expect(
            toAirspaceCheckInput(
                {
                    areaType: 'POLYGON',
                    vertices: [[21.0, 105.8], [21.1, 105.8], [21.1, 105.9]],
                    altitudeAglMeters: 15000,
                    takeoffLatitude: 21.05,
                    takeoffLongitude: 105.85,
                } as never,
                null,
                null,
                '2026-12-05T08:00',
                '2026-12-05T10:00',
            ),
        ).toMatchObject({
            areaType: 'POLYGON',
            altitudeAglMeters: 10000,
            plannedStartTime: '2026-12-05T08:00:00',
            plannedEndTime: '2026-12-05T10:00:00',
        });

        expect(
            toAirspaceCheckInput({
                areaType: 'CIRCLE',
                vertices: [[21.0, 105.8]],
                radiusMeters: 99999,
                altitudeAglMeters: 60,
            } as never),
        ).toMatchObject({
            areaType: 'CIRCLE',
            radiusMeters: 50000,
        });

        // Falls back to POINT from fallback coords or first vertex
        expect(toAirspaceCheckInput(undefined, 21.02, 105.85, '2026-12-05T08:00', null)).toEqual({
            areaType: 'POINT',
            takeoffLatitude: 21.02,
            takeoffLongitude: 105.85,
            altitudeAglMeters: 80,
            plannedStartTime: '2026-12-05T08:00:00',
        });

        expect(
            toAirspaceCheckInput({areaType: 'POLYGON', vertices: [[21.0, 105.8]]} as never, null, null, null, '2026-12-05T10:00'),
        ).toEqual({
            areaType: 'POINT',
            takeoffLatitude: 21.0,
            takeoffLongitude: 105.8,
            altitudeAglMeters: 80,
            plannedEndTime: '2026-12-05T10:00:00',
        });
    });
});
