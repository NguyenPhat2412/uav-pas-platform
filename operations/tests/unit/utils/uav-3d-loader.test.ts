// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from 'vitest';
import * as THREE from 'three';
import {mountUav3dLoader} from '@/utils/uav-3d-loader';
import {API_ROUTES} from '@/lib/api/routes';
import {
    ADMIN_SIDEBAR_GROUPS,
    ADMIN_SIDEBAR_ROUTES,
    CUSTOMER_SIDEBAR_GROUPS,
    CUSTOMER_SIDEBAR_ROUTES,
    OPERATIONS_SIDEBAR_GROUPS,
    OPERATIONS_SIDEBAR_ROUTES,
    resolveSidebarActiveItem,
} from '@/config/sidebar-routes';
import {defaultLocale, localeMetaMap, normalizeLocale, supportedLocales} from '@/i18n/config';
import {GET as trainingPdfProxyGet} from '@/app/api/training-pdf-proxy/route';
import {quotaService} from '@/api/quota.api';
import {apiClient} from '@/lib/api';
import {defaultFlightPlan, flightAltitudes, flightGsdOptions, flightSensors, radiusLimits} from '@/types/flight-plan.types';
import {notificationModuleCodes, notificationSeverities, notificationTypes} from '@/types/notification.types';
import {SEVERITIES, SOURCES} from '@/types/alerts.types';

let capturedLoop: ((time: number) => void) | null = null;
let shouldThrowWebGL = false;

vi.mock('three', async () => {
    const actual = await vi.importActual<typeof import('three')>('three');
    class MockWebGLRenderer {
        domElement: HTMLCanvasElement;
        outputColorSpace = '';
        toneMapping = 0;
        toneMappingExposure = 1;
        setPixelRatio = vi.fn();
        setSize = vi.fn();
        render = vi.fn();
        dispose = vi.fn();
        setAnimationLoop = vi.fn((cb: ((time: number) => void) | null) => {
            capturedLoop = cb;
        });
        constructor() {
            if (shouldThrowWebGL) throw new Error('WebGL unavailable');
            this.domElement = document.createElement('canvas');
        }
    }
    return {
        ...actual,
        WebGLRenderer: MockWebGLRenderer,
    };
});

