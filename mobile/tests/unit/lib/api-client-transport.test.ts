import {describe, expect, test} from 'vitest';
import {isTransportOutageResponse} from '@/lib/api/core';

describe('isTransportOutageResponse', () => {
    test('treats 502 and 504 gateway failures as maintenance outages', async () => {
        expect(await isTransportOutageResponse(new Response('Bad Gateway', {status: 502}))).toBe(true);
        expect(await isTransportOutageResponse(new Response('Gateway Timeout', {status: 504}))).toBe(true);
    });

    test('treats non-5xx responses as online', async () => {
        expect(await isTransportOutageResponse(new Response('{}', {status: 200}))).toBe(false);
        expect(await isTransportOutageResponse(new Response('{}', {status: 404}))).toBe(false);
        expect(await isTransportOutageResponse(new Response('{}', {status: 500}))).toBe(false);
    });

    test('distinguishes structured JSON 503 feature errors from real 503 outages', async () => {
        const paymentUnavailable = new Response(
            JSON.stringify({status: 503, code: 'PAYMENT_UNAVAILABLE', message: 'Payment gateway is not configured'}),
            {status: 503, headers: {'content-type': 'application/json'}},
        );
        const aiDisabled = new Response(
            JSON.stringify({status: 503, code: 'AI_ROUTER_DISABLED', message: 'Assistant is off'}),
            {status: 503, headers: {'content-type': 'application/json'}},
        );
        const maintenanceJson = new Response(
            JSON.stringify({status: 503, code: 'MAINTENANCE_MODE'}),
            {status: 503, headers: {'content-type': 'application/json'}},
        );
        const htmlProxy503 = new Response('<html>503 Service Temporarily Unavailable</html>', {
            status: 503,
            headers: {'content-type': 'text/html'},
        });

        expect(await isTransportOutageResponse(paymentUnavailable)).toBe(false);
        expect(await isTransportOutageResponse(aiDisabled)).toBe(false);
        expect(await isTransportOutageResponse(maintenanceJson)).toBe(true);
        expect(await isTransportOutageResponse(htmlProxy503)).toBe(true);
    });
});
