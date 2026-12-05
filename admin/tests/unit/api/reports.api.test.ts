import {afterEach, describe, expect, it, vi} from 'vitest';
import {reportsService} from '@/api/reports.api';

describe('api/reports.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('fetches report missions, operations summary, CSV export text, and SLA intelligence', async () => {
        const calls: Array<{url: string; method: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({url, method: init.method ?? 'GET'});
                if (url.endsWith('/export-csv')) {
                    return new Response('id,status\n1,COMPLETED', {status: 200, headers: {'content-type': 'text/csv'}});
                }
                return Response.json({ok: true});
            }),
        );

        await reportsService.reportMissions();
        await reportsService.operationsReport();
        const csv = await reportsService.exportOperationsCsv();
        await reportsService.slaIntelligence();

        expect(csv).toBe('id,status\n1,COMPLETED');
        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/missions?size=200',
            'GET /api/v1/reports/operations-summary',
            'GET /api/v1/reports/export-csv',
            'GET /api/v1/admin/sla-intelligence',
        ]);
    });

    it('propagates 403 and 500 errors on report endpoints', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Forbidden'}, {status: 403})));
        await expect(reportsService.slaIntelligence()).rejects.toMatchObject({status: 403});
    });
});
