// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';

const mocks = vi.hoisted(() => ({
    logout: vi.fn(async () => {}),
    refreshUser: vi.fn(async () => {}),
    confirmDialog: vi.fn(async () => true),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    toastInfo: vi.fn(),
    user: {
        id: 11,
        username: 'pilot11',
        email: 'pilot11@uav.vn',
        fullName: 'Pilot Eleven',
        role: 'ROLE_PILOT',
        status: 'ACTIVE',
        avatarUrl: 'https://cdn/av.png' as string | null,
    },
    ownProfile: {
        data: {id: 11, fullName: 'Pilot Eleven', phoneNumber: '0909123456', revision: 'v1'} as unknown,
        isPending: false,
        error: null as Error | null,
        refetch: vi.fn(),
    },
    updateProfileMutateAsync: vi.fn(async () => ({})),
    avatarUploadAsync: vi.fn(async () => ({})),
    avatarRemoveAsync: vi.fn(async () => ({})),
    changePasswordAsync: vi.fn(async () => ({})),
    changePasswordError: null as Error | null,
    twoFactorStatus: {
        data: {enabled: true, method: 'EMAIL' as 'EMAIL' | 'TOTP', maskedEmail: 'p***@uav.vn'} as unknown,
        isPending: false,
    },
    setupMutationOpts: null as {onSuccess?: (d: unknown) => void; onError?: (e: unknown) => void} | null,
    enableMutationOpts: null as {onSuccess?: (d: unknown) => void; onError?: (e: unknown) => void} | null,
    disableMutationOpts: null as {onSuccess?: () => void; onError?: (e: unknown) => void} | null,
    setupMutate: vi.fn(),
    enableMutate: vi.fn(),
    disableMutate: vi.fn(),
    providerProfile: {data: null as unknown, isPending: false},
    qrToDataURL: vi.fn(async () => 'data:image/png;base64,AAA'),
}));

vi.mock('@/components/profile/BankAccountsCard', () => ({BankAccountsCard: () => null}));
vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('qrcode', () => ({default: {toDataURL: mocks.qrToDataURL}}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: mocks.user,
        permissions: ['MISSION_VIEW', 'MISSION_CREATE'],
        logout: mocks.logout,
        refreshUser: mocks.refreshUser,
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {success: mocks.toastSuccess, error: mocks.toastError, info: mocks.toastInfo},
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: () => mocks.confirmDialog(),
}));
vi.mock('@/hooks/useProfile', () => ({
    useOwnProfile: () => mocks.ownProfile,
    useUpdateProfile: () => ({mutateAsync: mocks.updateProfileMutateAsync, isPending: false}),
    useAvatarMutations: () => ({
        upload: {mutateAsync: mocks.avatarUploadAsync},
        remove: {mutateAsync: mocks.avatarRemoveAsync},
    }),
    useChangePassword: () => ({
        mutateAsync: mocks.changePasswordAsync,
        isPending: false,
        error: mocks.changePasswordError,
    }),
    useTwoFactorStatus: () => mocks.twoFactorStatus,
    useTwoFactorSetup: (opts: {onSuccess?: (d: unknown) => void; onError?: (e: unknown) => void}) => {
        mocks.setupMutationOpts = opts;
        return {mutate: mocks.setupMutate, isPending: false};
    },
    useEnableTwoFactor: (opts: {onSuccess?: (d: unknown) => void; onError?: (e: unknown) => void}) => {
        mocks.enableMutationOpts = opts;
        return {mutate: mocks.enableMutate, isPending: false};
    },
    useDisableTwoFactor: (opts: {onSuccess?: () => void; onError?: (e: unknown) => void}) => {
        mocks.disableMutationOpts = opts;
        return {mutate: mocks.disableMutate, isPending: false};
    },
}));
vi.mock('@/hooks/useMarketplace', () => ({
    useMyProviderProfile: () => mocks.providerProfile,
}));
vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: () => ({platformFeeRate: 0.1}),
}));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useMyQuota: () => ({data: {planName: 'PRO', flightHoursUsed: 5, flightHoursLimit: 50}}),
    useBilling: () => ({quota: {data: {planName: 'PRO', flightHoursUsed: 5, flightHoursLimit: 50}}}),
}));
vi.mock('@/components/profile/EnterpriseProfilePanel', () => ({
    EnterpriseProfilePanel: () => <div data-testid="enterprise-panel-stub" />,
}));
vi.mock('@/components/profile/AccountDeletionCard', () => ({
    AccountDeletionCard: () => <div data-testid="account-delete-stub" />,
}));
vi.mock('@/components/notification/policy/UserNotificationPreferencesCard', () => ({
    UserNotificationPreferencesCard: () => <div data-testid="notification-prefs-stub" />,
}));

