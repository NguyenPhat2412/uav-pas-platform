// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {customerProjectsService} from '@/api/projects.api';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('customerProjectsService', () => {
    beforeEach(() => {
        localStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-proj';
    });

    it('normalizes both raw array responses and partial page responses on list & listSubscriptions', async () => {
        const paths: string[] = [];
        let mode: 'array' | 'page' = 'array';
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const u = new URL(String(input));
            paths.push(u.pathname + u.search);
            if (mode === 'array') return json([{id: 1, name: 'P1'}]);
            return json({content: [{id: 2}], totalElements: 25, page: 1});
        }));

        const fromArray = await customerProjectsService.list(0, 10, '  solar  ');
        expect(fromArray).toEqual({
            content: [{id: 1, name: 'P1'}],
            page: 0,
            size: 10,
            totalElements: 1,
            totalPages: 1,
            first: true,
            last: true,
            hasNext: false,
            hasPrevious: false,
        });

        mode = 'page';
        const fromPage = await customerProjectsService.listSubscriptions(5, 1, 10);
        expect(fromPage).toEqual({
            content: [{id: 2}],
            page: 1,
            size: 10,
            totalElements: 25,
            totalPages: 3,
            first: false,
            last: false,
            hasNext: true,
            hasPrevious: true,
        });

        expect(paths).toEqual([
            '/api/v1/projects?page=0&size=10&q=solar&search=solar',
            '/api/v1/projects/5/subscriptions?page=1&size=10',
        ]);
    });

    it('trims payloads on create/update, clears blank fields to null on PATCH, and wires subscriptions & orders', async () => {
        const calls: Array<{method: string; path: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({
                method: init.method ?? 'GET',
                path: u.pathname,
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({});
        }));

        await customerProjectsService.detail(9);
        await customerProjectsService.create({name: '  KCN A  ', province: ' Bắc Ninh ', areaGeoJson: '  ', note: ' Note '});
        await customerProjectsService.update(9, {name: ' KCN B ', areaGeoJson: '  ', note: '', status: 'ARCHIVED'});
        await customerProjectsService.remove(9);
        await customerProjectsService.createSubscription(9, {
            listingId: 3, scheduleType: 'WEEKLY', startDate: '2026-07-01', units: 2, areaGeoJson: '{}',
        });
        await customerProjectsService.updateSubscription(9, 14, {status: 'PAUSED'});
        await customerProjectsService.cancelSubscription(9, 14);
        await customerProjectsService.orderSummary();
        await customerProjectsService.orderTracking(77);

        expect(calls[1].body).toEqual({name: 'KCN A', province: 'Bắc Ninh', areaGeoJson: undefined, note: 'Note'});
        expect(calls[2].body).toEqual({name: 'KCN B', areaGeoJson: null, note: null, status: 'ARCHIVED'});
        expect(calls.map(c => `${c.method} ${c.path}`)).toEqual([
            'GET /api/v1/projects/9',
            'POST /api/v1/projects',
            'PATCH /api/v1/projects/9',
            'DELETE /api/v1/projects/9',
            'POST /api/v1/projects/9/subscriptions',
            'PATCH /api/v1/projects/9/subscriptions/14',
            'DELETE /api/v1/projects/9/subscriptions/14',
            'GET /api/v1/orders/summary',
            'GET /api/v1/orders/77/tracking',
        ]);
    });
});
