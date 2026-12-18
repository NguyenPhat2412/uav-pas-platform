// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import QRCode from 'qrcode';
import {toast} from '@/providers/ToastContext';
import OperationsProfilePanel from '@/components/profile/OperationsProfilePanel';
import {AccountDeletionCard} from '@/components/profile/AccountDeletionCard';
import {TwoFactorSettingsCard} from '@/components/profile/TwoFactorSettingsCard';
import {
    useAccountDeletionPolicy,
    useAvatarMutations,
    useChangePassword,
    useDeleteOwnAccount,
    useDisableTwoFactor,
    useEnableTwoFactor,
    useOwnProfile,
    useTwoFactorSetup,
    useTwoFactorStatus,
    useUpdateProfile,
} from '@/hooks/useProfile';

const replaceMock = vi.fn();
const logoutMock = vi.fn().mockResolvedValue(undefined);
const refreshUserMock = vi.fn().mockResolvedValue(undefined);

vi.mock('next/navigation', () => ({
    useRouter: () => ({replace: replaceMock}),
}));

vi.mock('qrcode', () => ({
    default: {toDataURL: vi.fn()},
}));

vi.mock('@/components/layout/OperationsPage', () => ({
    OperationsPage: ({children}: { children: ReactNode }) => <div data-testid="ops-page">{children}</div>,
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 3, username: 'pilot1', email: 'pilot@uav.vn', fullName: 'Pilot One', role: 'ROLE_OPERATOR', avatarUrl: 'https://cdn.example.com/a.jpg'},
        permissions: ['MISSION_VIEW', 'UAV_VIEW'],
        logout: logoutMock,
        refreshUser: refreshUserMock,
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k}),
}));

vi.mock('@/hooks/useProfile', () => ({
    useOwnProfile: vi.fn(),
    useUpdateProfile: vi.fn(),
    useAvatarMutations: vi.fn(),
    useChangePassword: vi.fn(),
    useTwoFactorStatus: vi.fn(),
    useTwoFactorSetup: vi.fn(),
    useEnableTwoFactor: vi.fn(),
    useDisableTwoFactor: vi.fn(),
    useAccountDeletionPolicy: vi.fn(),
    useDeleteOwnAccount: vi.fn(),
}));