import {CustomerProfilePage} from '@/components/profile/Profile';
import {TwoFactorSettingsCard} from '@/components/profile/TwoFactorSettingsCard';
import {AvatarEditor} from '@/components/profile/AvatarEditor';
import {PasswordChangeCard} from '@/components/profile/PasswordChangeCard';
import {CustomerSellerDossierCard} from '@/components/profile/CustomerSellerDossierCard';
import {EnterpriseAccessCard} from '@/components/profile/EnterpriseAccessCard';

beforeEach(() => {
    Object.assign(navigator, {
        clipboard: {writeText: vi.fn(async () => {})},
    });
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.changePasswordError = null;
    mocks.ownProfile.data = {id: 11, fullName: 'Pilot Eleven', phoneNumber: '0909123456', revision: 'v1'};
    mocks.ownProfile.isPending = false;
    mocks.ownProfile.error = null;
});

describe('CustomerProfilePage, AvatarEditor, PasswordChangeCard', () => {
    it('edits, saves, handles field errors, reloads, and cancels in CustomerProfilePage', async () => {
        mocks.ownProfile.refetch.mockResolvedValue({
            data: {id: 11, fullName: 'Reloaded', phoneNumber: '0909000000', revision: 'v2'},
            error: null,
        });
        mocks.updateProfileMutateAsync
            .mockRejectedValueOnce(new ApiError(400, 'BAD_REQUEST', 'Invalid', undefined, undefined, {fullName: 'Too short'}))
            .mockRejectedValueOnce(new ApiError(409, 'CONFLICT', 'Stale'))
            .mockResolvedValueOnce({});

        render(<CustomerProfilePage />);
        expect(screen.getByText('Pilot Eleven')).toBeTruthy();

        // Enter edit mode
        fireEvent.click(screen.getByRole('button', {name: 'profile.edit'}));
        const nameInput = document.getElementById('profile-name') as HTMLInputElement;
        fireEvent.change(nameInput, {target: {value: 'A'}});
        fireEvent.submit(nameInput.closest('form')!);
        await waitFor(() => expect(screen.getByText('Too short')).toBeTruthy());

        // Trigger conflict error
        fireEvent.change(nameInput, {target: {value: 'Pilot Updated'}});
        fireEvent.submit(nameInput.closest('form')!);
        await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());

        // Reload to clear conflict, then save successfully
        const reloadBtn = screen.getByRole('button', {name: 'profile.loadLatest'});
        fireEvent.click(reloadBtn);
        await waitFor(() => expect(mocks.ownProfile.refetch).toHaveBeenCalled());

        fireEvent.submit(document.getElementById('profile-name')!.closest('form')!);
        await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('profile.saved'));

        // Open edit again and cancel
        fireEvent.click(screen.getByRole('button', {name: 'profile.edit'}));
        fireEvent.click(screen.getByRole('button', {name: 'profile.cancelEdit'}));
        expect(document.getElementById('profile-name')).toBeNull();
    });

    it('validates file type/size, uploads, removes, and handles failures in AvatarEditor', async () => {
        render(<AvatarEditor name="Pilot Eleven" />);
        const input = document.getElementById('avatar-file') as HTMLInputElement;

        // Invalid MIME type
        const badFile = new File(['x'], 'doc.pdf', {type: 'application/pdf'});
        fireEvent.change(input, {target: {files: [badFile]}});
        expect(screen.getByRole('alert').textContent).toBe('avatar.wrongType');

        // Valid upload success
        const goodFile = new File(['pngdata'], 'pic.png', {type: 'image/png'});
        fireEvent.change(input, {target: {files: [goodFile]}});
        await waitFor(() => {
            expect(mocks.avatarUploadAsync).toHaveBeenCalledWith(goodFile);
            expect(screen.getByRole('status').textContent).toBe('avatar.saved');
        });

        // Remove failure
        mocks.avatarRemoveAsync.mockRejectedValueOnce(new Error('fail'));
        fireEvent.click(screen.getByRole('button', {name: /avatar\.remove/}));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('avatar.removeFailed'));
    });

    it('submits password change and allows signing in again', async () => {
        const {rerender} = render(<PasswordChangeCard />);
        fireEvent.click(screen.getByRole('button', {name: /admin\.profile\.password\.submit/}));
        fireEvent.change(document.getElementById('password-current')!, {target: {value: 'OldPass123!'}});
        fireEvent.change(document.getElementById('password-new')!, {target: {value: 'NewPass123!'}});
        fireEvent.change(document.getElementById('password-confirm')!, {target: {value: 'NewPass123!'}});

        mocks.changePasswordAsync.mockRejectedValueOnce(new Error('Wrong current'));
        fireEvent.submit(document.getElementById('password-current')!.closest('form')!);
        await waitFor(() => expect(mocks.changePasswordAsync).toHaveBeenCalledTimes(1));

        mocks.changePasswordError = new Error('Wrong current');
        rerender(<PasswordChangeCard />);
        expect(screen.getByText('Wrong current')).toBeTruthy();

        mocks.changePasswordError = null;
        mocks.changePasswordAsync.mockResolvedValueOnce({});
        rerender(<PasswordChangeCard />);
        fireEvent.submit(document.getElementById('password-current')!.closest('form')!);
        await waitFor(() => expect(screen.getByText('admin.profile.password.done')).toBeTruthy());

        fireEvent.click(screen.getByRole('button', {name: /signInAgain/}));
        expect(mocks.logout).toHaveBeenCalledTimes(1);
    });
});

