import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import * as Location from 'expo-location';
import {DEFAULT_MAP_CENTER} from '@/config/env';
import {useDeviceLocation} from '@/hooks/useDeviceLocation';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('expo-location', () => ({
    Accuracy: {Balanced: 3},
    getForegroundPermissionsAsync: vi.fn(),
    requestForegroundPermissionsAsync: vi.fn(),
    getLastKnownPositionAsync: vi.fn(),
    getCurrentPositionAsync: vi.fn(),
}));

describe('useDeviceLocation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('reads rounded last known position on mount when already granted without prompting', async () => {
        vi.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({granted: true} as unknown as Location.LocationPermissionResponse);
        vi.mocked(Location.getLastKnownPositionAsync).mockResolvedValue({
            coords: {latitude: 10.77689, longitude: 106.70091},
        } as unknown as Location.LocationObject);

        const {result} = await renderHook(() => useDeviceLocation());

        await waitFor(() => {
            expect(result.current.source).toBe('device');
            expect(result.current.point).toEqual({lat: 10.777, lng: 106.701});
        });
        expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    });

    test('locate() requests permission, handles denial, and falls back to getCurrentPositionAsync when granted', async () => {
        vi.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({granted: false} as unknown as Location.LocationPermissionResponse);
        vi.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValueOnce({granted: false} as unknown as Location.LocationPermissionResponse);

        const {result} = await renderHook(() => useDeviceLocation());
        expect(result.current.point).toEqual(DEFAULT_MAP_CENTER);
        expect(result.current.source).toBe('default');

        let located: {lat: number; lng: number} | null = null;
        await act(async () => {
            located = await result.current.locate();
        });
        expect(located).toBeNull();
        expect(result.current.denied).toBe(true);

        vi.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValueOnce({granted: true} as unknown as Location.LocationPermissionResponse);
        vi.mocked(Location.getLastKnownPositionAsync).mockResolvedValue(null);
        vi.mocked(Location.getCurrentPositionAsync).mockResolvedValue({
            coords: {latitude: 21.02851, longitude: 105.85421},
        } as unknown as Location.LocationObject);

        await act(async () => {
            located = await result.current.locate();
        });
        expect(located).toEqual({lat: 21.029, lng: 105.854});
        expect(result.current.denied).toBe(false);
        expect(result.current.source).toBe('device');
    });

    test('recovers gracefully when location services throw', async () => {
        vi.mocked(Location.getForegroundPermissionsAsync).mockRejectedValue(new Error('GPS disabled'));

        const {result} = await renderHook(() => useDeviceLocation());
        let located: {lat: number; lng: number} | null = {lat: 0, lng: 0};
        await act(async () => {
            located = await result.current.locate();
        });
        expect(located).toBeNull();
        expect(result.current.source).toBe('default');
        expect(result.current.locating).toBe(false);
    });
});
