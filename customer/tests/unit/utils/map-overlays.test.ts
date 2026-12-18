import {describe, expect, it, vi} from 'vitest';
import {buildAirspaceZoneTooltipHtml, escapeHtml, renderAirspaceZonesLayer} from '@/utils/map-overlays';
import type {AirspaceZone} from '@/types/airspace.types';

describe('map-overlays', () => {
    const t = (key: string, params?: Record<string, string | number>) =>
        params ? `${key}:${JSON.stringify(params)}` : key;
    const fmt = (n: number) => `${n}`;

    it('escapes HTML injection in airspace zone tooltips and formats ceiling limits', () => {
        const zone: AirspaceZone = {
            id: 1,
            code: '<NFZ>',
            name: 'A & "B"',
            zoneType: 'PROHIBITED',
            geometryType: 'CIRCLE',
            centerLat: 21.0,
            centerLng: 105.8,
            radiusMeters: 500,
            vertices: null,
            maxAltitudeAglM: 120,
            authority: "CAAV's",
            active: true,
            description: null,
            effectiveFrom: null,
            effectiveUntil: null,
        };
        const html = buildAirspaceZoneTooltipHtml(zone, t, fmt);
        expect(html).toContain('&lt;NFZ&gt; · A &amp; &quot;B&quot;');
        expect(html).toContain('CAAV&#39;s');
        expect(html).toContain('ceilingLimit');

        const unlimitedHtml = buildAirspaceZoneTooltipHtml({...zone, maxAltitudeAglM: null}, t, fmt);
        expect(unlimitedHtml).toContain('ceilingUnlimited');
    });

    it('renders active CIRCLE and POLYGON zones onto Leaflet layer group while skipping inactive/invalid zones', () => {
        const clearLayers = vi.fn();
        const addTo = vi.fn();
        const bindTooltip = vi.fn(() => ({addTo}));
        const circle = vi.fn(() => ({bindTooltip}));
        const polygon = vi.fn(() => ({bindTooltip}));
        const L = {circle, polygon} as unknown as typeof import('leaflet');
        const group = {clearLayers} as unknown as import('leaflet').LayerGroup;

        const base = {
            id: 1, code: 'Z1', name: 'Zone', zoneType: 'RESTRICTED' as const,
            centerLat: 21, centerLng: 105, radiusMeters: 300, vertices: null,
            maxAltitudeAglM: 100, authority: 'CAAV', active: true,
            description: null, effectiveFrom: null, effectiveUntil: null,
        };

        renderAirspaceZonesLayer(L, group, [
            {...base, active: false, geometryType: 'CIRCLE'},
            {...base, geometryType: 'CIRCLE'},
            {...base, id: 2, geometryType: 'POLYGON', radiusMeters: null, vertices: [[21, 105], [21.1, 105], [21.1, 105.1]]},
        ], t, fmt);

        expect(clearLayers).toHaveBeenCalledTimes(1);
        expect(circle).toHaveBeenCalledTimes(1);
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
