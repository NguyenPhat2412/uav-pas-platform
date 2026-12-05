// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {NextRequest} from 'next/server';

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode} & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/components/layout/AdminPage', () => ({
    AdminPage: ({children}: {children: React.ReactNode}) => <div data-testid="admin-page">{children}</div>,
}));

vi.mock('@/providers/I18nContext', () => ({
    notifyI18nCatalogUpdated: vi.fn(),
    useI18n: () => ({
        locale: 'en',
        t: (key: string, params?: Record<string, string | number>) => {
            if (key === 'admin.audit.weekdays') return 'Mon,Tue,Wed,Thu,Fri,Sat,Sun';
            return params ? `${key}:${Object.values(params).join(',')}` : key;
        },
        formatDate: (v: string) => v || '—',
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, username: 'admin', fullName: 'Admin', email: 'admin@uav.vn', role: 'ADMIN'},
        permissionsReady: true,
        can: () => true,
        hasRole: () => true,
    }),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {success: vi.fn(), error: vi.fn(), info: vi.fn()},
}));

vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: vi.fn(async () => true),
}));

import AdminTranslationsPanel from '@/components/settings/AdminTranslationsPanel';
import {AdminServicesPanel} from '@/components/catalog/AdminServicesPanel';
import {AdminSystemHealthPanel} from '@/components/settings/AdminSystemHealthPanel';
import {WebhookSubscriptions} from '@/components/webhook/WebhookSubscriptions';
import {AuditLogs} from '@/components/audit/AdminAuditLogs';
import AdminAlertCenterPage from '@/components/alerts/AdminAlertCenterPanel';
import {UserFormDrawer} from '@/components/user/UserFormDrawer';
import {GET as trainingPdfProxyGet} from '@/app/api/training-pdf-proxy/route';
import {toast} from '@/providers/ToastContext';

function jsonResp(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {'Content-Type': 'application/json'},
    });
}

function renderWithQuery(ui: React.ReactElement) {
    const qc = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: 0}, mutations: {retry: false}},
    });
    return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=test-xsrf';
    Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {writeText: vi.fn(async () => undefined)},
    });
    if (!HTMLDialogElement.prototype.showModal) {
        HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
            this.open = true;
        };
    }
    if (!HTMLDialogElement.prototype.close) {
        HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
            this.open = false;
        };
    }
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('AdminTranslationsPanel', () => {
    it('loads translations, filters, validates & saves new key, edits and deletes row', async () => {
        const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
            const url = String(input);
            const method = (init?.method ?? 'GET').toUpperCase();
            if (url.includes('/namespaces')) return jsonResp(['publicSite', 'admin']);
            if (method === 'PUT' || method === 'POST') return jsonResp({id: 2, translationKey: 'publicSite.hero.title'});
            if (method === 'DELETE') return new Response(null, {status: 204});
            return jsonResp({
                content: [
                    {
                        id: 1,
                        translationKey: 'publicSite.hero.cta',
                        namespace: 'publicSite',
                        description: 'CTA label',
                        vi: 'Bắt đầu',
                        en: 'Get started',
                        ja: '始める',
                    },
                ],
                totalElements: 25,
                totalPages: 2,
                number: 0,
                size: 20,
            });
        });

        renderWithQuery(<AdminTranslationsPanel />);

        await waitFor(() => {
            expect(screen.getByText('publicSite.hero.cta')).toBeTruthy();
        });

        // Search & namespace filter
        fireEvent.change(screen.getByPlaceholderText(/Tìm theo khóa/), {target: {value: 'hero'}});
        fireEvent.change(screen.getByLabelText('Phân vùng Namespace'), {target: {value: 'publicSite'}});

        // Open create editor, test invalid key (no dot), then valid save
        fireEvent.click(screen.getByRole('button', {name: /Thêm khóa dịch mới/}));
        fireEvent.change(document.getElementById('i18n-key')!, {target: {value: 'invalidkey'}});
        fireEvent.click(screen.getByRole('button', {name: /Lưu vào Database/}));
        expect(screen.getByText(/Khóa ngôn ngữ cần có định dạng phân cấp/)).toBeTruthy();

        fireEvent.change(document.getElementById('i18n-key')!, {target: {value: 'publicSite.hero.title'}});
        fireEvent.change(document.getElementById('i18n-ns')!, {target: {value: 'publicSite'}});
        fireEvent.change(document.getElementById('i18n-vi')!, {target: {value: 'Tiêu đề'}});
        fireEvent.change(document.getElementById('i18n-en')!, {target: {value: 'Title'}});
        fireEvent.change(document.getElementById('i18n-ja')!, {target: {value: 'タイトル'}});
        fireEvent.click(screen.getByRole('button', {name: /Lưu vào Database/}));

        await waitFor(() => {
            expect(toast.success).toHaveBeenCalled();
        });

        // Edit & delete row
        fireEvent.click(screen.getByRole('button', {name: 'Sửa'}));
        expect(screen.getByText(/Chỉnh sửa: publicSite\.hero\.cta/)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Đóng'}));

        fireEvent.click(screen.getByRole('button', {name: 'Xóa publicSite.hero.cta'}));
        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'DELETE')).toBe(true);
        });
    });
});

