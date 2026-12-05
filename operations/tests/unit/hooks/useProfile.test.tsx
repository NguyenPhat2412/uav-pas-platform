// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {profileKeys} from '@/hooks/profile-query-keys';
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

const authState = {user: {id: 21} as { id: number } | null};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: authState.user}),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function createWrapper(client?: QueryClient) {
    const qc = client ?? new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    function Wrapper({children}: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }
    return {qc, Wrapper};
}

describe('hooks/useProfile', () => {
    beforeEach(() => {
        authState.user = {id: 21};
    });

    afterEach(cleanup);

    it('loads own profile, billing profile, 2FA status, and account deletion policy', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/billing')) return json({companyName: 'UAV Corp', version: 1});
            if (url.includes('/2fa/status')) return json({enabled: false, method: null});
            if (url.includes('/deletion-policy')) return json({canDelete: true, blockers: []});
            return json({id: 21, fullName: 'Nguyễn An', revision: 'v1'});
        }));

        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            profile: useOwnProfile(),
            billing: useBillingProfile(),
            twoFa: useTwoFactorStatus(),
            deletion: useAccountDeletionPolicy(),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.profile.data?.fullName).toBe('Nguyễn An');
            expect(result.current.billing.data?.companyName).toBe('UAV Corp');
            expect(result.current.twoFa.data?.enabled).toBe(false);
            expect(result.current.deletion.data?.canDelete).toBe(true);
        });
    });

    it('writes updated profile, billing, and 2FA status directly into query cache on success', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            if (url.includes('/billing')) return json({companyName: 'New Corp', version: 2});
            if (url.includes('/2fa/setup')) return json({secret: 'ABC', qrCodeUri: 'otpauth://...'});
            if (url.includes('/2fa/enable')) return json({enabled: true, method: 'TOTP'});
            if (url.includes('/2fa/disable')) return json({enabled: false, method: null});
            if (url.includes('/avatar/upload-url')) return json({mediaId: 9, url: 'https://r2.test/avatar/9'});
            if (url === 'https://r2.test/avatar/9') return new Response(null, {status: 200});
            if (url.includes('/avatar') && init.method === 'DELETE') return new Response(null, {status: 204});
            if (url.includes('/avatar')) return json({avatarUrl: 'https://cdn.test/a.jpg'});
            if (url.includes('/password')) return new Response(null, {status: 204});
            if (url.includes('/delete')) return json({message: 'Scheduled'});
            return json({id: 21, fullName: 'Trần Bình', revision: 'v2'});
        }));

        const {qc, Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            updateProfile: useUpdateProfile(),
            changePassword: useChangePassword(),
            avatar: useAvatarMutations(),
            updateBilling: useUpdateBillingProfile(),
            setup2fa: useTwoFactorSetup(),
            enable2fa: useEnableTwoFactor(),
            disable2fa: useDisableTwoFactor(),
            deleteAccount: useDeleteOwnAccount(),
        }), {wrapper: Wrapper});

        await act(async () => {
            await result.current.updateProfile.mutateAsync({
                fields: {fullName: 'Trần Bình', phoneNumber: '0901234567'},
                revision: 'a'.repeat(64),
            });
            await result.current.changePassword.mutateAsync({current: 'OldPass1!', next: 'NewPass2!', confirm: 'NewPass2!'});
            await result.current.avatar.upload.mutateAsync(new File(['x'], 'av.png', {type: 'image/png'}));
            await result.current.avatar.remove.mutateAsync();
            await result.current.updateBilling.mutateAsync({fields: {companyName: 'New Corp'} as never, version: 1});
            await result.current.setup2fa.mutateAsync('TOTP' as never);
            await result.current.enable2fa.mutateAsync({code: '123456'} as never);
            expect(qc.getQueryData(profileKeys.twoFactor(21))).toEqual({enabled: true, method: 'TOTP'});
            await result.current.disable2fa.mutateAsync('CurrentPass1!');
            await result.current.deleteAccount.mutateAsync({password: 'CurrentPass1!'} as never);
        });

        expect(qc.getQueryData(profileKeys.own(21))).toEqual({id: 21, fullName: 'Trần Bình', revision: 'v2'});
        expect(qc.getQueryData(profileKeys.billing(21))).toEqual({companyName: 'New Corp', version: 2});
        expect(qc.getQueryData(profileKeys.twoFactor(21))).toEqual({enabled: false, method: null});
    });
});
