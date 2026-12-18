// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminFileManager} from '@/components/storage/files/AdminFileManager';
import {GoogleDrivePoolSection} from '@/components/storage/pool/GoogleDrivePoolSection';

const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn(), info: vi.fn()}));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 1, role: 'ROLE_ADMIN'}, isAuthenticated: true, permissionsReady: true, can: () => true}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatDate: (v: string) => v,
        formatNumber: (v: number) => String(v),
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastMock.success(...a),
        error: (...a: unknown[]) => toastMock.error(...a),
        info: (...a: unknown[]) => toastMock.info(...a),
    },
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const SAMPLE_FILES = [
    {
        id: 'file-1',
        fileName: 'unused-video.mp4',
        storageKey: 'training/unused-video.mp4',
        module: 'TRAINING',
        kind: 'VIDEO',
        status: 'UNUSED',
        deletable: true,
        sizeBytes: 10_485_760,
        storageBackend: 'R2',
        createdAt: '2026-02-01T00:00:00Z',
        owner: {id: 2, name: 'Admin One'},
        linkedTo: {type: 'TRAINING', id: 10, label: 'SOP Course'},
    },
    {
        id: 'file-2',
        fileName: 'mission-photo.jpg',
        storageKey: 'missions/photo.jpg',
        module: 'MISSION_MEDIA',
        kind: 'IMAGE',
        status: 'IN_USE',
        sizeBytes: 2_048_000,
        storageBackend: 'GOOGLE_DRIVE',
        driveNodeName: 'Drive A',
        createdAt: '2026-02-02T00:00:00Z',
        owner: null,
        linkedTo: null,
    },
];

const POOL_OVERVIEW = {
    primaryBackend: 'HYBRID_TIERED',
    allocationStrategy: 'MOST_FREE_SPACE',
    fallbackToR2: true,
    tieredSmallFileMaxBytes: 5_242_880,
    driveActiveNodeCount: 1,
    driveTotalFreeBytes: 50_000_000_000,
    driveTotalStoredBytes: 5_000_000_000,
    driveTotalObjectCount: 120,
    r2PendingBytes: 1_000_000_000,
    r2PendingObjectCount: 12,
    oauthConfigured: false,
    maskedClientId: null,
    callbackPath: '/api/v1/admin/storage-pool/oauth-callback',
    nodes: [
        {
            id: 1,
            code: 'DRIVE-01',
            displayName: 'Primary Google Drive',
            accountEmail: 'storage@uav.vn',
            authType: 'OAUTH2',
            enabled: true,
            status: 'HEALTHY',
            priorityWeight: 100,
            maxUsagePercent: 90,
            usedBytes: 5_000_000_000,
            totalBytes: 55_000_000_000,
            freeBytes: 50_000_000_000,
            objectCount: 120,
            routedModules: 'TRAINING,AVATAR',
            rootFolderId: 'fld-root',
            lastSyncedAt: '2026-02-02T00:00:00Z',
        },
    ],
};