describe('AdminServicesPanel', () => {
    it('lists service offerings, toggles status, creates new service and edits existing service', async () => {
        const services = [
            {
                id: 1,
                code: 'LIDAR_SCAN',
                name: 'LiDAR Corridor Scan',
                description: 'High-density point cloud',
                defaultDurationMinutes: 90,
                active: true,
                sensors: ['LIDAR'],
                bestGsdCm: 1.5,
                maxAreaHectares: 50,
                maxWindMs: 10,
                onSiteHours: 2,
                deliveryHours: 24,
            },
            {
                id: 2,
                code: 'THERMAL_CHECK',
                name: 'Thermal Inspection',
                description: null,
                defaultDurationMinutes: 45,
                active: false,
                sensors: [],
            },
        ];

        const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(async (_input, init) => {
            const method = (init?.method ?? 'GET').toUpperCase();
            if (method === 'POST') return jsonResp({...services[0], id: 3, code: 'RGB_MAP', name: 'RGB Mapping'}, 201);
            if (method === 'PUT' || method === 'PATCH') return jsonResp({...services[0], active: false});
            return jsonResp(services);
        });

        renderWithQuery(<AdminServicesPanel />);

        await waitFor(() => {
            expect(screen.getByText('LiDAR Corridor Scan')).toBeTruthy();
        });

        // Search filter
        fireEvent.change(screen.getByPlaceholderText('admin.services.search'), {target: {value: 'NOPE'}});
        expect(screen.getByText('admin.services.empty')).toBeTruthy();
        fireEvent.change(screen.getByPlaceholderText('admin.services.search'), {target: {value: ''}});

        // Toggle active switch
        const switches = screen.getAllByRole('switch');
        fireEvent.click(switches[0]);
        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PATCH' || i?.method === 'PUT')).toBe(true);
        });

        // Open Add dialog, fill fields + sensor + spec, submit
        fireEvent.click(screen.getByRole('button', {name: /admin\.services\.add/}));
        fireEvent.change(screen.getByPlaceholderText('AREA_INSPECTION'), {target: {value: 'RGB_MAP'}});
        fireEvent.change(screen.getByLabelText(/admin\.services\.name/), {target: {value: 'RGB Mapping'}});
        fireEvent.change(screen.getByLabelText(/admin\.services\.description/), {target: {value: 'Orthomosaic'}});
        fireEvent.change(screen.getByLabelText(/admin\.services\.duration/), {target: {value: '60'}});

        const checkboxes = screen.getAllByRole('checkbox');
        fireEvent.click(checkboxes[0]);

        const specInputs = screen.getAllByPlaceholderText('admin.services.spec.notCommitted');
        fireEvent.change(specInputs[0], {target: {value: '2.0'}});

        fireEvent.click(screen.getByRole('button', {name: 'admin.services.save'}));
        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'POST')).toBe(true);
        });

        // Open Edit dialog & save
        fireEvent.click(screen.getByRole('button', {name: 'admin.services.edit:LiDAR Corridor Scan'}));
        fireEvent.click(screen.getByRole('button', {name: 'admin.services.save'}));
        await waitFor(() => {
            expect(toast.success).toHaveBeenCalled();
        });
    });
});

