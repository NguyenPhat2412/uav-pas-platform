import {describe, expect, it, vi} from 'vitest';
import type {LayerGroup} from 'leaflet';
import {buildAirspaceZoneTooltipHtml, escapeHtml, renderAirspaceZonesLayer} from '@/utils/map-overlays';
import type {AirspaceZone} from '@/types/airspace.types';

describe('utils/map-overlays', () => {
    const t = (key: string, params?: Record<string, string | number>) => {
        if (key === 'airspace.tooltip.authority') return `Authority: ${params?.authority}`;
        if (key === 'airspace.tooltip.ceilingLimit') return `Ceiling: ${params?.meters}m`;
        if (key === 'airspace.tooltip.ceilingUnlimited') return 'Unlimited';
        return key;
    };

    it('escapes HTML in tooltip fields to prevent XSS and renders ceiling limit vs unlimited', () => {
        const html = buildAirspaceZoneTooltipHtml(
            {
                code: '<NFZ>',
                name: 'Sân bay "Nội Bài" & A',
                zoneType: 'PROHIBITED',
                authority: "Cục <Tác chiến>'s",
                maxAltitudeAglM: 120,
            } as AirspaceZone,
            t,
            n => String(n),
        );
        expect(html).toContain('&lt;NFZ&gt;');
        expect(html).toContain('&quot;Nội Bài&quot; &amp; A');
        expect(html).toContain('&#39;s');
        expect(html).toContain('Ceiling: 120m');

        const unlimited = buildAirspaceZoneTooltipHtml(
            {code: 'W1', name: 'Warn', zoneType: 'WARNING', authority: 'CAAV', maxAltitudeAglM: null} as AirspaceZone,
            t,
            n => String(n),
        );
        expect(unlimited).toContain('Unlimited');
    });

    it('renders active CIRCLE and POLYGON zones onto LayerGroup and skips inactive or invalid geometry', () => {
        const clearLayers = vi.fn();
        const addTo = vi.fn();
        const bindTooltip = vi.fn(() => ({addTo}));
        const circle = vi.fn(() => ({bindTooltip}));
        const polygon = vi.fn(() => ({bindTooltip}));
        const fakeLeaflet = {circle, polygon} as unknown as typeof import('leaflet');
        const group = {clearLayers} as unknown as LayerGroup;

        renderAirspaceZonesLayer(
            fakeLeaflet,
            group,
            [
                {
                    id: 1,
                    code: 'C1',
                    name: 'Circle',
                    zoneType: 'PROHIBITED',
                    geometryType: 'CIRCLE',
                    centerLat: 21.02,
                    centerLng: 105.85,
                    radiusMeters: 500,
                    authority: 'CAAV',
                    active: true,
                },
                {
                    id: 2,
                    code: 'P1',
                    name: 'Poly',
                    zoneType: 'RESTRICTED',
                    geometryType: 'POLYGON',
                    vertices: [[21.0, 105.8], [21.1, 105.8], [21.1, 105.9]],
                    authority: 'CAAV',
                    active: true,
                },
                {
                    id: 3,
                    code: 'INACTIVE',
                    name: 'Skipped',
                    zoneType: 'WARNING',
                    geometryType: 'CIRCLE',
                    centerLat: 21,
                    centerLng: 105,
                    radiusMeters: 100,
                    authority: 'CAAV',
                    active: false,
                },
                {
                    id: 4,
                    code: 'BAD_CIRCLE',
                    name: 'Zero radius',
                    zoneType: 'WARNING',
                    geometryType: 'CIRCLE',
                    centerLat: 21,
                    centerLng: 105,
                    radiusMeters: 0,
                    authority: 'CAAV',
                    active: true,
                },
            ] as AirspaceZone[],
            t,
            n => String(n),
        );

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
