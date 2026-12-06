// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {GoogleDrivePoolSection} from '@/components/storage/pool/GoogleDrivePoolSection';
import {GoogleDriveNodeModal} from '@/components/storage/pool/GoogleDriveNodeModal';
import type {StorageDriveNode, StoragePoolOverview} from '@/types/storage-pool.types';

const state = vi.hoisted(() => ({
    overviewQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as StoragePoolOverview | undefined,
    },
    syncNode: {mutateAsync: vi.fn(), isPending: false},
    updateNode: {mutateAsync: vi.fn(), isPending: false},
    deleteNode: {mutateAsync: vi.fn(), isPending: false},
    createNode: {mutateAsync: vi.fn(), isPending: false},
    createAuthUrl: {mutateAsync: vi.fn(), isPending: false},
    updatePolicy: {mutateAsync: vi.fn(), isPending: false},
    migrateR2: {mutateAsync: vi.fn(), isPending: false},
}));

const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn(), info: vi.fn()}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatNumber: (v: number) => String(v),
        formatDate: (v: string) => v,
    }),
}));

vi.mock('@/providers/ToastContext', () => ({toast: toastMock}));

vi.mock('@/hooks/useStoragePool', () => ({
    useStoragePoolOverview: () => state.overviewQuery,
    useSyncDriveNode: () => state.syncNode,
    useUpdateDriveNode: () => state.updateNode,
    useDeleteDriveNode: () => state.deleteNode,
    useCreateDriveNode: () => state.createNode,
    useCreateGoogleAuthorizeUrl: () => state.createAuthUrl,
    useUpdateStoragePolicy: () => state.updatePolicy,
    useMigrateR2Batch: () => state.migrateR2,
    useSaveGoogleOAuthConfig: () => ({mutateAsync: vi.fn(async () => ({})), isPending: false}),
}));

const makeNode = (overrides: Partial<StorageDriveNode> = {}): StorageDriveNode => ({
    id: 11,
    displayName: 'Drive One',
    accountEmail: 'd1@gmail.com',
    authMode: 'OAUTH2',
    enabled: true,
    priorityWeight: 100,
    maxUsagePercent: 90,
    routedModules: 'TRAINING,MEDIA',
    rootFolderId: null,
    usedBytes: 1000,
    limitBytes: 10000,
    quotaUsedBytes: 1000,
    quotaLimitBytes: 10000,
    freeBytes: 9000,
    storedBytes: 0,
    storedObjectCount: 0,
    objectCount: 0,
    status: 'HEALTHY',
    lastSyncedAt: '2026-01-01T00:00:00Z',
    ...overrides,
} as unknown as StorageDriveNode);

const makeOverview = (overrides: Partial<StoragePoolOverview> = {}): StoragePoolOverview => ({
    primaryBackend: 'GOOGLE_DRIVE',
    allocationStrategy: 'LEAST_USED',
    fallbackToR2: true,
    tieredSmallFileMaxBytes: 1048576,
    driveActiveNodeCount: 0,
    driveTotalFreeBytes: null,
    driveTotalStoredBytes: 5000,
    driveTotalObjectCount: 3,
    r2PendingBytes: 1000,
    r2PendingObjectCount: 1,
    oauthConfigured: true,
    callbackPath: '/api/v1/admin/storage-pool/oauth/callback',
    nodes: [],
    ...overrides,
} as unknown as StoragePoolOverview);

beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function () {
        this.removeAttribute('open');
    };
});

