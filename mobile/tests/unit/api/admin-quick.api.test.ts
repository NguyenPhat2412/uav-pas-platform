import {afterEach, describe, expect, test, vi} from 'vitest';
import {adminQuickService} from '@/api/admin-quick.api';
import {ApiError} from '@/lib/api/client';
import type {AirspaceZone} from '@/shared/types/airspace.types';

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


function stubFetch(handler: (url: string, init?: RequestInit) => Response) {
    const spy = vi.fn(async (input: string | URL | Request, init?: RequestInit) => handler(String(input), init));
    vi.stubGlobal('fetch', spy);
    return spy;
}

const okJson = (body: unknown, status = 200) =>
    new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: {'content-type': 'application/json'},
    });

describe('adminQuickService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('lists users with trimmed keyword and locks/unlocks accounts', async () => {
        const fetchMock = stubFetch((_url, init) => (init?.method === 'POST' ? new Response(null, {status: 204}) : okJson({content: []})));

        await adminQuickService.users('  nguyen  ');
        expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/v1/users?page=0&size=30&keyword=nguyen&sortBy=createdAt&direction=desc');

        await adminQuickService.users('   ');
        expect(fetchMock.mock.calls[1]?.[0]).not.toContain('keyword=');

        await adminQuickService.lockUser(42);
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/users\/42\/lock$/);
        expect((fetchMock.mock.calls[2]?.[1] as RequestInit).method).toBe('POST');

        await adminQuickService.unlockUser(42);
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/users\/42\/unlock$/);
    });

    test('lists pending invoices and confirms payment with trimmed 100-char capped bankReference', async () => {
        const fetchMock = stubFetch(() => okJson({id: 9}));

        await adminQuickService.pendingInvoices();
        expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/v1/billing/invoices?page=0&size=30&status=PENDING');

        const longRef = `  ${'A'.repeat(120)}  `;
        await adminQuickService.confirmInvoicePayment(9, longRef);
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/billing\/admin\/invoices\/9\/confirm-payment$/);
        expect(JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body))).toEqual({
            bankReference: 'A'.repeat(100),
        });
    });

    test('lists airspace zones, toggles active flag, fetches SLA intelligence, and creates repair orders', async () => {
        const fetchMock = stubFetch(() => okJson([]));

        await adminQuickService.airspaceZones();
        expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/v1/airspace/zones?activeOnly=false');

        const zone = {
            id: 7,
            name: 'Noi Bai',
            zoneType: 'PROHIBITED',
            geometryType: 'CIRCLE',
            centerLat: 21.22,
            centerLng: 105.8,
            radiusMeters: 5000,
            minAltitudeMeters: 0,
            maxAltitudeMeters: 120,
            active: true,
        } as unknown as AirspaceZone;
        await adminQuickService.toggleAirspaceZone(zone, false);
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/airspace\/zones\/7$/);
        expect((fetchMock.mock.calls[1]?.[1] as RequestInit).method).toBe('PUT');
        expect(JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body))).toMatchObject({
            name: 'Noi Bai',
            active: false,
        });

        await adminQuickService.slaIntelligence();
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/admin\/sla-intelligence$/);

        await adminQuickService.createPreventiveRepairOrder(11, {
            title: '  Motor check  ',
            description: '  Replace bearing  ',
            technicianName: '  Tech A  ',
            plannedDate: '2026-12-12',
            priority: 'HIGH',
        } as never);
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/maintenance\/orders$/);
        expect(JSON.parse(String((fetchMock.mock.calls[3]?.[1] as RequestInit).body))).toMatchObject({
            uavId: 11,
            title: 'Motor check',
        });
    });

    test('propagates 403 ApiError on unauthorized admin actions', async () => {
        stubFetch(() => okJson({message: 'Forbidden'}, 403));
        await expect(adminQuickService.lockUser(1)).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 403,
        );
    });
});