describe('TwoFactorSettingsCard, TwoFactorSetupWizard, CustomerSellerDossierCard & EnterpriseAccessCard', () => {
    it('runs full 2FA setup (TOTP QR + copy + quick fill + enable) and disable flow', async () => {
        mocks.twoFactorStatus = {
            data: {enabled: true, method: 'EMAIL', maskedEmail: 'p***@uav.vn'},
            isPending: false,
        };
        mocks.setupMutate.mockImplementation(() => {
            mocks.setupMutationOpts?.onSuccess?.({
                method: 'TOTP',
                secret: 'JBSWY3DPEHPK3PXP',
                otpauthUri: 'otpauth://totp/UAV:pilot?secret=JBSWY3DPEHPK3PXP',
                devOtpPreview: '123456',
                challengeToken: 'tok-1',
                message: 'Scan QR',
            });
        });
        mocks.enableMutate.mockImplementation(() => {
            mocks.enableMutationOpts?.onSuccess?.({method: 'TOTP'});
        });
        mocks.disableMutate.mockImplementation(() => {
            mocks.disableMutationOpts?.onSuccess?.();
        });

        render(<TwoFactorSettingsCard />);

        // Switch to TOTP & initiate setup
        fireEvent.click(screen.getByRole('button', {name: /Google Authenticator/}));
        fireEvent.click(screen.getByRole('button', {name: /Bật 2FA \(TOTP\)/}));
        await waitFor(() => expect(screen.getByText('JBSWY3DPEHPK3PXP')).toBeTruthy());

        // Copy secret + quick fill dev OTP + submit enable
        fireEvent.click(screen.getByRole('button', {name: /Sao chép/}));
        fireEvent.click(screen.getByRole('button', {name: /Điền nhanh/}));
        fireEvent.click(screen.getByRole('button', {name: /Xác nhận bật 2FA/}));
        expect(mocks.enableMutate).toHaveBeenCalledTimes(1);

        // Open disable confirm & submit password
        fireEvent.click(screen.getByRole('button', {name: /Tắt 2FA/}));
        const pwInput = document.getElementById('two-factor-disable-password') as HTMLInputElement;
        fireEvent.change(pwInput, {target: {value: 'MySecret123!'}});
        fireEvent.click(screen.getByRole('button', {name: /Xác nhận tắt/}));
        expect(mocks.disableMutate).toHaveBeenCalledWith('MySecret123!');

        // Also exercise error callbacks
        mocks.setupMutationOpts?.onError?.(new Error('Setup fail'));
        mocks.enableMutationOpts?.onError?.(new Error('Enable fail'));
        mocks.disableMutationOpts?.onError?.(new Error('Disable fail'));
        expect(mocks.toastError).toHaveBeenCalledTimes(3);
    });

    it('renders CustomerSellerDossierCard across all verification statuses and EnterpriseAccessCard', () => {
        mocks.providerProfile = {data: null, isPending: true};
        const {rerender} = render(
            <div>
                <CustomerSellerDossierCard />
                <EnterpriseAccessCard />
            </div>
        );
        expect(screen.getByText('5 / 50 h')).toBeTruthy();

        mocks.providerProfile = {data: null, isPending: false};
        rerender(<CustomerSellerDossierCard />);
        expect(screen.getByText('publicSite.profileHub.sellerStatusNone')).toBeTruthy();

        for (const status of ['VERIFIED', 'PENDING_REVIEW', 'REJECTED', 'DRAFT'] as const) {
            mocks.providerProfile = {
                isPending: false,
                data: {
                    displayName: 'SkyCorp',
                    province: 'TP.HCM',
                    serviceRadiusKm: 120,
                    taxOrIdNumber: '0312345678',
                    flightLicenseNumber: 'FL-99',
                    bankName: 'Vietcombank',
                    commissionRateOverride: 0.08,
                    verificationStatus: status,
                    reviewNote: 'Looks good',
                    documents: [{id: 1}],
                },
            };
            rerender(<CustomerSellerDossierCard />);
            expect(screen.getByText('SkyCorp')).toBeTruthy();
        }
    });
});
