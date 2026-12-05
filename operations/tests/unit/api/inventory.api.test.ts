import {describe, expect, it, vi} from 'vitest';
import {inventoryService} from '@/api/inventory.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/inventory.api', () => {
    it('routes equipment list, history, create, idempotent stock-in/reserve/release, and transfer/stock-out moves', async () => {
        const calls: Array<{url: string; method: string; body?: Record<string, unknown>}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({ok: true});
        }));

        await inventoryService.listEquipment(1, 50);
        await inventoryService.inventoryHistory(2);
        await inventoryService.createEquipment({name: 'Pin TB65', type: 'BATTERY', stationId: 3});
        await inventoryService.stockIn(5, 10);
        await inventoryService.reserve(5, 2);
        await inventoryService.release(5, 1);
        await inventoryService.moveEquipment({id: 5, action: 'transfer', stationId: 9, quantity: 3, requestId: 'req-1'});
        await inventoryService.moveEquipment({id: 5, action: 'stock-out', quantity: 1, requestId: 'req-2'});

        expect(calls[0].url).toBe('http://localhost:8080/api/v1/inventory/equipment?page=1&size=50');
        expect(calls[1].url).toBe('http://localhost:8080/api/v1/inventory/equipment/history?page=2&size=20');
        expect(calls[2]).toEqual({
            url: 'http://localhost:8080/api/v1/inventory/equipment',
            method: 'POST',
            body: {name: 'Pin TB65', type: 'BATTERY', stationId: 3},
        });
        // stockIn/reserve/release attach unique idempotency requestId
        expect(calls[3].url).toBe('http://localhost:8080/api/v1/inventory/equipment/5/stock-in');
        expect(calls[3].body).toMatchObject({quantity: 10});
        expect(typeof calls[3].body?.requestId).toBe('string');
        expect(calls[4].url).toBe('http://localhost:8080/api/v1/inventory/equipment/5/reserve');
        expect(calls[5].url).toBe('http://localhost:8080/api/v1/inventory/equipment/5/release');
        expect(calls[6]).toEqual({
            url: 'http://localhost:8080/api/v1/inventory/equipment/5/transfer/9',
            method: 'POST',
            body: {quantity: 3, requestId: 'req-1'},
        });
        expect(calls[7]).toEqual({
            url: 'http://localhost:8080/api/v1/inventory/equipment/5/stock-out',
            method: 'POST',
            body: {quantity: 1, requestId: 'req-2'},
        });
    });

    it('propagates 409 stock balance conflict errors', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({code: 'INVENTORY_NOT_AVAILABLE', message: 'Not enough stock'}, 409)));
        await expect(inventoryService.reserve(5, 999)).rejects.toMatchObject({status: 409, code: 'INVENTORY_NOT_AVAILABLE'});
    });
});