describe('uav-3d-loader, api routes, sidebar routes, i18n config, and pdf proxy', () => {
    afterEach(() => {
        shouldThrowWebGL = false;
        capturedLoop = null;
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('mounts 3D UAV loader, runs animation frames, handles visibilitychange, and disposes cleanly', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);

        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: vi.fn().mockReturnValue({matches: false}),
        });

        const handle = mountUav3dLoader(host, 96);
        expect(handle).not.toBeNull();
        expect(host.querySelector('canvas')).toBeTruthy();
        expect(capturedLoop).toBeTypeOf('function');

        // Run a couple animation frames
        capturedLoop?.(16);
        capturedLoop?.(32);

        // Visibility hidden -> pauses, visible -> resumes
        Object.defineProperty(document, 'hidden', {configurable: true, value: true});
        document.dispatchEvent(new Event('visibilitychange'));
        expect(capturedLoop).toBeNull();

        Object.defineProperty(document, 'hidden', {configurable: true, value: false});
        document.dispatchEvent(new Event('visibilitychange'));
        expect(capturedLoop).toBeTypeOf('function');

        handle!.dispose();
        expect(host.querySelector('canvas')).toBeNull();
        host.remove();
    });

    it('supports reduced motion and returns null when WebGL throws', () => {
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: vi.fn().mockReturnValue({matches: true}),
        });
        const host = document.createElement('div');
        const h1 = mountUav3dLoader(host, 64);
        expect(h1).not.toBeNull();
        capturedLoop?.(16);
        h1!.dispose();

        shouldThrowWebGL = true;
        expect(mountUav3dLoader(host, 64)).toBeNull();
        expect(THREE.SRGBColorSpace).toBeTruthy();
    });

    it('invokes every dynamic route builder in API_ROUTES', () => {
        function walk(obj: Record<string, unknown>) {
            for (const val of Object.values(obj)) {
                if (typeof val === 'function') {
                    const fn = val as (...args: unknown[]) => string;
                    const url = fn('12', 'code-1', true);
                    expect(typeof url).toBe('string');
                    expect(url.startsWith('/api/v1/')).toBe(true);
                } else if (val && typeof val === 'object') {
                    walk(val as Record<string, unknown>);
                }
            }
        }
        walk(API_ROUTES as unknown as Record<string, unknown>);
        // Also cover transfer branch of equipmentMove and markRead branch of supportThread
        expect(API_ROUTES.inventory.equipmentMove(5, 'transfer', 9)).toBe('/api/v1/inventory/equipment/5/transfer/9');
        expect(API_ROUTES.public.supportThread('tok', true)).toContain('markRead=true');
        expect(API_ROUTES.public.supportThread('tok')).toContain('markRead=false');
    });

    it('resolves sidebar routes and aliases across admin, operations, and customer portals', () => {
        expect(ADMIN_SIDEBAR_GROUPS.length).toBeGreaterThan(5);
        expect(OPERATIONS_SIDEBAR_GROUPS.length).toBe(4);
        expect(CUSTOMER_SIDEBAR_GROUPS.length).toBe(4);
        expect(CUSTOMER_SIDEBAR_ROUTES.length).toBeGreaterThan(5);

        expect(resolveSidebarActiveItem(ADMIN_SIDEBAR_ROUTES, '/admin/billing')?.key).toBe('billingPlans');
        expect(resolveSidebarActiveItem(ADMIN_SIDEBAR_ROUTES, '/admin/billing/quotas')?.key).toBe('billingPlans');
        expect(resolveSidebarActiveItem(OPERATIONS_SIDEBAR_ROUTES, '/operations/provider/listings')?.key).toBe('providerListings');
        expect(resolveSidebarActiveItem(OPERATIONS_SIDEBAR_ROUTES, '/operations/uavs')?.key).toBe('uavs');
    });

    it('normalizes locales and exposes i18n/types constants', () => {
        expect(defaultLocale).toBe('vi');
        expect(supportedLocales).toEqual(['vi', 'en', 'ja']);
        expect(localeMetaMap.vi.displayCode).toBe('VN');
        expect(normalizeLocale(null)).toBe('vi');
        expect(normalizeLocale('en-US')).toBe('en');
        expect(normalizeLocale('jp')).toBe('ja');
        expect(normalizeLocale('vn')).toBe('vi');
        expect(normalizeLocale('fr')).toBe('vi');

        expect(defaultFlightPlan().areaType).toBe('POINT');
        expect(flightAltitudes.length).toBe(5);
        expect(flightGsdOptions.length).toBe(3);
        expect(flightSensors.length).toBe(4);
        expect(radiusLimits.min).toBe(100);
        expect(notificationTypes.length).toBe(6);
        expect(notificationModuleCodes.length).toBe(9);
        expect(notificationSeverities).toContain('CRITICAL');
        expect(SEVERITIES).toContain('WARNING');
        expect(SOURCES).toContain('FLEET');
    });

    it('exercises training-pdf-proxy GET route for invalid, R2, and localhost URLs with Range', async () => {
        const makeReq = (urlStr: string, range?: string) => ({
            nextUrl: new URL(urlStr),
            headers: new Headers(range ? {range} : undefined),
        }) as never;

        // Invalid URLs
        const r1 = await trainingPdfProxyGet(makeReq('http://localhost/api/training-pdf-proxy'));
        expect(r1.status).toBe(400);
        const r2 = await trainingPdfProxyGet(makeReq('http://localhost/api/training-pdf-proxy?url=not-a-url'));
        expect(r2.status).toBe(400);
        const r3 = await trainingPdfProxyGet(makeReq('http://localhost/api/training-pdf-proxy?url=https://user:pass@bucket.r2.cloudflarestorage.com/a.pdf'));
        expect(r3.status).toBe(400);
        const r4 = await trainingPdfProxyGet(makeReq('http://localhost/api/training-pdf-proxy?url=https://evil.example.com/a.pdf'));
        expect(r4.status).toBe(400);

        // Allowed R2 URL with Range header
        const fetchMock = vi.fn().mockResolvedValue(
            new Response('PDFDATA', {
                status: 206,
                headers: {
                    'content-type': 'application/pdf',
                    'accept-ranges': 'bytes',
                    'content-length': '7',
                    'content-range': 'bytes 0-6/100',
                },
            }),
        );
        vi.stubGlobal('fetch', fetchMock);

        const r5 = await trainingPdfProxyGet(
            makeReq(
                'http://localhost/api/training-pdf-proxy?url=https%3A%2F%2Facc.r2.cloudflarestorage.com%2Fsop.pdf',
                'bytes=0-6',
            ),
        );
        expect(r5.status).toBe(206);
        expect(r5.headers.get('Content-Range')).toBe('bytes 0-6/100');
        expect(r5.headers.get('Content-Length')).toBe('7');

        // Allowed localhost URL without Range header
        const r6 = await trainingPdfProxyGet(
            makeReq('http://localhost/api/training-pdf-proxy?url=http%3A%2F%2F127.0.0.1%3A9000%2Fsop.pdf'),
        );
        expect(r6.status).toBe(206);
    });

    it('calls quotaService.getMyQuota via apiClient', async () => {
        const spy = vi.spyOn(apiClient, 'get').mockResolvedValue({planCode: 'PRO'} as never);
        const res = await quotaService.getMyQuota();
        expect(res).toEqual({planCode: 'PRO'});
        expect(spy).toHaveBeenCalledWith(API_ROUTES.billing.subscription, {signal: undefined});
    });
});
