import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {authService} from '@/api/auth.api';
import {avatarService, profileService} from '@/api/profile.api';
import {
    useAccountDeletionPolicy,
    useAvatarMutations,
    useAvatarSource,
    useBillingProfile,
    useDeleteOwnAccount,
    useProfile,
    useUpdateBillingProfile,
} from '@/hooks/useProfile';
import {apiImageSource} from '@/lib/api/client';
import {useAuth} from '@/providers/AuthContext';
import {profileKeys} from '@/shared/hooks/profile-query-keys';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/auth.api', () => ({
    authService: {
        twoFactorStatus: vi.fn(),
    },
}));

vi.mock('@/api/profile.api', () => ({
    profileService: {
        get: vi.fn(),
        update: vi.fn(),
        changePassword: vi.fn(),
        getDeletionPolicy: vi.fn(),
        deleteOwnAccount: vi.fn(),
        getBilling: vi.fn(),
        updateBilling: vi.fn(),
    },
    avatarService: {
        upload: vi.fn(),
        remove: vi.fn(),
    },
}));

vi.mock('@/lib/api/client', () => ({
    apiImageSource: vi.fn(),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useProfile hooks', () => {
    const refreshUser = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        refreshUser.mockResolvedValue(undefined);
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 40, avatarUrl: '/avatars/40.png'},
            refreshUser,
        } as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useProfile loads profile & 2FA status, updates cache and calls refreshUser on save, and changes password', async () => {
        vi.mocked(profileService.get).mockResolvedValue({id: 40, fullName: 'Minh'} as never);
        vi.mocked(authService.twoFactorStatus).mockResolvedValue({enabled: true} as never);
        vi.mocked(profileService.update).mockResolvedValue({id: 40, fullName: 'Minh Updated'} as never);
        vi.mocked(profileService.changePassword).mockResolvedValue({message: 'ok'} as never);

        const {result, queryClient} = await renderHook(() => useProfile());
        await waitFor(() => {
            expect(result.current.profile.data).toMatchObject({fullName: 'Minh'});
            expect(result.current.twoFactor.data).toMatchObject({enabled: true});
        });

        await act(async () => {
            await result.current.update.mutateAsync({fields: {fullName: 'Minh Updated'} as never, revision: 'v2'});
        });
        expect(queryClient.getQueryData(profileKeys.own(40))).toEqual({id: 40, fullName: 'Minh Updated'});
        expect(refreshUser).toHaveBeenCalledTimes(1);

        await act(async () => {
            await result.current.changePassword.mutateAsync({current: 'Old1!', next: 'New1!', confirm: 'New1!'});
        });
        expect(profileService.changePassword).toHaveBeenCalledWith('Old1!', 'New1!', 'New1!');
    });

    test('useAvatarMutations reloads user on upload/remove and useAvatarSource delegates to apiImageSource', async () => {
        vi.mocked(avatarService.upload).mockResolvedValue({avatarUrl: '/avatars/new.png'} as never);
        vi.mocked(avatarService.remove).mockResolvedValue(undefined as never);
        vi.mocked(apiImageSource).mockReturnValue({uri: 'https://api/avatars/40.png'} as never);

        const avatar = await renderHook(() => useAvatarMutations());
        await act(async () => {
            await avatar.result.current.upload.mutateAsync({uri: 'file:///a.jpg', name: 'a.jpg', contentType: 'image/jpeg'} as never);
            await avatar.result.current.remove.mutateAsync();
        });
        expect(refreshUser).toHaveBeenCalledTimes(2);

        const src = await renderHook(() => useAvatarSource());
        expect(src.result.current).toEqual({uri: 'https://api/avatars/40.png'});
        expect(apiImageSource).toHaveBeenCalledWith('/avatars/40.png');
    });

    test('deletion policy, deleteOwnAccount, billing profile query and update cache patch', async () => {
        vi.mocked(profileService.getDeletionPolicy).mockResolvedValue({allowed: true} as never);
        vi.mocked(profileService.deleteOwnAccount).mockResolvedValue({deleted: true} as never);
        vi.mocked(profileService.getBilling).mockResolvedValue({taxCode: '0101', version: 1} as never);
        vi.mocked(profileService.updateBilling).mockResolvedValue({taxCode: '0202', version: 2} as never);

        const policy = await renderHook(() => useAccountDeletionPolicy(true));
        await waitFor(() => expect(policy.result.current.data).toEqual({allowed: true}));

        const del = await renderHook(() => useDeleteOwnAccount());
        await act(async () => {
            await del.result.current.mutateAsync({password: 'Pass1!', confirmation: 'DELETE'} as never);
        });
        expect(profileService.deleteOwnAccount).toHaveBeenCalledTimes(1);

        const billing = await renderHook(() => useBillingProfile(true));
        await waitFor(() => expect(billing.result.current.data).toEqual({taxCode: '0101', version: 1}));

        const updateBilling = await renderHook(() => useUpdateBillingProfile(), {
            queryClient: billing.queryClient,
        });
        await act(async () => {
            await updateBilling.result.current.mutateAsync({fields: {taxCode: '0202'} as never, version: 1});
        });
        expect(billing.queryClient.getQueryData(profileKeys.billing(40))).toEqual({taxCode: '0202', version: 2});
    });
});
