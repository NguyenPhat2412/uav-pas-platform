import {apiClient, API_ROUTES, readLocalBlob, uploadToSignedUrl} from '@/lib/api/client';
import {profilePayload} from '@/shared/forms/profile-form';
import type {
    BillingProfile,
    BillingProfileFields,
    CustomerProfile,
    ProfileFields,
    SignedAvatarUpload,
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
        const preBlob = file.size > 0 ? null : await readLocalBlob(file.uri);
        const exactSize = preBlob && preBlob.size > 0 ? preBlob.size : file.size;
        const signed = await apiClient.post<SignedAvatarUpload>(API_ROUTES.users.avatarUploadUrl, {
            originalName: file.name, contentType: file.contentType, size: exactSize,
        });
        await uploadToSignedUrl(signed.url, preBlob ?? file.uri, file.contentType);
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
    getDeletionPolicy: (signal?: AbortSignal) => apiClient.get<AccountDeletionPolicy>(API_ROUTES.users.deletionPolicy, {signal}),
    deleteOwnAccount: (payload: DeleteOwnAccountPayload) =>
        apiClient.post<{ message: string }>(API_ROUTES.users.deleteOwnAccount, {
            confirmationPhrase: payload.confirmationPhrase.trim(),
            ...(payload.currentPassword ? {currentPassword: payload.currentPassword} : {}),
            ...(payload.reason?.trim() ? {reason: payload.reason.trim()} : {}),
        }),
};
