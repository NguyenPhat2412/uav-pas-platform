// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useAdminOtpTokens,
    useBackupStatus,
    useClearOtpRateLimitSupport,
    useDatabaseStatus,
    useDeploymentInfo,
    useEmailStatus,
    useInvalidateOtpToken,
    useMailOtpSettings,
    useSendResetOtpSupport,
    useSendTestEmail,
    useStorageStatus,
    useUpdateMailOtpSettings,
} from '@/hooks/useInfrastructure';
import {
    useCreateDriveNode,
    useCreateGoogleAuthorizeUrl,
    useDeleteDriveNode,
    useMigrateR2Batch,
    useMigrateSingleFile,
    useSaveGoogleOAuthConfig,
    useStoragePoolOverview,
    useSyncDriveNode,
    useUpdateDriveNode,
    useUpdateStoragePolicy,
} from '@/hooks/useStoragePool';
import {
    useCleanupCandidates,
    useDeleteFile,
    useFileList,
    useFileSummary,
    useOpenStoredFile,
    useRefreshFiles,
    useRemoveFile,
} from '@/hooks/useAdminFiles';
import type {StoredFile} from '@/types/files.types';

const authState = vi.hoisted(() => ({
    user: {id: 1, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['USER_PERMISSION_MANAGE']),
}));

