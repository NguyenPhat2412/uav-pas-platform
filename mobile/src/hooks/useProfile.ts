import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {profileKeys} from '@/shared/hooks/profile-query-keys';
import {authService} from '@/api/auth.api';
import {
    avatarService,
    profileService,
    type AccountDeletionPolicy,
    type AvatarFile,
    type DeleteOwnAccountPayload,
} from '@/api/profile.api';
import {apiImageSource} from '@/lib/api/client';
import {useAuth} from '@/providers/AuthContext';
import type {BankAccountFields, BillingProfile, BillingProfileFields, ProfileFields, UserBankAccount} from '@/shared/types/profile.types';

export type {AccountDeletionPolicy, DeleteOwnAccountPayload};

export function useProfile() {
    const {user, refreshUser} = useAuth();
    const client = useQueryClient();
    const profile = useQuery({queryKey: profileKeys.own(user?.id), queryFn: ({signal}) => profileService.get(signal), enabled: !!user});
    const twoFactor = useQuery({queryKey: profileKeys.twoFactor(user?.id), queryFn: ({signal}) => authService.twoFactorStatus(signal), enabled: !!user});
    const update = useMutation({
        mutationFn: ({fields, revision}: { fields: ProfileFields; revision: string }) => profileService.update(fields, revision),
        onSuccess: saved => {
            client.setQueryData(profileKeys.own(user?.id), saved);
            void refreshUser().catch(() => undefined);
        },
        retry: false,
    });
    const changePassword = useMutation({
        mutationFn: ({current, next, confirm}: { current: string; next: string; confirm: string }) =>
            profileService.changePassword(current, next, confirm),
        retry: false,
    });
    return {profile, twoFactor, update, changePassword};
}

/** Upload or remove the avatar, then reload the signed-in user so every avatar in the app updates. */
export function useAvatarMutations() {
    const {refreshUser} = useAuth();
    const reload = () => refreshUser().catch(() => undefined);
    return {
        upload: useMutation({mutationFn: (file: AvatarFile) => avatarService.upload(file), onSuccess: reload, retry: false}),
        remove: useMutation({mutationFn: () => avatarService.remove(), onSuccess: reload, retry: false}),
    };
}

/** The signed-in user's avatar as an <Image> source, or undefined when they have none. */
export function useAvatarSource() {
    const {user} = useAuth();
    return apiImageSource(user?.avatarUrl);
}

/** Live administrator-configured self-service account deletion policy and eligibility for the signed-in user. */
export function useAccountDeletionPolicy(enabled = true) {
    const {user} = useAuth();
    return useQuery({
        queryKey: [...profileKeys.own(user?.id), 'deletion-policy'] as const,
        queryFn: ({signal}) => profileService.getDeletionPolicy(signal),
        enabled: !!user && enabled,
        staleTime: 15_000,
        refetchOnMount: 'always',
    });
}

/** Submits the signed-in user's self-service account deletion request under the current Admin policy. */
export function useDeleteOwnAccount() {
    return useMutation({
        mutationFn: (payload: DeleteOwnAccountPayload) => profileService.deleteOwnAccount(payload),
        retry: false,
    });
}

/** Corporate & VAT invoice dossier plus on-site emergency contact for the signed-in user. */
export function useBillingProfile(enabled = true) {
    const {user} = useAuth();
    return useQuery<BillingProfile>({
        queryKey: profileKeys.billing(user?.id),
        queryFn: ({signal}) => profileService.getBilling(signal),
        enabled: !!user && enabled,
    });
}

/** Updates the signed-in user's Corporate & VAT billing dossier with optimistic version checking. */
export function useUpdateBillingProfile() {
    const {user} = useAuth();
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({fields, version}: { fields: BillingProfileFields; version: number }) =>
            profileService.updateBilling(fields, version),
        onSuccess: saved => {
            client.setQueryData(profileKeys.billing(user?.id), saved);
        },
        retry: false,
    });
}

/** Bank accounts the user saved to receive refunds, default first. */
export function useBankAccounts(enabled = true) {
    const {user} = useAuth();
    return useQuery({
        queryKey: profileKeys.bankAccounts(user?.id),
        queryFn: ({signal}) => profileService.bankAccounts(signal),
        enabled: !!user && enabled,
    });
}

export function useBankAccountMutations() {
    const {user} = useAuth();
    const client = useQueryClient();
    const key = profileKeys.bankAccounts(user?.id);
    const replace = (accounts: UserBankAccount[]) => client.setQueryData(key, accounts);
    return {
        add: useMutation({
            mutationFn: (fields: BankAccountFields) => profileService.addBankAccount(fields),
            // Not awaited: the form may disappear with the reload, and its caller must hear about the account first.
            onSuccess: () => { void client.invalidateQueries({queryKey: key}); },
            retry: false,
        }),
        makeDefault: useMutation({mutationFn: (id: number) => profileService.makeDefaultBankAccount(id), onSuccess: replace, retry: false}),
        remove: useMutation({mutationFn: (id: number) => profileService.removeBankAccount(id), onSuccess: replace, retry: false}),
    };
}