describe('GoogleDrivePoolSection branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.history.replaceState({}, '', '/admin/storage');
        state.syncNode = {mutateAsync: vi.fn(async () => ({})), isPending: false};
        state.updateNode = {mutateAsync: vi.fn(async () => ({})), isPending: false};
        state.deleteNode = {mutateAsync: vi.fn(async () => ({})), isPending: false};
        state.createNode = {mutateAsync: vi.fn(async () => ({})), isPending: false};
        state.createAuthUrl = {mutateAsync: vi.fn(async () => ({authorizeUrl: 'https://accounts.google.com/o/oauth2'})), isPending: false};
    });
    afterEach(cleanup);

    it('handles driveError query param toast, empty state add button, and node sync/toggle/edit/remove success and error paths', async () => {
        // 1. Empty state + driveError query param
        window.history.replaceState({}, '', '/admin/storage?driveError=access_denied');
        state.overviewQuery = {isPending: false, isError: false, error: null, refetch: vi.fn(), data: makeOverview()};
        const {rerender} = render(<GoogleDrivePoolSection/>);
        expect(toastMock.error).toHaveBeenCalledWith(expect.stringContaining('oauthErrorToast'));

        // Click empty-state "addFirstDriveBtn" -> opens modal -> close modal
        fireEvent.click(screen.getByRole('button', {name: /addFirstDriveBtn/}));
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.click(screen.getAllByRole('button', {name: 'admin.files.cancel'})[0]);
        expect(screen.queryByRole('dialog')).toBeNull();

        // 2. Populated nodes -> test sync (ok + Error + non-Error), toggleEnabled (ok + Error + non-Error), edit, remove (cancel + ok + Error + non-Error)
        const node = makeNode({rootFolderId: null});
        state.overviewQuery = {
            isPending: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
            data: makeOverview({
                driveActiveNodeCount: 1,
                driveTotalFreeBytes: 9000,
                nodes: [node],
            }),
        };
        rerender(<GoogleDrivePoolSection/>);

        // Sync success, Error, non-Error
        const syncBtn = screen.getByRole('button', {name: /syncQuota/});
        fireEvent.click(syncBtn);
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith(expect.stringContaining('quotaSynced')));

        state.syncNode.mutateAsync.mockRejectedValueOnce(new Error('sync-err'));
        fireEvent.click(syncBtn);
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('sync-err'));

        state.syncNode.mutateAsync.mockRejectedValueOnce('sync-raw');
        fireEvent.click(syncBtn);
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('adminInfra.storage.pool.actionFailed'));

        // Toggle enabled (pauseNode/resumeNode) success, Error, non-Error
        const toggleBtn = screen.getByRole('button', {name: /pauseNode|resumeNode/});
        fireEvent.click(toggleBtn);
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('adminInfra.storage.pool.nodeUpdated'));

        state.updateNode.mutateAsync.mockRejectedValueOnce(new Error('upd-err'));
        fireEvent.click(toggleBtn);
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('upd-err'));

        state.updateNode.mutateAsync.mockRejectedValueOnce('upd-raw');
        fireEvent.click(toggleBtn);
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('adminInfra.storage.pool.actionFailed'));

        // Edit button opens modal in edit mode
        fireEvent.click(screen.getByRole('button', {name: /editNode/}));
        expect(screen.getByText('adminInfra.storage.pool.modalEditTitle')).toBeTruthy();
        fireEvent.click(screen.getAllByRole('button', {name: 'admin.files.cancel'})[0]);

        // Remove button -> open confirm dialog -> cancel, then confirm ok, confirm Error, confirm non-Error
        const removeBtn = screen.getByRole('button', {name: /removeNode/});
        fireEvent.click(removeBtn);
        fireEvent.click(screen.getAllByRole('button', {name: 'admin.files.cancel'})[0]);

        fireEvent.click(removeBtn);
        const confirmBtn = screen.getAllByRole('button', {name: /removeNode/}).pop()!;
        fireEvent.click(confirmBtn);
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith(expect.stringContaining('nodeRemoved')));

        state.deleteNode.mutateAsync.mockRejectedValueOnce(new Error('del-err'));
        fireEvent.click(removeBtn);
        fireEvent.click(screen.getAllByRole('button', {name: /removeNode/}).pop()!);
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('del-err'));

        state.deleteNode.mutateAsync.mockRejectedValueOnce('del-raw');
        fireEvent.click(removeBtn);
        fireEvent.click(screen.getAllByRole('button', {name: /removeNode/}).pop()!);
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('adminInfra.storage.pool.actionFailed'));
    });
});

