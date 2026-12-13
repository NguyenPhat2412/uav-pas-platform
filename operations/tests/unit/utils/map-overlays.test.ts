import {describe, expect, it, vi} from 'vitest';
import type {AirspaceZone} from '@/types/airspace.types';
import {buildAirspaceZoneTooltipHtml, escapeHtml, renderAirspaceZonesLayer} from '@/utils/map-overlays';

const t = (key: string, params?: Record<string, string | number>) =>
    params ? `${key}:${JSON.stringify(params)}` : key;

function makeZone(overrides: Partial<AirspaceZone> = {}): AirspaceZone {
    return {
        id: 1,
        code: 'NFZ-01',
        name: 'Sân bay Nội Bài',
        zoneType: 'PROHIBITED',
        geometryType: 'CIRCLE',
        centerLat: 21.22,
        centerLng: 105.8,
        radiusMeters: 5000,
        maxAltitudeAglM: 120,
        authority: 'CAAV',
        active: true,
        ...overrides,
    };
}

describe('utils/map-overlays', () => {
    it('escapes HTML injection payloads in airspace tooltip metadata and handles unlimited ceilings', () => {
        const html = buildAirspaceZoneTooltipHtml(
            makeZone({code: '<script>x</script>', name: 'A & "B"', maxAltitudeAglM: null}),
            t,
            n => String(n),
        );
        expect(html).not.toContain('<script>');
        expect(html).toContain('&lt;script&gt;x&lt;/script&gt;');
        expect(html).toContain('A &amp; &quot;B&quot;');
        expect(html).toContain('airspace.tooltip.ceilingUnlimited');
    });

    it('renders active circle and polygon zones onto Leaflet LayerGroup and skips inactive or invalid geometry', () => {
        const clearLayers = vi.fn();
        const addTo = vi.fn();
        const bindTooltip = vi.fn(() => ({addTo}));
        const circle = vi.fn(() => ({bindTooltip}));
        const polygon = vi.fn(() => ({bindTooltip}));
        const fakeL = {circle, polygon} as unknown as typeof import('leaflet');
        const group = {clearLayers} as unknown as import('leaflet').LayerGroup;

        renderAirspaceZonesLayer(fakeL, group, [
            makeZone({id: 1, active: false}),
            makeZone({id: 2, geometryType: 'CIRCLE', radiusMeters: 0}), // invalid radius
            makeZone({id: 3, geometryType: 'CIRCLE', centerLat: 21.0, centerLng: 105.8, radiusMeters: 1500}),
            makeZone({
                id: 4,
                zoneType: 'RESTRICTED',
                geometryType: 'POLYGON',
                vertices: [[21.0, 105.8], [21.1, 105.8], [21.1, 105.9]],
            }),
            makeZone({
                id: 5,
                geometryType: 'POLYGON',
                vertices: [[21.0, 105.8], [21.1, 105.8]], // < 3 vertices
            }),
        ], t, n => String(n));

        expect(clearLayers).toHaveBeenCalledTimes(1);
        expect(circle).toHaveBeenCalledTimes(1);
        expect(circle).toHaveBeenCalledWith([21.0, 105.8], expect.objectContaining({radius: 1500}));
        expect(polygon).toHaveBeenCalledTimes(1);
        expect(addTo).toHaveBeenCalledTimes(2);
    });
});

describe('escapeHtml', () => {
    it('neutralises markup in user text passed to Leaflet tooltips', () => {
        expect(escapeHtml('<img src=x onerror="alert(1)">')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
        expect(escapeHtml("Tom & Jerry's")).toBe('Tom &amp; Jerry&#39;s');
    });
});