const toastErrorMock = vi.hoisted(() => vi.fn());

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {error: (...args: unknown[]) => toastErrorMock(...args)},
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('useInfrastructure, useStoragePool, and useAdminFiles hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        authState.user = {id: 1, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['USER_PERMISSION_MANAGE']);
        toastErrorMock.mockReset();
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-infra';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('gates infrastructure and OTP support queries on USER_PERMISSION_MANAGE and runs OTP/mail mutations', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({ok: true, content: [], totalElements: 0})));

        authState.allowed = new Set();
        const blocked = renderHook(() => useDeploymentInfo(), {wrapper});
        const blockedOtp = renderHook(() => useAdminOtpTokens(0, {}), {wrapper});
        expect(blocked.result.current.fetchStatus).toBe('idle');
        expect(blockedOtp.result.current.fetchStatus).toBe('idle');
        blocked.unmount();
        blockedOtp.unmount();

        authState.allowed = new Set(['USER_PERMISSION_MANAGE']);
        const dep = renderHook(() => useDeploymentInfo(), {wrapper});
        const backups = renderHook(() => useBackupStatus(false), {wrapper});
        const storage = renderHook(() => useStorageStatus(), {wrapper});
        const db = renderHook(() => useDatabaseStatus(), {wrapper});
        const email = renderHook(() => useEmailStatus(), {wrapper});
        const mailOtp = renderHook(() => useMailOtpSettings(), {wrapper});
        const otpTokens = renderHook(() => useAdminOtpTokens(0, {email: 'a@b.com'}), {wrapper});

        await waitFor(() => {
            expect(dep.result.current.isSuccess).toBe(true);
            expect(backups.result.current.isSuccess).toBe(true);
            expect(storage.result.current.isSuccess).toBe(true);
            expect(db.result.current.isSuccess).toBe(true);
            expect(email.result.current.isSuccess).toBe(true);
            expect(mailOtp.result.current.isSuccess).toBe(true);
            expect(otpTokens.result.current.isSuccess).toBe(true);
        });

        const testEmail = renderHook(() => useSendTestEmail(), {wrapper});
        const updMail = renderHook(() => useUpdateMailOtpSettings(), {wrapper});
        const invOtp = renderHook(() => useInvalidateOtpToken(), {wrapper});
        const sendReset = renderHook(() => useSendResetOtpSupport(), {wrapper});
        const clearLimit = renderHook(() => useClearOtpRateLimitSupport(), {wrapper});

        await act(async () => {
            await testEmail.result.current.mutateAsync();
            await updMail.result.current.mutateAsync({otpTtlMinutes: 10} as never);
            await invOtp.result.current.mutateAsync(7);
            await sendReset.result.current.mutateAsync('user@example.com');
            await clearLimit.result.current.mutateAsync('user@example.com');
        });
        await waitFor(() => expect(clearLimit.result.current.isSuccess).toBe(true));
    });

    it('runs storage pool overview and drive node / OAuth / R2 migration mutations', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({nodes: [], authorizeUrl: 'https://accounts.google.com'})));

        const overview = renderHook(() => useStoragePoolOverview(), {wrapper});
        await waitFor(() => expect(overview.result.current.isSuccess).toBe(true));

        const updPolicy = renderHook(() => useUpdateStoragePolicy(), {wrapper});
        const saveOAuth = renderHook(() => useSaveGoogleOAuthConfig(), {wrapper});
        const authUrl = renderHook(() => useCreateGoogleAuthorizeUrl(), {wrapper});
        const createNode = renderHook(() => useCreateDriveNode(), {wrapper});
        const updateNode = renderHook(() => useUpdateDriveNode(), {wrapper});
        const syncNode = renderHook(() => useSyncDriveNode(), {wrapper});
        const deleteNode = renderHook(() => useDeleteDriveNode(), {wrapper});
        const migrateBatch = renderHook(() => useMigrateR2Batch(), {wrapper});
        const migrateSingle = renderHook(() => useMigrateSingleFile(), {wrapper});

        await act(async () => {
            await updPolicy.result.current.mutateAsync({strategy: 'BALANCED'} as never);
            await saveOAuth.result.current.mutateAsync({clientId: 'cid', clientSecret: 'sec'} as never);
            await authUrl.result.current.mutateAsync({redirectUri: 'https://admin.uav/cb'} as never);
            await createNode.result.current.mutateAsync({label: 'Node 1'} as never);
            await updateNode.result.current.mutateAsync({id: 1, body: {label: 'Node 1b'} as never});
            await syncNode.result.current.mutateAsync(1);
            await deleteNode.result.current.mutateAsync(1);
            await migrateBatch.result.current.mutateAsync({limit: 10} as never);
            await migrateSingle.result.current.mutateAsync({fileId: 'f-1', deleteSourceFromR2: true});
        });
        await waitFor(() => expect(migrateSingle.result.current.isSuccess).toBe(true));
    });

    it('loads file summary, list, cleanup candidates (UNUSED + PENDING merged), deletes files, and opens signed URLs', async () => {
        const fakeTab = {opener: 'self' as unknown, location: {href: ''}, close: vi.fn()};
        vi.spyOn(window, 'open').mockImplementation(() => fakeTab as unknown as Window);

        let failDownload = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = new URL(String(input));
            if (url.pathname.endsWith('/download')) {
                return failDownload
                    ? json({message: 'Access denied'}, 403)
                    : json({url: 'https://r2.example.com/signed-file'});
            }
            if (url.pathname.endsWith('/summary')) return json({totalCount: 2, totalBytes: 3072});
            if (url.searchParams.get('status') === 'UNUSED') {
                return json({
                    content: [{id: 'f1', status: 'UNUSED', sizeBytes: 2048, fileName: 'old.pdf'}],
                    totalElements: 1,
                });
            }
            if (url.searchParams.get('status') === 'PENDING') {
                return json({
                    content: [{id: 'f2', status: 'PENDING', sizeBytes: 1024, fileName: 'tmp.jpg'}],
                    totalElements: 1,
                });
            }
            return json({content: [], totalElements: 0});
        }));

        const summary = renderHook(() => useFileSummary(), {wrapper});
        const list = renderHook(() => useFileList({page: 0, size: 20}), {wrapper});
        const cleanupHook = renderHook(() => useCleanupCandidates(), {wrapper});

        await waitFor(() => {
            expect(summary.result.current.isSuccess).toBe(true);
            expect(list.result.current.isSuccess).toBe(true);
            expect(cleanupHook.result.current.isSuccess).toBe(true);
        });
        expect(cleanupHook.result.current.data?.total).toBe(2);
        expect(cleanupHook.result.current.data?.shown).toBe(2);

        const delFile = renderHook(() => useDeleteFile('f1'), {wrapper});
        const remFile = renderHook(() => useRemoveFile(), {wrapper});
        const refresh = renderHook(() => useRefreshFiles(), {wrapper});
        const openFile = renderHook(() => useOpenStoredFile(), {wrapper});

        await act(async () => {
            await delFile.result.current.mutateAsync();
            await remFile.result.current.mutateAsync('f2');
            refresh.result.current();
            await openFile.result.current({id: 'f1'} as StoredFile, 'Open failed');
        });
        expect(fakeTab.opener).toBeNull();
        expect(fakeTab.location.href).toBe('https://r2.example.com/signed-file');

        failDownload = true;
        await openFile.result.current({id: 'f2'} as StoredFile, 'Open failed');
        expect(fakeTab.close).toHaveBeenCalledTimes(1);
        expect(toastErrorMock).toHaveBeenCalledWith('Access denied');
    });
});