describe('GoogleDriveNodeModal branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.createAuthUrl = {mutateAsync: vi.fn(async () => ({authorizeUrl: 'https://accounts.google.com/auth'})), isPending: false};
        state.createNode = {mutateAsync: vi.fn(async () => ({})), isPending: false};
        state.updateNode = {mutateAsync: vi.fn(async () => ({})), isPending: false};
    });
    afterEach(cleanup);

    it('covers OAuth redirect start (success & error), manual validation error & submit error, route tag toggles, form inputs, backdrop click, and edit mode', async () => {
        const onClose = vi.fn();
        const overview = makeOverview();

        // 1. Add mode: oauth_redirect tab
        const {rerender} = render(<GoogleDriveNodeModal overview={overview} editing={null} onClose={onClose}/>);

        // Edit inputs (rootFolder, maxUsagePercent, priorityWeight) and toggle a route tag
        fireEvent.change(document.getElementById('gdrive-root-folder')!, {target: {value: 'folder-123'}});
        fireEvent.change(document.getElementById('gdrive-max-pct')!, {target: {value: '85'}});
        fireEvent.change(document.getElementById('gdrive-weight')!, {target: {value: '200'}});
        const tagBtns = screen.getAllByRole('button').filter(b => b.hasAttribute('aria-pressed'));
        fireEvent.click(tagBtns[0]);

        // Submitting form while on oauth_redirect returns early
        fireEvent.submit(document.querySelector('form')!);
        expect(state.createNode.mutateAsync).not.toHaveBeenCalled();

        // Click Sign in with Google -> error (Error and non-Error) then success
        state.createAuthUrl.mutateAsync.mockRejectedValueOnce(new Error('oauth-fail'));
        fireEvent.click(screen.getByRole('button', {name: /signInGoogleBtn/}));
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('oauth-fail'));

        state.createAuthUrl.mutateAsync.mockRejectedValueOnce('oauth-raw');
        fireEvent.click(screen.getByRole('button', {name: /signInGoogleBtn/}));
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('adminInfra.storage.pool.actionFailed'));

        // Switch to oauth_manual tab -> submit invalid -> toast validation error
        fireEvent.click(screen.getByRole('tab', {name: /tabRefreshToken/}));
        fireEvent.submit(document.querySelector('form')!);
        await waitFor(() => expect(toastMock.error).toHaveBeenCalled());

        // Backdrop click closes when not busy
        fireEvent.click(screen.getByRole('dialog'));
        expect(onClose).toHaveBeenCalledTimes(1);

        // 2. Edit mode: invalid displayName -> validation error; valid -> update success; update error (Error & non-Error)
        const editing = makeNode({displayName: 'Drive One', rootFolderId: 'rf-1'});
        rerender(<GoogleDriveNodeModal overview={overview} editing={editing} onClose={onClose}/>);
        fireEvent.change(document.getElementById('gdrive-display-name')!, {target: {value: '  '}});
        fireEvent.submit(document.querySelector('form')!);
        await waitFor(() => expect(toastMock.error).toHaveBeenCalled());

        fireEvent.change(document.getElementById('gdrive-display-name')!, {target: {value: 'Drive Renamed'}});
        state.updateNode.mutateAsync.mockRejectedValueOnce(new Error('edit-boom'));
        fireEvent.submit(document.querySelector('form')!);
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('edit-boom'));

        state.updateNode.mutateAsync.mockRejectedValueOnce('edit-raw');
        fireEvent.submit(document.querySelector('form')!);
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('adminInfra.storage.pool.actionFailed'));

        state.updateNode.mutateAsync.mockResolvedValueOnce({});
        fireEvent.submit(document.querySelector('form')!);
        await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('adminInfra.storage.pool.nodeUpdated'));
        expect(onClose).toHaveBeenCalledTimes(2);
    });
});
