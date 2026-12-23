import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import NetInfo, {type NetInfoState} from '@react-native-community/netinfo';
import {mobileSupportService} from '@/api/support.api';
import {setDevSimulatedOffline, useNetworkStatus} from '@/hooks/useNetworkStatus';
import {ApiError, onTransportStatus} from '@/lib/api/client';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@react-native-community/netinfo', () => ({
    default: {
        fetch: vi.fn(),
        addEventListener: vi.fn(),
    },
}));

vi.mock('@/api/support.api', () => ({
    mobileSupportService: {
        siteInfo: vi.fn(),
    },
}));

vi.mock('@/lib/api/client', () => {
    class MockApiError extends Error {
        readonly status: number;
        constructor(status: number, _error = 'ERR', message = 'API error') {
            super(message);
            this.status = status;
        }
    }
    return {
        ApiError: MockApiError,
        onTransportStatus: vi.fn(),
    };
});

describe('useNetworkStatus', () => {
    let netInfoListener: ((state: NetInfoState) => void) | null = null;
    let transportListener: ((signal: 'online' | 'server' | 'maintenance') => void) | null = null;

    beforeEach(() => {
        vi.clearAllMocks();
        // Reset singleton store cleanly for each test
        const g = globalThis as {
            __uavNetworkStore?: {
                isOffline: boolean;
                reason: string;
                netDisconnected: boolean;
                dismissed: boolean;
                checking: boolean;
                initialized: boolean;
                listeners: Set<() => void>;
            };
        };
        if (g.__uavNetworkStore) {
            g.__uavNetworkStore.isOffline = false;
            g.__uavNetworkStore.reason = 'network';
            g.__uavNetworkStore.netDisconnected = false;
            g.__uavNetworkStore.dismissed = false;
            g.__uavNetworkStore.checking = false;
            g.__uavNetworkStore.initialized = false;
            g.__uavNetworkStore.listeners.clear();
        }
        netInfoListener = null;
        transportListener = null;

        vi.mocked(NetInfo.fetch).mockResolvedValue({isConnected: true, isInternetReachable: true} as NetInfoState);
        vi.mocked(NetInfo.addEventListener).mockImplementation(cb => {
            netInfoListener = cb;
            return () => {
                netInfoListener = null;
            };
        });
        vi.mocked(onTransportStatus).mockImplementation(cb => {
            transportListener = cb;
            return () => {
                transportListener = null;
            };
        });
        vi.mocked(mobileSupportService.siteInfo).mockResolvedValue({} as never);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('reacts to NetInfo disconnect/reconnect, reachability probe, transport signals, dismiss, and reopen', async () => {
        const {result} = await renderHook(() => useNetworkStatus());
        expect(result.current.isOffline).toBe(false);

        // Device loses network
        await act(async () => {
            netInfoListener?.({isConnected: false, isInternetReachable: false} as NetInfoState);
        });
        expect(result.current.isOffline).toBe(true);
        expect(result.current.reason).toBe('network');

        // Dismiss and reopen modal/banner
        await act(async () => {
            result.current.dismiss();
        });
        expect(result.current.dismissed).toBe(true);
        await act(async () => {
            result.current.reopen();
        });
        expect(result.current.dismissed).toBe(false);

        // Reconnect clears network offline state
        await act(async () => {
            netInfoListener?.({isConnected: true, isInternetReachable: true} as NetInfoState);
        });
        expect(result.current.isOffline).toBe(false);

        // Transport signals: maintenance, server, then online recovery
        await act(async () => {
            transportListener?.('maintenance');
        });
        expect(result.current.isOffline).toBe(true);
        expect(result.current.reason).toBe('maintenance');

        await act(async () => {
            transportListener?.('server');
        });
        expect(result.current.reason).toBe('server');

        await act(async () => {
            transportListener?.('online');
        });
        expect(result.current.isOffline).toBe(false);
    });

    test('probes backend when isInternetReachable is false and handles recheck() outcomes + dev simulated offline', async () => {
        const {result, queryClient} = await renderHook(() => useNetworkStatus());
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        // Probe sees 503 -> maintenance
        vi.mocked(mobileSupportService.siteInfo).mockRejectedValueOnce(new ApiError(503, 'SERVICE_UNAVAILABLE', 'Maintenance'));
        await act(async () => {
            netInfoListener?.({isConnected: true, isInternetReachable: false} as NetInfoState);
        });
        await waitFor(() => {
            expect(result.current.isOffline).toBe(true);
            expect(result.current.reason).toBe('maintenance');
        });

        // recheck when NetInfo says disconnected -> returns false
        vi.mocked(NetInfo.fetch).mockResolvedValueOnce({isConnected: false, isInternetReachable: false} as NetInfoState);
        let ok = true;
        await act(async () => {
            ok = await result.current.recheck();
        });
        expect(ok).toBe(false);
        expect(result.current.reason).toBe('network');

        // recheck when probe throws generic error -> server offline
        vi.mocked(NetInfo.fetch).mockResolvedValueOnce({isConnected: true, isInternetReachable: true} as NetInfoState);
        vi.mocked(mobileSupportService.siteInfo).mockRejectedValueOnce(new Error('ECONNREFUSED'));
        await act(async () => {
            ok = await result.current.recheck();
        });
        expect(ok).toBe(false);
        expect(result.current.reason).toBe('server');

        // recheck when backend returns HTTP 401 (still reachable!) -> online + invalidates queries
        vi.mocked(NetInfo.fetch).mockResolvedValueOnce({isConnected: true, isInternetReachable: true} as NetInfoState);
        vi.mocked(mobileSupportService.siteInfo).mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', 'Unauthorized'));
        await act(async () => {
            ok = await result.current.recheck();
        });
        expect(ok).toBe(true);
        expect(result.current.isOffline).toBe(false);
        expect(invalidateSpy).toHaveBeenCalledTimes(1);

        // Dev simulated offline helper
        await act(async () => {
            setDevSimulatedOffline(true, true);
        });
        expect(result.current.isOffline).toBe(true);
        expect(result.current.dismissed).toBe(true);
        await act(async () => {
            setDevSimulatedOffline(false);
        });
        expect(result.current.isOffline).toBe(false);
    });
    test('a single failed request only shows the outage screen after a probe confirms it', async () => {
        const {result} = await renderHook(() => useNetworkStatus());

        // Backend answers the probe: one dropped request is not an outage.
        await act(async () => {
            transportListener?.('server');
        });
        expect(result.current.isOffline).toBe(false);
        expect(mobileSupportService.siteInfo).toHaveBeenCalledTimes(1);

        // Backend really is down: the probe fails too, so the screen shows.
        vi.mocked(mobileSupportService.siteInfo).mockRejectedValueOnce(new Error('ECONNREFUSED'));
        await act(async () => {
            transportListener?.('server');
        });
        await waitFor(() => {
            expect(result.current.isOffline).toBe(true);
            expect(result.current.reason).toBe('server');
        });
    });
});
