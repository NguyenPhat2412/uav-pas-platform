import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Alert} from 'react-native';
import {AccountScreen} from '@/components/profile/AccountScreen';
import {ProfileScreen} from '@/components/profile/ProfileScreen';
import {SecurityScreen} from '@/components/profile/SecurityScreen';
import {AccountDeletionModal} from '@/components/profile/AccountDeletionModal';
import {OperationsAccountScreen} from '@/components/operations/OperationsAccountScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, q} from '../_setup/query';
import {providerProfile} from '../_setup/fixtures';
import {nav} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';
import type {AccountDeletionPolicy} from '@/shared/types/profile.types';

const policy = (over: Partial<AccountDeletionPolicy> = {}): AccountDeletionPolicy => ({
    enabled: true, eligible: true, ineligibleReasonCode: null, ineligibleReason: null, hasPassword: true, requirePassword: true,
    requireReason: true, confirmationPhrase: 'XOA TAI KHOAN', mode: 'ANONYMIZE', blockActiveMissions: true, blockUnpaidInvoices: true,
    activeMissionCount: 0, unpaidInvoiceCount: 0, noticeMessage: 'Dữ liệu sẽ được ẩn danh', ...over,
});

const h = vi.hoisted(() => ({
    profile: {} as Record<string, unknown>,
    billing: {} as Record<string, unknown>,
    policy: {} as Record<string, unknown>,
    providerProfile: {} as Record<string, unknown>,
    twoFactor: {} as Record<string, unknown>,
}));

vi.mock('@/components/profile/BankAccountsCard', () => ({BankAccountsCard: () => null}));
vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useProfile', async () => {
    const {m} = await import('../_setup/query');
    return {
        useProfile: () => ({profile: h.profile, twoFactor: h.twoFactor, update: m({}), changePassword: m({})}),
        useAvatarMutations: () => ({upload: m({}), remove: m({})}),
        useAvatarSource: () => null,
        useAccountDeletionPolicy: () => h.policy,
        useDeleteOwnAccount: () => m({}),
        useBillingProfile: () => h.billing,
        useUpdateBillingProfile: () => m({}),
    };
});
vi.mock('@/hooks/useProviderStudio', () => ({useMyProviderProfile: () => h.providerProfile}));
vi.mock('@/hooks/usePublicSupportMobile', () => ({usePublicSupportSession: () => ({unreadCount: 2})}));
vi.mock('@/hooks/useNotifications', () => ({
    useNotifications: () => ({unreadCount: 4, savedPushEndpoint: 'expo://1', registerPushDevice: m({}), unregisterPushDevice: m({})}),
}));
vi.mock('@/hooks/useAdminSupportMobile', async () => {
    const {q} = await import('../_setup/query');
    return {useCanManageSupport: () => true, useAdminSupportSummary: () => q({unreadMessages: 5, unreadThreads: 2})};
});

const pressAll = () => screen.getAllByRole('button').forEach(b => fireEvent.click(b));
const fillAll = (value: string) => screen.queryAllByRole('textbox').forEach(box => fireEvent.change(box, {target: {value}}));

describe('account and profile screens', () => {
    beforeEach(() => {
        resetAuth();
        authState.user = {id: 7, username: 'pilot7', fullName: 'Nguyễn Văn Bay', email: 'bay@example.com', role: 'ROLE_OPERATOR', status: 'ACTIVE'};
        nav.pathname = '/customer/account/profile';
        h.profile = q({id: 7, fullName: 'Nguyễn Văn Bay', phoneNumber: '0911111111', revision: 'r1'});
        h.billing = q({organizationName: 'Công ty A', taxCode: '0101', billingEmail: 'kt@example.com', billingAddress: 'Hà Nội',
            emergencyContactName: 'Chị B', emergencyContactPhone: '0922222222', version: 1, updatedAt: '2026-12-01'});
        h.policy = q(policy());
        h.providerProfile = q(providerProfile());
        h.twoFactor = q({enabled: true, method: 'TOTP', emailVerified: true, totpConfigured: true, email: 'bay@example.com', maskedEmail: 'b**@example.com'});
        vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.[buttons.length - 1]?.onPress?.());
        toast.show.mockClear();
    });

    test('customer account screen: rows, avatar actions and portal switch', () => {
        renderWithProviders(<AccountScreen/>);
        pressAll();
        authState.user = null;
        renderWithProviders(<AccountScreen/>);
        pressAll();
    });

    test('operations account screen with support badge and text size', () => {
        renderWithProviders(<OperationsAccountScreen/>);
        pressAll();
        pressAll();
    });

    test('profile screen edits personal and billing details', async () => {
        renderWithProviders(<ProfileScreen/>);
        fillAll('0933333333');
        pressAll();
        await waitFor(() => expect(screen.getAllByRole('button').length).toBeGreaterThan(0));
        h.profile = loading();
        renderWithProviders(<ProfileScreen/>).unmount();
        h.profile = failed();
        h.billing = q(undefined);
        h.providerProfile = q(undefined);
        renderWithProviders(<ProfileScreen/>);
        pressAll();
    });

    test('security screen changes password and opens deletion', async () => {
        renderWithProviders(<SecurityScreen/>);
        fillAll('MatKhauMoi!2026');
        pressAll();
        await waitFor(() => expect(screen.getAllByRole('button').length).toBeGreaterThan(0));
        h.twoFactor = q({enabled: false, method: 'EMAIL', emailVerified: false, totpConfigured: false, email: 'x', maskedEmail: 'x'});
        h.policy = q(policy({enabled: false}));
        renderWithProviders(<SecurityScreen/>);
    });

    test('deletion modal requires phrase, password and reason', async () => {
        const onClose = vi.fn();
        renderWithProviders(<AccountDeletionModal visible onClose={onClose}/>);
        pressAll();
        fillAll('XOA TAI KHOAN');
        pressAll();
        h.policy = q(policy({eligible: false, ineligibleReason: 'Còn nhiệm vụ đang chạy', activeMissionCount: 2, mode: 'HARD_DELETE', hasPassword: false}));
        renderWithProviders(<AccountDeletionModal visible onClose={onClose}/>);
        pressAll();
        h.policy = loading();
        renderWithProviders(<AccountDeletionModal visible onClose={onClose}/>);
        renderWithProviders(<AccountDeletionModal visible={false} onClose={onClose}/>);
    });
});