describe('ProfileSuite', () => {
    const updateProfileAsync = vi.fn();
    const uploadAvatarAsync = vi.fn();
    const removeAvatarAsync = vi.fn();
    const changePasswordAsync = vi.fn();
    let setupOpts: { onSuccess?: (d: unknown) => void; onError?: (e: unknown) => void } = {};
    let enableOpts: { onSuccess?: (d: unknown) => void; onError?: (e: unknown) => void } = {};
    let disableOpts: { onSuccess?: () => void; onError?: (e: unknown) => void } = {};
    let deleteOpts: { onSuccess?: (r: { message?: string }) => Promise<void> | void; onError?: (e: unknown) => void } = {};

    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(QRCode.toDataURL).mockResolvedValue('data:image/png;base64,QR' as never);
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {writeText: vi.fn().mockResolvedValue(undefined)},
        });
        vi.spyOn(toast, 'info').mockReturnValue('t1');
        vi.spyOn(toast, 'success').mockReturnValue('t2');
        vi.spyOn(toast, 'error').mockReturnValue('t3');

        vi.mocked(useOwnProfile).mockReturnValue({
            data: {fullName: 'Pilot One', phoneNumber: '0901234567', revision: 4},
            isPending: false,
            error: null,
            refetch: vi.fn(),
        } as never);
        vi.mocked(useUpdateProfile).mockReturnValue({
            mutateAsync: updateProfileAsync.mockResolvedValue({}),
            isPending: false,
            error: null,
        } as never);
        vi.mocked(useAvatarMutations).mockReturnValue({
            upload: {mutateAsync: uploadAvatarAsync.mockResolvedValue({})},
            remove: {mutateAsync: removeAvatarAsync.mockResolvedValue({})},
        } as never);
        vi.mocked(useChangePassword).mockReturnValue({
            mutateAsync: changePasswordAsync.mockResolvedValue({}),
            isPending: false,
            error: null,
        } as never);
        vi.mocked(useTwoFactorStatus).mockReturnValue({
            data: {enabled: true, method: 'TOTP', maskedEmail: 'p***@uav.vn'},
            isPending: false,
        } as never);
        vi.mocked(useTwoFactorSetup).mockImplementation((opts?: unknown) => {
            setupOpts = (opts ?? {}) as typeof setupOpts;
            return {
                mutate: vi.fn(() =>
                    setupOpts.onSuccess?.({
                        method: 'TOTP',
                        secret: 'BASE32SECRET',
                        otpauthUri: 'otpauth://totp/UAV:pilot?secret=BASE32SECRET',
                        challengeToken: 'ch-1',
                        devOtpPreview: '123456',
                        message: 'Setup ready',
                    }),
                ),
                isPending: false,
            } as never;
        });
        vi.mocked(useEnableTwoFactor).mockImplementation((opts?: unknown) => {
            enableOpts = (opts ?? {}) as typeof enableOpts;
            return {
                mutate: vi.fn(() => enableOpts.onSuccess?.({method: 'TOTP'})),
                isPending: false,
            } as never;
        });
        vi.mocked(useDisableTwoFactor).mockImplementation((opts?: unknown) => {
            disableOpts = (opts ?? {}) as typeof disableOpts;
            return {
                mutate: vi.fn(() => disableOpts.onSuccess?.()),
                isPending: false,
            } as never;
        });
        vi.mocked(useAccountDeletionPolicy).mockReturnValue({
            data: {
                enabled: true,
                mode: 'ANONYMIZE',
                eligible: true,
                confirmationPhrase: 'DELETE',
                requirePassword: true,
                hasPassword: true,
                requireReason: false,
                noticeMessage: 'Account will be anonymized',
                activeMissionCount: 0,
                unpaidInvoiceCount: 0,
            },
            isPending: false,
            isError: false,
            refetch: vi.fn(),
        } as never);
        vi.mocked(useDeleteOwnAccount).mockImplementation((opts?: unknown) => {
            deleteOpts = (opts ?? {}) as typeof deleteOpts;
            return {
                mutate: vi.fn(() => void deleteOpts.onSuccess?.({message: 'Deleted'})),
                isPending: false,
            } as never;
        });
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('renders full OperationsProfilePanel and exercises profile save, avatar upload/remove, password change, 2FA setup/disable, and account deletion', async () => {
        const {container} = render(<OperationsProfilePanel/>);
        expect(screen.getByTitle('MISSION_VIEW').textContent).toBe('Xem nhiệm vụ được phép truy cập');

        // 1. Profile form update
        fireEvent.change(screen.getByLabelText(/admin\.profile\.fullName/), {target: {value: 'Pilot Updated'}});
        fireEvent.click(screen.getByRole('button', {name: 'admin.profile.save'}));
        await waitFor(() => expect(updateProfileAsync).toHaveBeenCalled());
        expect(screen.getByText('admin.profile.saved')).toBeTruthy();

        // 2. AvatarEditor: invalid file -> error, valid file -> upload, remove button
        const fileInput = container.querySelector('#ops-officer-avatar-file') as HTMLInputElement;
        fireEvent.change(fileInput, {target: {files: [new File(['x'], 'bad.txt', {type: 'text/plain'})]}});
        expect(screen.getByText('avatar.wrongType')).toBeTruthy();

        fireEvent.change(fileInput, {target: {files: [new File(['img'], 'ok.png', {type: 'image/png'})]}});
        await waitFor(() => expect(uploadAvatarAsync).toHaveBeenCalled());
        expect(screen.getByText('avatar.saved')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'avatar.remove'}));
        await waitFor(() => expect(removeAvatarAsync).toHaveBeenCalled());

        // 3. PasswordChangeCard modal submit -> done -> signInAgain calls logout
        fireEvent.click(screen.getByRole('button', {name: 'admin.profile.password.submit'}));
        fireEvent.change(document.getElementById('password-current')!, {target: {value: 'OldPass123!'}});
        fireEvent.change(document.getElementById('password-new')!, {target: {value: 'NewPass123!'}});
        fireEvent.change(document.getElementById('password-confirm')!, {target: {value: 'NewPass123!'}});
        fireEvent.submit(document.getElementById('password-current')!.closest('form')!);
        await waitFor(() => expect(changePasswordAsync).toHaveBeenCalled());
        fireEvent.click(screen.getByRole('button', {name: 'admin.profile.password.signInAgain'}));
        expect(logoutMock).toHaveBeenCalled();
        fireEvent.click(screen.getAllByRole('button', {name: 'common.close'})[0]);

        // 4. TwoFactorSettingsCard + TwoFactorSetupWizard (QR, copy secret, quick fill OTP, enable, disable)
        fireEvent.click(screen.getByRole('button', {name: /Google Authenticator/i}));
        fireEvent.click(screen.getByRole('button', {name: /Cấu hình lại TOTP/i}));
        expect(await screen.findByAltText('Mã QR Google Authenticator')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Sao chép'}));
        fireEvent.click(screen.getByRole('button', {name: 'Điền nhanh'}));
        fireEvent.click(screen.getByRole('button', {name: 'Xác nhận bật 2FA'}));
        expect(toast.success).toHaveBeenCalled();

        // Disable 2FA flow
        fireEvent.click(screen.getByRole('button', {name: 'Tắt 2FA'}));
        fireEvent.change(screen.getByPlaceholderText('Mật khẩu tài khoản'), {target: {value: 'Current123!'}});
        fireEvent.click(screen.getByRole('button', {name: 'Xác nhận tắt'}));
        expect(toast.info).toHaveBeenCalled();

        // 5. AccountDeletionCard modal -> fill phrase, password, reason -> confirm delete
        fireEvent.click(screen.getByRole('button', {name: 'accountDeletion.openAction'}));
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.change(screen.getByPlaceholderText('DELETE'), {target: {value: 'DELETE'}});
        fireEvent.change(screen.getByPlaceholderText('accountDeletion.passwordPlaceholder'), {target: {value: 'Current123!'}});
        fireEvent.change(screen.getByPlaceholderText('accountDeletion.reasonPlaceholder'), {target: {value: 'Done'}});
        fireEvent.click(screen.getByRole('button', {name: 'accountDeletion.confirmDelete'}));
        await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/'));
    });

    it('covers AccountDeletionCard loading, error, disabled, ineligible states and TwoFactorSettingsCard loading state', () => {
        vi.mocked(useTwoFactorStatus).mockReturnValue({data: undefined, isPending: true} as never);
        const {rerender} = render(<TwoFactorSettingsCard/>);
        expect(screen.getByRole('status')).toBeTruthy();

        vi.mocked(useAccountDeletionPolicy).mockReturnValue({data: undefined, isPending: true, isError: false, refetch: vi.fn()} as never);
        rerender(<AccountDeletionCard/>);
        expect(screen.getByText('accountDeletion.loading')).toBeTruthy();

        const refetch = vi.fn();
        vi.mocked(useAccountDeletionPolicy).mockReturnValue({data: undefined, isPending: false, isError: true, refetch} as never);
        rerender(<AccountDeletionCard/>);
        fireEvent.click(screen.getByRole('button', {name: 'common.retry'}));
        expect(refetch).toHaveBeenCalled();

        vi.mocked(useAccountDeletionPolicy).mockReturnValue({
            data: {enabled: false, mode: 'HARD_DELETE', noticeMessage: 'Disabled by admin'},
            isPending: false,
            isError: false,
            refetch,
        } as never);
        rerender(<AccountDeletionCard/>);
        expect(screen.getByText('Disabled by admin')).toBeTruthy();

        vi.mocked(useAccountDeletionPolicy).mockReturnValue({
            data: {
                enabled: true,
                mode: 'HARD_DELETE',
                eligible: false,
                ineligibleReason: 'Active missions exist',
                activeMissionCount: 2,
                unpaidInvoiceCount: 1,
            },
            isPending: false,
            isError: false,
            refetch,
        } as never);
        rerender(<AccountDeletionCard/>);
        expect(screen.getByText('Active missions exist')).toBeTruthy();
    });
});