describe('AdminSystemHealthPanel', () => {
    it('renders health components, warning details, runtime heap/load and triggers refresh', async () => {
        const fetchMock = vi.spyOn(global, 'fetch').mockResolvedValue(
            jsonResp({
                status: 'DEGRADED',
                checkedAt: '2026-06-15T10:00:00Z',
                components: [
                    {key: 'database', status: 'UP', latencyMs: 4, details: {connections: 12}},
                    {key: 'webhooks', status: 'DEGRADED', latencyMs: 18, details: {failed24h: 3}},
                    {key: 'financialOutbox', status: 'DOWN', latencyMs: null, details: {stuck: 2}},
                    {key: 'storage', status: 'UNKNOWN', latencyMs: null, details: {}},
                ],
                runtime: {
                    uptimeSeconds: 180000,
                    heapUsedMb: 900,
                    heapMaxMb: 1000,
                    systemLoad: 1.4,
                    processors: 4,
                    javaVersion: '21.0.3',
                },
            }),
        );

        renderWithQuery(<AdminSystemHealthPanel />);

        await waitFor(() => {
            expect(screen.getByText('admin.health.overall.DEGRADED')).toBeTruthy();
            expect(screen.getByText('900 / 1000 MB')).toBeTruthy();
            expect(screen.getByText('1.4 / 4 CPU')).toBeTruthy();
        });

        fireEvent.click(screen.getByRole('button', {name: /admin\.health\.refresh/}));
        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });
    });
});

