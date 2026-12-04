import {afterEach, describe, expect, it, vi} from 'vitest';
import {serviceOfferingsService} from '@/api/service-offerings.api';

describe('api/service-offerings.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('lists all offerings (including inactive), creates, updates, and toggles active flag', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                return Response.json({id: 3});
            }),
        );

        await serviceOfferingsService.all();
        await serviceOfferingsService.create({code: 'SOLAR', name: 'Solar Inspection'} as never);
        await serviceOfferingsService.update(3, {name: 'Solar Thermal'} as never);
        await serviceOfferingsService.setActive(3, false);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/uav-services/all',
            'POST /api/v1/uav-services',
            'PUT /api/v1/uav-services/3',
            'PATCH /api/v1/uav-services/3/active?active=false',
        ]);
        expect(JSON.parse(calls[1].body!)).toEqual({code: 'SOLAR', name: 'Solar Inspection'});
    });

    it('localizes duplicate service code 409 error', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({message: 'Service code already exists'}, {status: 409})));
        await expect(serviceOfferingsService.create({code: 'SOLAR'} as never)).rejects.toMatchObject({
            status: 409,
            message: 'Mã dịch vụ này đã tồn tại.',
        });
    });
});
