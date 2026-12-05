// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useAuthFlow} from '@/hooks/useAuthFlow';
import {useOperationMutation} from '@/hooks/useOperationMutation';
import {
    useAccountDeletionPolicy,
    useAvatarMutations,
    useBillingProfile,
    useChangePassword,
    useDeleteOwnAccount,
    useDisableTwoFactor,
    useEnableTwoFactor,
    useOwnProfile,
    useTwoFactorSetup,
    useTwoFactorStatus,
    useUpdateBillingProfile,
    useUpdateProfile,
} from '@/hooks/useProfile';

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 7, username: 'alice'}, can: () => true, permissionsReady: true}),
}));

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('useProfile, useOperationMutation, and useAuthFlow hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-profh';
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('loads profile/billing/2fa/deletion queries and executes mutations updating cache', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/avatar/upload-url')) return json({mediaId: 5, url: 'https://r2.test/av/5'});
            if (url === 'https://r2.test/av/5') return new Response(null, {status: 200});
            return json({id: 7, fullName: 'Alice', enabled: true, eligible: true, confirmationPhrase: 'DELETE'});
        }));

        const flow = renderHook(() => useAuthFlow());
        expect(typeof flow.result.current.loginWithGoogle).toBe('function');

        const own = renderHook(() => useOwnProfile(), {wrapper});
        const bill = renderHook(() => useBillingProfile(), {wrapper});
        const tfa = renderHook(() => useTwoFactorStatus(), {wrapper});
        const delPol = renderHook(() => useAccountDeletionPolicy(), {wrapper});
        await waitFor(() => expect(own.result.current.isSuccess && bill.result.current.isSuccess && tfa.result.current.isSuccess && delPol.result.current.isSuccess).toBe(true));

        const updProf = renderHook(() => useUpdateProfile(), {wrapper});
        const chPwd = renderHook(() => useChangePassword(), {wrapper});
        const av = renderHook(() => useAvatarMutations(), {wrapper});
        const updBill = renderHook(() => useUpdateBillingProfile(), {wrapper});
        const setup2fa = renderHook(() => useTwoFactorSetup(), {wrapper});
        const en2fa = renderHook(() => useEnableTwoFactor(), {wrapper});
        const dis2fa = renderHook(() => useDisableTwoFactor(), {wrapper});
        const delAcc = renderHook(() => useDeleteOwnAccount(), {wrapper});
        const opMut = renderHook(() => useOperationMutation(async (v: number) => v * 2, ['missions']), {wrapper});

        await act(async () => {
            await updProf.result.current.mutateAsync({fields: {fullName: 'Alice', phoneNumber: '0901234567'}, revision: 'a'.repeat(64)});
            await chPwd.result.current.mutateAsync({current: 'old', next: 'new', confirm: 'new'});
            await av.result.current.upload.mutateAsync(new File(['img'], 'a.png', {type: 'image/png'}));
            await av.result.current.remove.mutateAsync();
            await updBill.result.current.mutateAsync({
                fields: {organizationName: 'Co', taxCode: '0101', billingEmail: 'a@b.vn', billingAddress: 'HN', emergencyContactName: '', emergencyContactPhone: ''},
                version: 1,
            });
            await setup2fa.result.current.mutateAsync('EMAIL');
            await en2fa.result.current.mutateAsync({method: 'EMAIL', code: '123456'});
            await dis2fa.result.current.mutateAsync('pwd');
            await delAcc.result.current.mutateAsync({confirmationPhrase: 'DELETE'});
            expect(await opMut.result.current.mutateAsync(3)).toBe(6);
        });
        await waitFor(() => expect(delAcc.result.current.isSuccess).toBe(true));
    });
});