describe('WebhookSubscriptions', () => {
    it('renders subscriptions, toggles, rotates secret, deletes and creates a new webhook', async () => {
        const onChanged = vi.fn();
        const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
            const url = String(input);
            const method = (init?.method ?? 'GET').toUpperCase();
            if (url.includes('/rotate') && method === 'POST') return jsonResp({secretKey: 'whsec_rotated_999'});
            if (method === 'DELETE') return new Response(null, {status: 204});
            if (method === 'POST') return jsonResp({id: 2, name: 'ERP Hook'}, 201);
            return jsonResp({id: 1, isActive: false});
        });

        const {rerender} = renderWithQuery(<WebhookSubscriptions items={[]} onChanged={onChanged} />);
        expect(screen.getByText('admin.webhooks.noSubscriptions')).toBeTruthy();

        rerender(
            <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}})}>
                <WebhookSubscriptions
                    items={[
                        {
                            id: 1,
                            name: 'Billing Hook',
                            targetUrl: 'https://hooks.example.com/uav',
                            secretKey: 'whsec_****1234',
                            eventsSubscribed: 'MISSION_COMPLETED, INVOICE_PAID',
                            isActive: true,
                        },
                    ]}
                    onChanged={onChanged}
                />
            </QueryClientProvider>,
        );

        // Toggle active, wait to settle, then rotate secret (opens secret dialog), then delete
        fireEvent.click(screen.getByRole('switch'));
        await waitFor(() => {
            expect(onChanged).toHaveBeenCalledTimes(1);
        });
        fireEvent.click(screen.getByRole('button', {name: 'adminCommerce.webhooks.rotate:Billing Hook'}));
        await waitFor(() => {
            expect(screen.getByDisplayValue('whsec_rotated_999')).toBeTruthy();
        });
        fireEvent.click(screen.getByRole('button', {name: /adminCommerce\.webhooks\.secret\.copy/}));
        fireEvent.click(screen.getByRole('button', {name: 'adminCommerce.webhooks.secret.done'}));

        await waitFor(() => {
            expect(screen.queryByDisplayValue('whsec_rotated_999')).toBeNull();
        });
        fireEvent.click(screen.getByRole('button', {name: 'admin.webhooks.crud.delete:Billing Hook'}));
        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'DELETE')).toBe(true);
        });

        // Open CreateDialog, fill name & URL, regenerate & copy secret, toggle checkbox, submit
        fireEvent.click(screen.getByRole('button', {name: /admin\.webhooks\.crud\.add/}));
        fireEvent.change(screen.getByLabelText(/admin\.webhooks\.crud\.name/), {target: {value: 'ERP Hook'}});
        fireEvent.change(screen.getByLabelText(/admin\.webhooks\.crud\.url/), {target: {value: 'https://erp.example.com/hook'}});
        fireEvent.click(screen.getByRole('button', {name: /admin\.webhooks\.crud\.regenerate/}));
        fireEvent.click(screen.getByRole('button', {name: 'adminCommerce.webhooks.secret.copy'}));
        const checkboxes = screen.getAllByRole('checkbox');
        if (checkboxes.length > 0 && !(checkboxes[0] as HTMLInputElement).checked) {
            fireEvent.click(checkboxes[0]);
        }
        fireEvent.click(screen.getByRole('button', {name: 'admin.webhooks.crud.submit'}));

        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([u, i]) => !String(u).includes('/rotate') && i?.method === 'POST')).toBe(true);
        });
    });
});

