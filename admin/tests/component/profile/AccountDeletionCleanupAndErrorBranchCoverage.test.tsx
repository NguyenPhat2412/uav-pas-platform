// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AccountDeletionCard} from '@/components/profile/AccountDeletionCard';
import {FileCleanupDialog} from '@/components/storage/files/FileCleanupDialog';
import {PortalErrorView} from '@/components/shared/PortalErrorView';
import {ApiError} from '@/lib/api';
import type {AccountDeletionPolicy} from '@/types/profile.types';
import type {StoredFile} from '@/types/files.types';

const state = vi.hoisted(() => ({
    logout: vi.fn(async () => {}),
    routerReplace: vi.fn(),
    policyQuery: {
        isPending: false,
        isError: false,
        refetch: vi.fn(),
        data: undefined as AccountDeletionPolicy | undefined,
    },
    deleteOpts: null as {onSuccess?: (r: {message?: string}) => Promise<void>; onError?: (e: unknown) => void} | null,
    deleteMutate: vi.fn(),
    deletePending: false,
    cleanupQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as {files: StoredFile[]; shown: number; total: number} | undefined,
    },
    removeFileMutateAsync: vi.fn(async () => ({})),
}));

const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn()}));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({replace: state.routerReplace}),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({logout: state.logout}),
}));
vi.mock('@/providers/ToastContext', () => ({toast: toastMock}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/hooks/useProfile', () => ({
    useAccountDeletionPolicy: () => state.policyQuery,
    useDeleteOwnAccount: (opts?: {onSuccess?: (r: {message?: string}) => Promise<void>; onError?: (e: unknown) => void}) => {
        state.deleteOpts = opts ?? null;
        return {mutate: state.deleteMutate, isPending: state.deletePending};
    },
}));

vi.mock('@/hooks/useAdminFiles', () => ({
    useCleanupCandidates: () => state.cleanupQuery,
    useRemoveFile: () => ({mutateAsync: state.removeFileMutateAsync}),
}));

vi.mock('@/components/storage/files/AdminFileManager', () => ({
    StatusBadge: ({status}: {status: string}) => <span>{status}</span>,
}));

