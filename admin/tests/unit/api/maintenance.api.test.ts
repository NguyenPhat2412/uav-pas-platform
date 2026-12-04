import {afterEach, describe, expect, it, vi} from 'vitest';
import {maintenanceService} from '@/api/maintenance.api';
import type {MaintenanceSchedule, RepairOrder} from '@/types/maintenance.types';

describe('api/maintenance.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('normalizes schedule/order/material payloads and forwards optimistic expectedVersion on all mutations', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                return Response.json({id: 1, version: 2});
            }),
        );

        const schedule = {id: 11, version: 4} as MaintenanceSchedule;
        const order = {id: 22, version: 7} as RepairOrder;

        await maintenanceService.schedules(0, '5', 'DUE');
        await maintenanceService.createSchedule(5, {
            title: '  Check rotors  ',
            intervalDays: '30',
            intervalFlightHours: '50',
            nextDueDate: '2026-12-31',
            notes: '  monthly  ',
        } as never);
        await maintenanceService.updateSchedule(
            schedule,
            {
                title: '  Check battery ',
                intervalDays: '60',
                intervalFlightHours: '',
                nextDueDate: '',
                notes: '',
            } as never,
            false,
        );
        await maintenanceService.orders(1, '5', 'OPEN');
        await maintenanceService.order(22);
        await maintenanceService.createOrder(
            5,
            {title: ' Replace ESC ', description: ' burned ', plannedDate: '2026-12-10', technicianName: ' Minh '},
            11,
        );
        await maintenanceService.updateOrder(order, {
            title: ' Replace ESC v2 ',
            description: ' updated ',
            plannedDate: '',
            technicianName: ' Tuan ',
        });
        await maintenanceService.materials(order, [
            {name: '  ESC 60A  ', unit: ' cái ', quantity: ' 2 ', unitPrice: ' 450000 '},
        ]);
        await maintenanceService.start(order);
        await maintenanceService.complete(order, '  Passed hover test  ', true);
        await maintenanceService.cancel(order, '  Duplicate ticket  ');

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/maintenance/schedules?page=0&size=20&uavId=5&dueStatus=DUE',
            'POST /api/v1/maintenance/schedules',
            'PUT /api/v1/maintenance/schedules/11',
            'GET /api/v1/maintenance/orders?page=1&size=20&uavId=5&status=OPEN',
            'GET /api/v1/maintenance/orders/22',
            'POST /api/v1/maintenance/orders',
            'PUT /api/v1/maintenance/orders/22',
            'PUT /api/v1/maintenance/orders/22/materials',
            'POST /api/v1/maintenance/orders/22/start',
            'POST /api/v1/maintenance/orders/22/complete',
            'POST /api/v1/maintenance/orders/22/cancel',
        ]);

        expect(JSON.parse(calls[2].body!)).toMatchObject({expectedVersion: 4, active: false});
        expect(JSON.parse(calls[5].body!)).toMatchObject({uavId: 5, scheduleId: 11});
        expect(JSON.parse(calls[8].body!)).toEqual({expectedVersion: 7});
        expect(JSON.parse(calls[9].body!)).toEqual({
            expectedVersion: 7,
            inspectionNotes: 'Passed hover test',
            inspectionPassed: true,
        });
        expect(JSON.parse(calls[10].body!)).toEqual({
            expectedVersion: 7,
            reason: 'Duplicate ticket',
        });
    });

    it('propagates 409 optimistic locking conflicts', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Version conflict'}, {status: 409})));
        await expect(maintenanceService.start({id: 1, version: 1} as RepairOrder)).rejects.toMatchObject({status: 409});
    });
});