describe('AuditLogs, AdminAlertCenterPage, UserFormDrawer & training-pdf-proxy', () => {
    it('renders AuditLogs with heatmap, filters, reset and pagination', async () => {
        vi.spyOn(global, 'fetch').mockImplementation(async input => {
            const url = String(input);
            if (url.includes('/analytics')) {
                return jsonResp({
                    auditHeatmap: Array.from({length: 7}, () => Array.from({length: 24}, () => 1)),
                });
            }
            return jsonResp({
                content: [
                    {
                        id: 1,
                        actorUsername: 'admin',
                        action: 'UPDATE',
                        entityType: 'UAV',
                        entityId: '101',
                        details: '{"status":"AVAILABLE"}',
                        createdAt: '2026-06-15T10:00:00Z',
                    },
                ],
                totalElements: 40,
                totalPages: 2,
                number: 0,
                size: 25,
            });
        });

        renderWithQuery(<AuditLogs />);

        await waitFor(() => {
            expect(screen.getByText('admin')).toBeTruthy();
            expect(screen.getByText('admin.audit.heatmapTitle')).toBeTruthy();
        });

        fireEvent.change(screen.getByPlaceholderText('admin.audit.filter.actorPlaceholder'), {target: {value: 'admin'}});
        fireEvent.click(screen.getByRole('button', {name: 'admin.audit.filter.apply'}));
        fireEvent.click(screen.getByRole('button', {name: 'admin.audit.filter.reset'}));
    });

    it('renders AdminAlertCenterPage with severity/source filters and refresh', async () => {
        const fetchMock = vi.spyOn(global, 'fetch').mockResolvedValue(
            jsonResp({
                critical: 1,
                warning: 1,
                info: 0,
                generatedAt: '2026-06-15T10:00:00Z',
                items: [
                    {
                        id: 'a1',
                        severity: 'CRITICAL',
                        source: 'QUOTA',
                        code: 'QUOTA_EXCEEDED',
                        params: {},
                        href: '/admin/billing',
                        since: '2026-06-15T09:00:00Z',
                    },
                    {
                        id: 'a2',
                        severity: 'WARNING',
                        source: 'WEBHOOK',
                        code: 'WEBHOOK_FAILING',
                        params: {},
                        href: '/admin/webhooks',
                        since: null,
                    },
                ],
            }),
        );

        renderWithQuery(<AdminAlertCenterPage />);

        await waitFor(() => {
            expect(screen.getAllByText('adminPlatform.alerts.open').length).toBe(2);
        });

        fireEvent.click(screen.getByRole('button', {name: /adminPlatform\.alerts\.refresh/}));
        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });
    });

    it('submits UserFormDrawer and invokes onCreated & onClose', async () => {
        const onClose = vi.fn();
        const onCreated = vi.fn();
        vi.spyOn(global, 'fetch').mockResolvedValueOnce(jsonResp({id: 55, username: 'new_pilot'}, 201));

        renderWithQuery(<UserFormDrawer onClose={onClose} onCreated={onCreated} />);

        fireEvent.change(document.getElementById('create-user-username')!, {target: {value: 'new_pilot'}});
        fireEvent.change(document.getElementById('create-user-fullname')!, {target: {value: 'New Pilot'}});
        fireEvent.change(document.getElementById('create-user-email')!, {target: {value: 'pilot@uav.vn'}});
        fireEvent.change(document.getElementById('create-user-phone')!, {target: {value: '0901234567'}});
        fireEvent.change(document.getElementById('create-user-role')!, {target: {value: 'OPERATOR'}});
        fireEvent.change(document.getElementById('create-user-password')!, {target: {value: 'StrongPass1!'}});
        fireEvent.change(document.getElementById('create-user-confirm')!, {target: {value: 'StrongPass1!'}});

        fireEvent.click(screen.getByRole('button', {name: 'admin.users.create.submit'}));
        await waitFor(() => {
            expect(onCreated).toHaveBeenCalledWith('new_pilot');
        });

        fireEvent.mouseDown(screen.getByRole('presentation'));
        expect(onClose).toHaveBeenCalled();
    });

    it('validates allowed URLs and streams Range responses in training-pdf-proxy GET', async () => {
        const makeReq = (urlParam?: string, range?: string) =>
            ({
                nextUrl: new URL(urlParam ? `http://localhost/api/training-pdf-proxy?url=${encodeURIComponent(urlParam)}` : 'http://localhost/api/training-pdf-proxy'),
                headers: new Headers(range ? {range} : {}),
            }) as unknown as NextRequest;

        // Invalid / blocked URLs -> 400
        expect((await trainingPdfProxyGet(makeReq())).status).toBe(400);
        expect((await trainingPdfProxyGet(makeReq('not-a-url'))).status).toBe(400);
        expect((await trainingPdfProxyGet(makeReq('https://user:pass@bucket.r2.cloudflarestorage.com/a.pdf'))).status).toBe(400);
        expect((await trainingPdfProxyGet(makeReq('https://evil.example.com/a.pdf'))).status).toBe(400);

        // Allowed R2 URL with Range header -> 206 streamed
        vi.spyOn(global, 'fetch').mockResolvedValueOnce(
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
        const r2Res = await trainingPdfProxyGet(makeReq('https://acct.r2.cloudflarestorage.com/sop.pdf', 'bytes=0-6'));
        expect(r2Res.status).toBe(206);
        expect(r2Res.headers.get('Content-Range')).toBe('bytes 0-6/100');
        expect(r2Res.headers.get('Content-Length')).toBe('7');

        // Allowed localhost URL without content-type -> falls back to application/pdf
        vi.spyOn(global, 'fetch').mockResolvedValueOnce(new Response(null, {status: 200}));
        const localRes = await trainingPdfProxyGet(makeReq('http://localhost:9000/test.pdf'));
        expect(localRes.status).toBe(200);
        expect(localRes.headers.get('Content-Type')).toBe('application/pdf');
    });
});
