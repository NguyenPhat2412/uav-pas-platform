import {apiClient, API_ROUTES, readLocalBlob, uploadToSignedUrl} from '@/lib/api/client';
import {profilePayload} from '@/shared/forms/profile-form';
import type {
    BankAccountFields,
    BillingProfile,
    BillingProfileFields,
    CustomerProfile,
    ProfileFields,
    SignedAvatarUpload,
    UserBankAccount,
} from '@/shared/types/profile.types';

/** A photo picked or taken on the phone (same shape as media.api's LocalFile). */
export interface AvatarFile {
    uri: string;
    name: string;
    contentType: string;
    size: number;
}

/** Same flow as the web avatarService: a signed URL, the PUT straight to storage, then the backend makes it the avatar. */
export const avatarService = {
    upload: async (file: AvatarFile) => {
        const blob = await readLocalBlob(file.uri);
        const exactSize = blob.size > 0 ? blob.size : file.size;
        const signed = await apiClient.post<SignedAvatarUpload>(API_ROUTES.users.avatarUploadUrl, {
            originalName: file.name, contentType: file.contentType, size: exactSize,
        });
        await uploadToSignedUrl(signed.url, blob, file.contentType);
        return apiClient.put<{ avatarUrl: string | null }>(API_ROUTES.users.avatar, {mediaId: signed.mediaId});
    },
    remove: () => apiClient.delete<void>(API_ROUTES.users.avatar),
};

export interface AccountDeletionPolicy {
    enabled: boolean;
    eligible: boolean;
    ineligibleReasonCode: string | null;
    ineligibleReason: string | null;
    hasPassword: boolean;
    requirePassword: boolean;
    requireReason: boolean;
    confirmationPhrase: string;
    mode: 'ANONYMIZE' | 'HARD_DELETE';
    blockActiveMissions: boolean;
    blockUnpaidInvoices: boolean;
    activeMissionCount: number;
    unpaidInvoiceCount: number;
    noticeMessage: string;
}

export interface DeleteOwnAccountPayload {
    currentPassword?: string;
    confirmationPhrase: string;
    reason?: string;
}

export const profileService = {
    get: (signal?: AbortSignal) => apiClient.get<CustomerProfile>(API_ROUTES.users.profile, {signal}),
    update: (fields: ProfileFields, revision: string) =>
        apiClient.patch<CustomerProfile>(API_ROUTES.users.profile, profilePayload(fields, revision)),
    changePassword: (currentPassword: string, newPassword: string, confirmPassword: string) =>
        apiClient.post<void>(API_ROUTES.users.profilePassword, {currentPassword, newPassword, confirmPassword}),
    getBilling: (signal?: AbortSignal) =>
        apiClient.get<BillingProfile>(API_ROUTES.users.profileBilling, {signal}),
    updateBilling: (fields: BillingProfileFields, expectedVersion: number) =>
        apiClient.put<BillingProfile>(API_ROUTES.users.profileBilling, {expectedVersion, ...fields}),
    bankAccounts: (signal?: AbortSignal) => apiClient.get<UserBankAccount[]>(API_ROUTES.users.bankAccounts, {signal}),
    addBankAccount: (fields: BankAccountFields) => apiClient.post<UserBankAccount>(API_ROUTES.users.bankAccounts, fields),
    makeDefaultBankAccount: (id: number) => apiClient.put<UserBankAccount[]>(API_ROUTES.users.bankAccountDefault(id)),
    removeBankAccount: (id: number) => apiClient.delete<UserBankAccount[]>(API_ROUTES.users.bankAccount(id)),
    getDeletionPolicy: (signal?: AbortSignal) => apiClient.get<AccountDeletionPolicy>(API_ROUTES.users.deletionPolicy, {signal}),
    deleteOwnAccount: (payload: DeleteOwnAccountPayload) =>
        apiClient.post<{ message: string }>(API_ROUTES.users.deleteOwnAccount, {
            confirmationPhrase: payload.confirmationPhrase.trim(),
            ...(payload.currentPassword ? {currentPassword: payload.currentPassword} : {}),
            ...(payload.reason?.trim() ? {reason: payload.reason.trim()} : {}),
        }),
};