describe('AccountDeletionCard full branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.deletePending = false;
        state.policyQuery = {isPending: false, isError: false, refetch: vi.fn(), data: undefined};
    });
    afterEach(cleanup);

    it('covers loading, error+retry, disabled policy, ineligible with badges, eligible HARD_DELETE/ANONYMIZE dialog, field/generic errors, and success', async () => {
        // 1. Loading
        state.policyQuery = {isPending: true, isError: false, refetch: vi.fn(), data: undefined};
        const {rerender} = render(<AccountDeletionCard/>);
        expect(screen.getByRole('status')).toBeTruthy();

        // 2. Error + retry
        state.policyQuery = {isPending: false, isError: true, refetch: vi.fn(), data: undefined};
        rerender(<AccountDeletionCard/>);
        fireEvent.click(screen.getByRole('button', {name: 'common.retry'}));
        expect(state.policyQuery.refetch).toHaveBeenCalled();

        // 3. Disabled policy (without noticeMessage -> fallback)
        state.policyQuery.isError = false;
        state.policyQuery.data = {enabled: false, mode: 'ANONYMIZE', eligible: false, noticeMessage: '', confirmationPhrase: 'DELETE', activeMissionCount: 0, unpaidInvoiceCount: 0, requirePassword: false, hasPassword: false, requireReason: false} as AccountDeletionPolicy;
        rerender(<AccountDeletionCard/>);
        expect(screen.getByText('accountDeletion.disabledBadge')).toBeTruthy();

        // 4. Enabled HARD_DELETE, ineligible with activeMissionCount + unpaidInvoiceCount
        state.policyQuery.data = {
            enabled: true, mode: 'HARD_DELETE', eligible: false, noticeMessage: 'Careful!',
            ineligibleReason: '', confirmationPhrase: 'DELETE', activeMissionCount: 2, unpaidInvoiceCount: 1,
            requirePassword: true, hasPassword: true, requireReason: true,
        } as AccountDeletionPolicy;
        rerender(<AccountDeletionCard/>);
        expect(screen.getByText('accountDeletion.modeHardDelete')).toBeTruthy();
        expect(screen.getByText('accountDeletion.ineligibleFallback')).toBeTruthy();

        // 5. Eligible ANONYMIZE with password & reason -> open dialog -> fill -> submit -> field error, generic Error, non-Error, success
        state.policyQuery.data = {
            enabled: true, mode: 'ANONYMIZE', eligible: true, noticeMessage: 'Data will be anonymized',
            confirmationPhrase: 'DELETE', activeMissionCount: 0, unpaidInvoiceCount: 0,
            requirePassword: true, hasPassword: true, requireReason: true,
        } as AccountDeletionPolicy;
        rerender(<AccountDeletionCard/>);
        fireEvent.click(screen.getByRole('button', {name: /accountDeletion\.openAction/}));

        // Submit incomplete -> early return
        const form = screen.getByRole('dialog').querySelector('form')!;
        fireEvent.submit(form);
        expect(state.deleteMutate).not.toHaveBeenCalled();

        // Fill phrase, password, reason
        fireEvent.change(document.getElementById('delete-account-phrase')!, {target: {value: 'DELETE'}});
        fireEvent.change(document.getElementById('delete-account-password')!, {target: {value: 'Pass123!'}});
        fireEvent.change(document.getElementById('delete-account-reason')!, {target: {value: 'Leaving platform'}});
        fireEvent.submit(form);
        expect(state.deleteMutate).toHaveBeenCalled();

        // Trigger onError (field errors, Error, non-Error) + onSuccess
        act(() => {
            state.deleteOpts?.onError?.(new ApiError(400, 'Bad', 'bad', '/del', 'VAL', {
                confirmationPhrase: 'Wrong phrase',
                currentPassword: 'Wrong pass',
                reason: 'Too short',
            }));
        });
        expect(screen.getByText('Wrong phrase')).toBeTruthy();

        act(() => {
            state.deleteOpts?.onError?.(new Error('Delete blocked'));
        });
        expect(screen.getByText('Delete blocked')).toBeTruthy();

        act(() => {
            state.deleteOpts?.onError?.('raw-del-err');
        });
        expect(screen.getByText('accountDeletion.deleteFailed')).toBeTruthy();

        await act(async () => {
            await state.deleteOpts?.onSuccess?.({message: ''});
        });
        expect(state.logout).toHaveBeenCalled();
        expect(state.routerReplace).toHaveBeenCalledWith('/');
    });
});

