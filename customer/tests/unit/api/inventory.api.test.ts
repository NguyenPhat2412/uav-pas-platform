// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {inventoryService} from '@/api/inventory.api';

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('inventoryService', () => {
    it('generates idempotency requestId for stockIn/reserve/release and wires equipment movement', async () => {
        const calls: Array<{method: string; path: string; body?: Record<string, unknown>}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({
                method: init.method ?? 'GET',
                path: u.pathname + u.search,
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({});
        }));

        await inventoryService.listEquipment(1, 50);
        await inventoryService.inventoryHistory(2);
        await inventoryService.createEquipment({name: 'Pin', type: 'BATTERY'});
        await inventoryService.stockIn(5, 3);
        await inventoryService.reserve(5, 2);
        await inventoryService.release(5, 1);
        await inventoryService.moveEquipment({id: 5, action: 'stock-in', quantity: 6, requestId: 'req-9'});
        await inventoryService.moveEquipment({id: 5, action: 'transfer', stationId: 4, quantity: 2, requestId: 'req-10'});

        expect(calls[0].path).toBe('/api/v1/inventory/equipment?page=1&size=50');
        expect(calls[1].path).toBe('/api/v1/inventory/equipment/history?page=2&size=20');
        expect(calls[3].body).toMatchObject({quantity: 3, requestId: expect.any(String)});
        expect(calls[4].body).toMatchObject({quantity: 2, requestId: expect.any(String)});
        expect(calls[5].body).toMatchObject({quantity: 1, requestId: expect.any(String)});
        expect(calls[6]).toEqual({
            method: 'POST',
            path: '/api/v1/inventory/equipment/5/stock-in',
            body: {quantity: 6, requestId: 'req-9'},
        });
        expect(calls[7]).toEqual({
            method: 'POST',
            path: '/api/v1/inventory/equipment/5/transfer/4',
            body: {quantity: 2, requestId: 'req-10'},
        });
    });
});
