import {describe, expect, it, vi} from 'vitest';
import {maintenanceService} from '@/api/maintenance.api';
import type {RepairOrder} from '@/types/maintenance.types';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/maintenance.api (real apiClient)', () => {
    it('routes createSchedule, order detail, createOrder (with/without scheduleId), and updateOrder with optimistic version', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({ok: true});
        }));

        await maintenanceService.createSchedule(8, {title: '  Định kỳ  ', intervalDays: '30', nextDueDate: '2026-08-01'});
        await maintenanceService.order(17);
        await maintenanceService.createOrder(8, {title: '  Thay cánh ', description: '  Mòn ', plannedDate: '2026-07-01', technicianName: ' An '});
        await maintenanceService.createOrder(8, {title: 'Theo lịch', description: '', plannedDate: '2026-07-01', technicianName: 'An'}, 99);
        await maintenanceService.updateOrder({id: 17, version: 5} as RepairOrder, {
            title: '  Sửa motor  ',
            description: '  Chi tiết  ',
            plannedDate: '2026-07-02',
            technicianName: '  Bình  ',
        });

        expect(calls[0]).toEqual({
            url: 'http://localhost:8080/api/v1/maintenance/schedules',
            method: 'POST',
            body: {uavId: 8, title: 'Định kỳ', intervalDays: 30, nextDueDate: '2026-08-01'},
        });
        expect(calls[1]).toEqual({url: 'http://localhost:8080/api/v1/maintenance/orders/17', method: 'GET', body: undefined});
        expect(calls[2].body).toEqual({uavId: 8, title: 'Thay cánh', description: 'Mòn', plannedDate: '2026-07-01', technicianName: 'An'});
        expect(calls[3].body).toMatchObject({uavId: 8, scheduleId: 99});
        expect(calls[4]).toEqual({
            url: 'http://localhost:8080/api/v1/maintenance/orders/17',
            method: 'PUT',
            body: {expectedVersion: 5, title: 'Sửa motor', description: 'Chi tiết', plannedDate: '2026-07-02', technicianName: 'Bình'},
        });
    });

    it('propagates 409 optimistic version conflicts on order completion', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({code: 'MAINTENANCE_VERSION_CHANGED', message: 'Stale'}, 409)));
        await expect(maintenanceService.complete({id: 17, version: 1} as RepairOrder, 'ok', true)).rejects.toMatchObject({
            status: 409,
            code: 'MAINTENANCE_VERSION_CHANGED',
        });
    });
});
