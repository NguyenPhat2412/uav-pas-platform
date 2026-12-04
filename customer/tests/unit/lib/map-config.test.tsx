// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {useMapConfig} from '@/lib/map-config';

describe('useMapConfig', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
            settings: {'map.default_basemap': 'terrain', 'map.show_station_radius': 'false'},
        }), {status: 200, headers: {'content-type': 'application/json'}})));
    });

    it('loads platform defaults from site-info and lets user persist basemap and station radius overrides', async () => {
        const qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        const wrapper = ({children}: {children: ReactNode}) => (
            <QueryClientProvider client={qc}>{children}</QueryClientProvider>
        );
        const {result} = renderHook(() => useMapConfig(), {wrapper});

        await waitFor(() => expect(result.current.basemap).toBe('terrain'));
        expect(result.current.showStationRadius).toBe(false);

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
});
