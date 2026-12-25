import {queryKeys} from '@/lib/query';

type UserId = number | undefined;

/** The signed-in account's own data; the same cache serves every portal. */
export const profileKeys = {
    own: (userId: UserId) => queryKeys.of(userId, 'profile'),
    billing: (userId: UserId) => queryKeys.of(userId, 'profile', 'billing'),
    bankAccounts: (userId: UserId) => queryKeys.of(userId, 'profile', 'bank-accounts'),
    twoFactor: (userId: UserId) => queryKeys.of(userId, 'profile', '2fa-status'),
    deletionPolicy: (userId: UserId) => queryKeys.of(userId, 'profile', 'deletion-policy'),
};
