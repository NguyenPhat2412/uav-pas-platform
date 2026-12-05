// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AuthModalPopup, openAuthModal} from '@/components/auth/modal/AuthModalPopup';
import type {AuthResponse} from '@/types/auth.types';

const completeAuthMock = vi.fn();
const pushMock = vi.fn();
const toastMock = {success: vi.fn(), info: vi.fn()};

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: pushMock, replace: vi.fn()}),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({completeAuth: completeAuthMock, user: null, isLoading: false}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k}),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastMock.success(...a),
        info: (...a: unknown[]) => toastMock.info(...a),
    },
}));
vi.mock('@/hooks/useDialogFocusTrap', () => ({useDialogFocusTrap: vi.fn()}));
vi.mock('@/components/auth/steps/AuthLoginStep', () => ({
    AuthLoginStep: ({onSignInResult, onForgotPassword}: {
        onSignInResult: (res: AuthResponse, email: string) => void;
        onForgotPassword: () => void;
    }) => (
        <div>
            <button
                type="button"
                onClick={() => onSignInResult({
                    mfaRequired: true,
                    mfaMethod: 'EMAIL',
                    challengeToken: 'ch-1',
                    maskedEmail: 'a***@uav.vn',
                } as AuthResponse, 'a@uav.vn')}
            >
                trigger-mfa
            </button>
            <button
                type="button"
                onClick={() => onSignInResult({
                    user: {id: 1, username: 'admin', role: 'ROLE_ADMIN'},
                } as AuthResponse, 'admin@uav.vn')}
            >
                trigger-admin
            </button>
            <button
                type="button"
                onClick={() => onSignInResult({
                    user: {id: 2, username: 'pilot', role: 'ROLE_PILOT'},
                } as AuthResponse, 'pilot@uav.vn')}
            >
                trigger-customer
            </button>
            <button type="button" onClick={onForgotPassword}>forgot</button>
        </div>
    ),
}));
vi.mock('@/components/auth/steps/AuthVerificationStep', () => ({
    AuthVerificationStep: ({onVerified}: {onVerified: (res: AuthResponse, msg: string) => void}) => (
        <button
            type="button"
            onClick={() => onVerified({user: {id: 2, username: 'pilot', role: 'ROLE_PILOT'}} as AuthResponse, 'Welcome')}
        >
            complete-otp
        </button>
    ),
}));
vi.mock('@/components/auth/steps/AuthPortalSelectStep', () => ({
    AuthPortalSelectStep: ({portals, onSelectPortal}: {portals: string[]; onSelectPortal: (p: string) => void}) => (
        <div>
            <span data-testid="portals">{portals.join(',')}</span>
            <button type="button" onClick={() => onSelectPortal('/customer/dashboard')}>pick-customer</button>
        </div>
    ),
}));
vi.mock('@/components/auth/steps/AuthPasswordRecoveryStep', () => ({
    AuthPasswordRecoveryStep: () => <div data-testid="recovery-step" />,
}));
vi.mock('@/components/auth/steps/AuthRegisterStep', () => ({
    AuthRegisterStep: () => <div data-testid="register-step" />,
}));

describe('AuthModalPopup', () => {
    afterEach(cleanup);
    beforeEach(() => {
        completeAuthMock.mockClear();
        pushMock.mockClear();
        toastMock.success.mockClear();
        toastMock.info.mockClear();
    });

    it('opens with booking context, transitions through MFA, and prevents ROLE_PILOT from redirecting to /admin', () => {
        render(<AuthModalPopup />);
        expect(screen.queryByRole('dialog')).toBeNull();

        act(() => {
            openAuthModal('login', '/admin/users', {
                title: 'LiDAR Survey',
                unitsSummary: '2 ha',
                totalFormatted: '3.000.000 ₫',
                escrowDays: 7,
            });
        });
        expect(screen.getByRole('dialog')).toBeTruthy();
        expect(screen.getByText(/LiDAR Survey/)).toBeTruthy();

        fireEvent.click(screen.getByText('trigger-mfa'));
        expect(toastMock.info).toHaveBeenCalled();

        fireEvent.click(screen.getByText('complete-otp'));
        expect(completeAuthMock).toHaveBeenCalledTimes(1);
        // ROLE_PILOT cannot enter /admin/users -> safely falls back to /customer/dashboard
        expect(pushMock).toHaveBeenCalledWith('/customer/dashboard');
    });

    it('shows portal selection step for multi-portal ROLE_ADMIN when no next path is set', () => {
        render(<AuthModalPopup />);
        act(() => openAuthModal('login'));
        fireEvent.click(screen.getByText('trigger-admin'));
        expect(screen.getByTestId('portals').textContent).toBe('admin,operations,customer');
        fireEvent.click(screen.getByText('pick-customer'));
        expect(pushMock).toHaveBeenCalledWith('/customer/dashboard');
    });
});
