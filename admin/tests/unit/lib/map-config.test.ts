// @vitest-environment jsdom
import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import type {Control, Map as LeafletMap} from 'leaflet';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {
    DEFAULT_PLATFORM_MAP_CONFIG,
    MAP_BASEMAPS,
    parsePlatformMapConfig,
    syncScaleControl,
    useMapConfig,
} from '@/lib/map-config';

describe('lib/map-config', () => {
    afterEach(() => {
        localStorage.clear();
        vi.unstubAllGlobals();
    });

    it('parsePlatformMapConfig returns defaults for null/undefined and parses valid overrides', () => {
        expect(parsePlatformMapConfig(null)).toEqual(DEFAULT_PLATFORM_MAP_CONFIG);
        expect(parsePlatformMapConfig(undefined)).toEqual(DEFAULT_PLATFORM_MAP_CONFIG);

        expect(
            parsePlatformMapConfig({
                'map.default_basemap': 'satellite',
                'map.default_center_lat': '10.7769',
                'map.default_center_lng': '106.7009',
                'map.default_zoom': '14.6',
                'map.show_scale_bar': 'false',
                'map.show_station_radius': 'false',
                'map.station_coverage_radius_m': '12500.4',
            }),
        ).toEqual({
            defaultBasemap: 'satellite',
            defaultCenter: [10.7769, 106.7009],
            defaultZoom: 15,
            showScaleBar: false,
            showStationRadius: false,
            stationCoverageRadiusMeters: 12500,
        });
    });

    it('parsePlatformMapConfig rejects out-of-range numbers and unknown basemaps back to defaults', () => {
        expect(
            parsePlatformMapConfig({
                'map.default_basemap': 'neon',
                'map.default_center_lat': '95',
                'map.default_center_lng': '-181',
                'map.default_zoom': '25',
                'map.station_coverage_radius_m': '100',
            }),
        ).toEqual(DEFAULT_PLATFORM_MAP_CONFIG);
    });

    it('syncScaleControl adds scale once when enabled and removes it when disabled', () => {
        const remove = vi.fn();
        const scaleInstance = {remove} as unknown as Control.Scale;
        const addTo = vi.fn(() => scaleInstance);
        const scaleFactory = vi.fn(() => ({addTo}));
        const fakeLeaflet = {control: {scale: scaleFactory}} as unknown as typeof import('leaflet');
        const fakeMap = {} as LeafletMap;
        const ref: {current: Control.Scale | null} = {current: null};

        syncScaleControl(fakeLeaflet, fakeMap, ref, true);
        expect(scaleFactory).toHaveBeenCalledTimes(1);
        expect(addTo).toHaveBeenCalledWith(fakeMap);
        expect(ref.current).toBe(scaleInstance);

        // Idempotent when already mounted
        syncScaleControl(fakeLeaflet, fakeMap, ref, true);
        expect(scaleFactory).toHaveBeenCalledTimes(1);

        // Disabling removes and nulls ref
        syncScaleControl(fakeLeaflet, fakeMap, ref, false);
        expect(remove).toHaveBeenCalledTimes(1);
        expect(ref.current).toBeNull();
    });

    it('useMapConfig loads platform defaults and persists user overrides in localStorage', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () =>
                Response.json({
                    settings: {
                        'map.default_basemap': 'terrain',
                        'map.show_station_radius': 'false',
                    },
                }),
            ),
        );

        const client = new QueryClient({defaultOptions: {queries: {retry: false}}});
        const wrapper = ({children}: {children: React.ReactNode}) =>
            React.createElement(QueryClientProvider, {client}, children);

        const {result} = renderHook(() => useMapConfig(), {wrapper});

        await waitFor(() => {
            expect(result.current.config.defaultBasemap).toBe('terrain');
        });
        expect(result.current.basemap).toBe('terrain');
        expect(result.current.showStationRadius).toBe(false);
        expect(result.current.tileSpec).toBe(MAP_BASEMAPS.terrain);

        act(() => {
            result.current.setBasemap('dark');
            result.current.setShowStationRadius(true);
        });

        expect(result.current.basemap).toBe('dark');
        expect(result.current.showStationRadius).toBe(true);
        expect(JSON.parse(localStorage.getItem('uav_map_prefs') ?? '{}')).toEqual({
            basemap: 'dark',
            showStationRadius: true,
        });
    });

    it('useMapConfig ignores malformed stored map preferences gracefully', async () => {
        localStorage.setItem('uav_map_prefs', '{bad json');
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({settings: {}})));

        const client = new QueryClient({defaultOptions: {queries: {retry: false}}});
        const wrapper = ({children}: {children: React.ReactNode}) =>
            React.createElement(QueryClientProvider, {client}, children);

        const {result} = renderHook(() => useMapConfig(), {wrapper});
        await waitFor(() => expect(result.current.basemap).toBe('streets'));
    });
});
