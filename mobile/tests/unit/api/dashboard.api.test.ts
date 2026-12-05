import {afterEach, describe, expect, test, vi} from 'vitest';
import {dashboardService} from '@/api/dashboard.api';
import {ApiError} from '@/lib/api/client';

vi.mock('react-native', () => ({Platform: {OS: 'ios'}}));
vi.mock('expo-secure-store', () => ({
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: vi.fn(async () => null),
    setItemAsync: vi.fn(async () => undefined),
    deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: vi.fn(async () => null),
        setItem: vi.fn(async () => undefined),
        removeItem: vi.fn(async () => undefined),
    },
}));


describe('dashboardService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('fetches summary, windowed analytics, customerAnalytics, and slaIntelligence', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ok: true}), {status: 200, headers: {'content-type': 'application/json'}}));
        vi.stubGlobal('fetch', fetchMock);

        await dashboardService.summary();
        await dashboardService.analytics(30);
        await dashboardService.customerAnalytics();
        await dashboardService.slaIntelligence();

        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/dashboard\/summary$/);
        expect(fetchMock.mock.calls[1]?.[0]).toContain('/api/v1/dashboard/analytics?days=30');
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/dashboard\/customer-analytics$/);
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/admin\/sla-intelligence$/);
    });

    test('propagates 403 ApiError when customer lacks SLA intelligence permission', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({message: 'Forbidden'}), {status: 403, headers: {'content-type': 'application/json'}})));
        await expect(dashboardService.slaIntelligence()).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 403,
        );
    });
});