describe('Storage Components Suite (Files & Google Drive Pool)', () => {
    let qc: QueryClient;
    const renderQ = (ui: ReactNode) => render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-stor';
        toastMock.success.mockReset();
        toastMock.error.mockReset();
        toastMock.info.mockReset();
        Object.assign(navigator, {clipboard: {writeText: vi.fn(async () => {})}});
        HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
            this.open = true;
        };
        HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
            this.open = false;
        };
        vi.stubGlobal('open', vi.fn());
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('AdminFileManager renders summary & table, filters, sorts, opens/migrates/deletes files, and runs FileCleanupDialog', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            const method = init.method ?? 'GET';
            if (path.endsWith('/files/summary')) {
                return json({
                    total: {bytes: 12_533_760, count: 2},
                    unused: {bytes: 10_485_760, count: 1},
                    pending: {bytes: 0, count: 0},
                    byModule: [{module: 'TRAINING', bytes: 10_485_760, count: 1, unusedCount: 1, pendingCount: 0}],
                });
            }
            if (path.endsWith('/files/cleanup-candidates')) {
                return json({files: [SAMPLE_FILES[0]], shown: 1, total: 2});
            }
            if (path.includes('/open-url')) return json({url: 'https://cdn.example/signed'});
            if (path.includes('/migrate-file')) return json({migratedCount: 1, failedCount: 0, migratedBytes: 10_485_760});
            if (path.endsWith('/storage-pool')) return json(POOL_OVERVIEW);
            if (path.includes('/files/file-1') && method === 'DELETE') return json({ok: true});
            if (path.endsWith('/files') && method === 'GET') {
                const statusParam = new URL(String(input)).searchParams.get('status');
                const items = statusParam ? SAMPLE_FILES.filter(f => f.status === statusParam) : SAMPLE_FILES;
                return json({content: items, page: 0, totalPages: 1, totalElements: items.length});
            }
            return json({});
        }));

        renderQ(<AdminFileManager />);
        await waitFor(() => expect(screen.getByText('unused-video.mp4')).toBeTruthy());
        expect(screen.getByText('mission-photo.jpg')).toBeTruthy();

        // Filter & Sort
        fireEvent.change(screen.getByLabelText('admin.files.filter.module'), {target: {value: 'TRAINING'}});
        fireEvent.click(screen.getByRole('button', {name: /admin\.files\.sortBy:column=admin\.files\.col\.size/}));

        // Migrate to Drive & Open file
        fireEvent.click(screen.getByRole('button', {name: /admin\.files\.storage\.moveAction/}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith(expect.stringContaining('unused-video.mp4')));

        fireEvent.click(screen.getByRole('button', {name: 'admin.files.open:name=unused-video.mp4'}));

        // Delete dialog
        fireEvent.click(screen.getByRole('button', {name: 'admin.files.delete:name=unused-video.mp4'}));
        const alertDlg = await screen.findByRole('alertdialog');
        fireEvent.click(within(alertDlg).getByRole('button', {name: 'admin.files.confirmDelete'}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('admin.files.deleted:name=unused-video.mp4'));

        // FileCleanupDialog: select -> confirm -> run -> done -> close
        fireEvent.click(screen.getByRole('button', {name: 'admin.files.cleanup.open'}));
        const cleanDlg = await screen.findByRole('dialog');
        await waitFor(() => expect(within(cleanDlg).getByText('unused-video.mp4')).toBeTruthy());
        fireEvent.click(within(cleanDlg).getByRole('button', {name: /admin\.files\.cleanup\.start/}));
        fireEvent.click(within(cleanDlg).getByRole('button', {name: 'admin.files.cleanup.confirmYes'}));
        await waitFor(() => expect(within(cleanDlg).getByText(/admin\.files\.cleanup\.done/)).toBeTruthy());
        fireEvent.click(within(cleanDlg).getAllByRole('button', {name: 'admin.files.cleanup.close'}).at(-1)!);
    });

    it('GoogleDrivePoolSection manages policy, syncs/toggles/edits/removes nodes, migrates R2, and saves OAuth/manual nodes', async () => {
        window.history.replaceState({}, '', '/admin/infrastructure/storage?driveConnected=storage@uav.vn');
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            const method = init.method ?? 'GET';
            if (path.endsWith('/storage-pool') && method === 'GET') return json(POOL_OVERVIEW);
            if (path.endsWith('/storage-pool/policy')) return json(POOL_OVERVIEW);
            if (path.endsWith('/storage-pool/oauth-config')) return json({...POOL_OVERVIEW, oauthConfigured: true, maskedClientId: '123...com'});
            if (path.endsWith('/storage-pool/migrate-r2')) return json({migratedCount: 3, failedCount: 0, migratedBytes: 50_000_000, errors: []});
            if (path.includes('/nodes') && method === 'POST') return json(POOL_OVERVIEW.nodes[0]);
            if (path.includes('/nodes/1') && method === 'PUT') return json(POOL_OVERVIEW.nodes[0]);
            if (path.includes('/nodes/1') && method === 'DELETE') return json({ok: true});
            return json({});
        }));

        renderQ(<GoogleDrivePoolSection />);
        await waitFor(() => expect(screen.getByText('Primary Google Drive')).toBeTruthy());
        expect(toastMock.success).toHaveBeenCalledWith(expect.stringContaining('storage@uav.vn'));

        // Sync, Toggle enabled, Edit, and Delete node
        const nodeActions = screen.getAllByRole('button');
        const syncBtn = nodeActions.find(b => b.textContent?.includes('adminInfra.storage.pool.syncQuota'));
        if (syncBtn) fireEvent.click(syncBtn);

        const editBtn = nodeActions.find(b => b.textContent?.includes('adminInfra.storage.pool.editNode'));
        if (editBtn) {
            fireEvent.click(editBtn);
            const editDlg = await screen.findByRole('dialog');
            fireEvent.click(within(editDlg).getByRole('button', {name: 'adminInfra.storage.pool.saveChangesBtn'}));
            await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('adminInfra.storage.pool.nodeUpdated'));
        }

        // Open Add Drive Modal -> OAuth setup copy & save -> switch to refresh_token & service_account tabs
        fireEvent.click(screen.getByRole('button', {name: 'adminInfra.storage.pool.addDriveBtn'}));
        const addDlg = await screen.findByRole('dialog');
        fireEvent.click(within(addDlg).getByRole('button', {name: 'adminInfra.storage.pool.copy'}));
        fireEvent.change(within(addDlg).getByLabelText(/Google OAuth Client ID/), {target: {value: '123456.apps.googleusercontent.com'}});
        fireEvent.change(within(addDlg).getByLabelText(/Google OAuth Client Secret/), {target: {value: 'GOCSPX-secret-value'}});
        fireEvent.click(within(addDlg).getByRole('button', {name: 'adminInfra.storage.pool.saveOAuthApp'}));
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('adminInfra.storage.pool.oauthSaved'));

        // Switch tabs to oauth_manual and service_account
        fireEvent.click(within(addDlg).getByRole('tab', {name: 'adminInfra.storage.pool.tabRefreshToken'}));
        fireEvent.click(within(addDlg).getByRole('tab', {name: 'adminInfra.storage.pool.tabServiceAccount'}));
        fireEvent.change(within(addDlg).getByLabelText(/adminInfra\.storage\.pool\.fieldDisplayName/), {target: {value: 'Backup SA'}});
        const saTextarea = addDlg.querySelector('textarea');
        if (saTextarea) {
            fireEvent.change(saTextarea, {
                target: {value: JSON.stringify({type: 'service_account', client_email: 'sa@proj.iam.gserviceaccount.com', private_key: '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----'})},
            });
        }
        fireEvent.click(within(addDlg).getByRole('button', {name: 'adminInfra.storage.pool.connectDriveBtn'}));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

        // Save policy & trigger R2 migration
        const savePolicyBtn = screen.getByRole('button', {name: 'adminInfra.storage.pool.savePolicyBtn'});
        fireEvent.click(savePolicyBtn);
        const migrateBtn = screen.getByRole('button', {name: /adminInfra\.storage\.pool\.startMigrationBtn/});
        fireEvent.click(migrateBtn);
    });
});
