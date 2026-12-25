export interface CustomerProfile {
    id: number;
    fullName: string | null;
    phoneNumber: string | null;
    revision: string;
}

export interface ProfileFields {
    fullName: string;
    phoneNumber: string;
}

export type ProfileErrors = Partial<Record<keyof ProfileFields, string>>;

export interface BillingProfile {
    organizationName: string | null;
    taxCode: string | null;
    billingEmail?: string | null;
    billingAddress: string | null;
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
    version: number;
    updatedAt: string | null;
}

export type BillingProfileFields = Record<
    'organizationName' | 'taxCode' | 'billingEmail' | 'billingAddress' | 'emergencyContactName' | 'emergencyContactPhone',
    string
>;

export interface SignedAvatarUpload {
    mediaId: number;
    url: string;
    operation: string;
    expiresInSeconds: number;
}

export type AvatarUploadStatus = { kind: 'error' | 'success'; key: string } | null;

export type AccountDeletionMode = 'ANONYMIZE' | 'HARD_DELETE';

export interface AccountDeletionPolicy {
    enabled: boolean;
    eligible: boolean;
    ineligibleReasonCode: string | null;
    ineligibleReason: string | null;
    hasPassword: boolean;
    requirePassword: boolean;
    requireReason: boolean;
    confirmationPhrase: string;
    mode: AccountDeletionMode;
    blockActiveMissions: boolean;
    blockUnpaidInvoices: boolean;
    activeMissionCount: number;
    unpaidInvoiceCount: number;
    noticeMessage: string;
}

export interface DeleteOwnAccountRequest {
    currentPassword?: string;
    confirmationPhrase: string;
    reason?: string;
}

export interface AccountDeletionDraft {
    confirmationPhrase: string;
    currentPassword: string;
    reason: string;
}

export type AccountDeletionFieldErrors = Partial<Record<keyof AccountDeletionDraft, string>>;

/** A bank account the user saved to receive refunds. */
export interface UserBankAccount {
    id: number;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    defaultAccount: boolean;
}

export type BankAccountFields = Pick<UserBankAccount, 'bankName' | 'accountNumber' | 'accountHolder'>;

export type BankAccountErrors = Partial<Record<keyof BankAccountFields, string>>;