describe('FileCleanupDialog full branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.removeFileMutateAsync = vi.fn(async () => ({}));
        state.cleanupQuery = {isPending: false, isError: false, error: null, refetch: vi.fn(), data: undefined};
    });
    afterEach(cleanup);

    it('covers empty, truncated alert, toggle single/all checkboxes, confirm->back->run with partial failure & non-Error failure, and done close', async () => {
        const onClose = vi.fn();

        // 1. Empty candidates
        state.cleanupQuery.data = {files: [], shown: 0, total: 0};
        const {rerender} = render(<FileCleanupDialog onClose={onClose}/>);
        expect(screen.getByText('admin.files.cleanup.empty')).toBeTruthy();

        // 2. Truncated candidates (total > shown) with 3 files
        const files: StoredFile[] = [
            {id: 'f1', fileName: 'a.mp4', module: 'TRAINING', status: 'UNUSED', sizeBytes: 1024},
            {id: 'f2', fileName: 'b.pdf', module: 'MEDIA', status: 'PENDING', sizeBytes: 2048},
            {id: 'f3', fileName: 'c.jpg', module: 'AVATAR', status: 'UNUSED', sizeBytes: 512},
        ] as unknown as StoredFile[];
        state.cleanupQuery.data = {files, shown: 3, total: 10};
        rerender(<FileCleanupDialog onClose={onClose}/>);
        expect(screen.getByText(/admin\.files\.cleanup\.truncated/)).toBeTruthy();

        // Toggle single checkbox (off then on -> indeterminate), toggle select-all (off then on)
        const boxes = screen.getAllByRole('checkbox');
        fireEvent.click(boxes[1]); // uncheck f1
        fireEvent.click(boxes[1]); // re-check f1
        fireEvent.click(boxes[0]); // uncheck all
        fireEvent.click(boxes[0]); // check all

        // Go to confirm phase -> back to select -> confirm again -> run with 1 ok, 1 Error, 1 non-Error
        fireEvent.click(screen.getByRole('button', {name: /admin\.files\.cleanup\.start/}));
        fireEvent.click(screen.getByRole('button', {name: 'admin.files.cleanup.back'}));
        fireEvent.click(screen.getByRole('button', {name: /admin\.files\.cleanup\.start/}));

        state.removeFileMutateAsync
            .mockResolvedValueOnce({})
            .mockRejectedValueOnce(new Error('storage locked'))
            .mockRejectedValueOnce('raw-storage-err');

        fireEvent.click(screen.getByRole('button', {name: 'admin.files.cleanup.confirmYes'}));
        await waitFor(() => expect(screen.getByText(/admin\.files\.cleanup\.done/)).toBeTruthy());
        expect(screen.getByText(/storage locked/)).toBeTruthy();
        expect(screen.getByText(/admin\.files\.deleteFailed/)).toBeTruthy();

        // Click close on done phase + backdrop click
        fireEvent.click(screen.getAllByRole('button', {name: 'admin.files.cleanup.close'}).pop()!);
        expect(onClose).toHaveBeenCalled();
    });
});

describe('PortalErrorView full branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        sessionStorage.clear();
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('covers every exception kind (stale_build, offline, server_unreachable, maintenance, rate_limited, forbidden, not_found, unauthorized, runtime) and reload/retry actions', () => {
        const reloadSpy = vi.fn();
        Object.defineProperty(window, 'location', {
            value: {...window.location, reload: reloadSpy, pathname: '/admin/test'},
            configurable: true,
        });

        const reset = vi.fn();
        const cases: Array<Error & {status?: number; code?: string}> = [
            Object.assign(new Error('401 auth'), {status: 401, code: 'UNAUTHORIZED'}),
            Object.assign(new Error('403 denied'), {status: 403, code: 'FORBIDDEN'}),
            Object.assign(new Error('404 missing'), {status: 404}),
            Object.assign(new Error('429 slow'), {status: 429}),
            Object.assign(new Error('503 maint'), {status: 503}),
            Object.assign(new Error('Failed to fetch'), {code: 'NETWORK_ERROR'}),
            Object.assign(new Error('Boom runtime'), {status: 500}),
        ];

        for (const err of cases) {
            const {unmount} = render(<PortalErrorView error={err} reset={reset} area="admin" homeHref="/admin" inShell={err.status === 404}/>);
            const retryBtn = screen.queryByRole('button', {name: 'errorPage.retry'});
            if (retryBtn) fireEvent.click(retryBtn);
            unmount();
        }
        expect(reset).toHaveBeenCalled();

        // Offline branch
        Object.defineProperty(navigator, 'onLine', {value: false, configurable: true});
        const {unmount: uOff} = render(<PortalErrorView error={new Error('net')} reset={reset} area="operations" homeHref="/operations"/>);
        expect(screen.getByText('errorPage.offlineTitle')).toBeTruthy();
        uOff();
        Object.defineProperty(navigator, 'onLine', {value: true, configurable: true});

        // Stale build chunk error -> auto-reload path + click reload button
        const chunkErr = Object.assign(new Error('Loading chunk 123 failed'), {name: 'ChunkLoadError'});
        const {unmount: uChunk} = render(<PortalErrorView error={chunkErr} reset={reset} area="customer" homeHref="/customer"/>);
        expect(screen.getByText('errorPage.staleTitle')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'errorPage.reload'}));
        expect(reloadSpy).toHaveBeenCalled();
        uChunk();
    });
});
