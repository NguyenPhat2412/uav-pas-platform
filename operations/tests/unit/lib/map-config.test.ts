// @vitest-environment jsdom
import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {
    DEFAULT_PLATFORM_MAP_CONFIG,
    MAP_BASEMAPS,
    parsePlatformMapConfig,
    syncScaleControl,
    useMapConfig,
} from '@/lib/map-config';

describe('parsePlatformMapConfig', () => {
    it('returns default config when settings are missing or invalid/out-of-range', () => {
        expect(parsePlatformMapConfig(null)).toEqual(DEFAULT_PLATFORM_MAP_CONFIG);
        expect(parsePlatformMapConfig({
            'map.default_basemap': 'invalid',
            'map.default_center_lat': '95',
            'map.default_center_lng': '-200',
            'map.default_zoom': '2',
            'map.station_coverage_radius_m': '100',
        })).toEqual(DEFAULT_PLATFORM_MAP_CONFIG);
    });

    it('parses valid settings and rounds zoom and station coverage radius', () => {
        expect(parsePlatformMapConfig({
            'map.default_basemap': 'satellite',
            'map.default_center_lat': '10.7769',
            'map.default_center_lng': '106.7009',
            'map.default_zoom': '14.6',
            'map.show_scale_bar': 'false',
            'map.show_station_radius': 'false',
            'map.station_coverage_radius_m': '12500.4',
        })).toEqual({
            defaultBasemap: 'satellite',
            defaultCenter: [10.7769, 106.7009],
            defaultZoom: 15,
            showScaleBar: false,
            showStationRadius: false,
            stationCoverageRadiusMeters: 12500,
        });
    });
});

describe('syncScaleControl', () => {
    it('adds a metric-only Leaflet scale control once when enabled and removes it when disabled', () => {
        const remove = vi.fn();
        const scaleInstance = {remove} as unknown as import('leaflet').Control.Scale;
        const addTo = vi.fn(() => scaleInstance);
        const scaleFactory = vi.fn(() => ({addTo}));
        const fakeLeaflet = {control: {scale: scaleFactory}} as unknown as typeof import('leaflet');
        const fakeMap = {} as import('leaflet').Map;
        const ref: {current: import('leaflet').Control.Scale | null} = {current: null};

        syncScaleControl(fakeLeaflet, fakeMap, ref, true);
        expect(scaleFactory).toHaveBeenCalledWith({metric: true, imperial: false, position: 'bottomright'});
        expect(addTo).toHaveBeenCalledWith(fakeMap);
        expect(ref.current).toBe(scaleInstance);

        // Calling again with enabled=true does not duplicate control
        syncScaleControl(fakeLeaflet, fakeMap, ref, true);
        expect(scaleFactory).toHaveBeenCalledTimes(1);

        // Disabling removes and clears ref
        syncScaleControl(fakeLeaflet, fakeMap, ref, false);
        expect(remove).toHaveBeenCalledTimes(1);
        expect(ref.current).toBeNull();
    });
});

describe('useMapConfig', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('applies site-info settings as default and lets user preferences override and persist', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
            settings: {
                'map.default_basemap': 'terrain',
                'map.show_station_radius': 'false',
            },
        }), {status: 200, headers: {'content-type': 'application/json'}})));

        const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
        const wrapper = ({children}: {children: React.ReactNode}) =>
            React.createElement(QueryClientProvider, {client: queryClient}, children);

        const {result} = renderHook(() => useMapConfig(), {wrapper});

        await waitFor(() => {
            expect(result.current.basemap).toBe('terrain');
            expect(result.current.showStationRadius).toBe(false);
        });
        expect(result.current.tileSpec).toEqual(MAP_BASEMAPS.terrain);

        act(() => {
            result.current.setBasemap('dark');
            result.current.setShowStationRadius(true);
        });

        expect(result.current.basemap).toBe('dark');
        expect(result.current.tileSpec).toEqual(MAP_BASEMAPS.dark);
        expect(result.current.showStationRadius).toBe(true);
        expect(JSON.parse(localStorage.getItem('uav_map_prefs') ?? '{}')).toEqual({
            basemap: 'dark',
            showStationRadius: true,
        });
    });

    it('ignores malformed localStorage preferences cleanly', async () => {
        localStorage.setItem('uav_map_prefs', '{bad-json');
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({settings: {}}), {
            status: 200,
            headers: {'content-type': 'application/json'},
        })));
        const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
        const wrapper = ({children}: {children: React.ReactNode}) =>
            React.createElement(QueryClientProvider, {client: queryClient}, children);

        const {result} = renderHook(() => useMapConfig(), {wrapper});
        await waitFor(() => expect(result.current.basemap).toBe('streets'));
    });
});
