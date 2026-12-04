import {afterEach, describe, expect, test, vi} from 'vitest';
import {ordersService} from '@/api/orders.api';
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


describe('ordersService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('fetches customer order summary and live tracking snapshot', async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({total: 5}), {status: 200, headers: {'content-type': 'application/json'}}));
        vi.stubGlobal('fetch', fetchMock);

        await ordersService.summary();
        await ordersService.tracking(404);

        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/orders\/summary$/);
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/orders\/404\/tracking$/);
    });

    test('propagates 404 ApiError for unknown order tracking id', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({message: 'Order not found'}), {status: 404, headers: {'content-type': 'application/json'}})));
        await expect(ordersService.tracking(999)).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 404,
        );
    });
});
