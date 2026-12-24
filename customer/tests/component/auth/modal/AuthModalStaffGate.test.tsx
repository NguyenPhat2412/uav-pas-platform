// @vitest-environment jsdom
import {cleanup, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

const mocks = vi.hoisted(() => ({searchParams: new URLSearchParams()}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: vi.fn(), replace: vi.fn()}),
    usePathname: () => '/',
    useSearchParams: () => mocks.searchParams,
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({completeAuth: vi.fn(), login: vi.fn(), user: null, isLoading: false}),
}));
vi.mock('@/providers/I18nContext', () => ({useI18n: () => ({t: (k: string) => k})}));
vi.mock('@/providers/ToastContext', () => ({toast: {success: vi.fn(), info: vi.fn(), error: vi.fn()}}));
vi.mock('@/hooks/useDialogFocusTrap', () => ({useDialogFocusTrap: vi.fn()}));
vi.mock('@/hooks/useAuthFlow', () => ({useAuthFlow: () => ({loginWithGoogle: vi.fn(), loginWithApple: vi.fn()})}));
vi.mock('@/components/auth/social/GoogleSignInButton', () => ({
    GoogleSignInButton: () => <button type="button">google-sign-in</button>,
}));
vi.mock('@/components/auth/social/AppleSignInButton', () => ({AppleSignInButton: () => null}));

import {AuthModalPopup} from '@/components/auth/modal/AuthModalPopup';

afterEach(cleanup);

describe('AuthModalPopup staff gate', () => {
    it('keeps Google but opens login only (no register) when next points at /admin', () => {
        mocks.searchParams = new URLSearchParams('auth=register&next=/admin/dashboard');
        render(<AuthModalPopup/>);
        // Admin accounts have no password: Google is their only way in.
        expect(screen.getByRole('button', {name: 'google-sign-in'})).toBeTruthy();
        expect(screen.getByText('UAV PAS · CỔNG NỘI BỘ')).toBeTruthy();
        expect(screen.getByText('Đăng nhập cổng nội bộ')).toBeTruthy();
        expect(document.getElementById('auth-login-user')).not.toBeNull();
        expect(document.getElementById('auth-reg-username')).toBeNull();
        expect(screen.queryByRole('button', {name: /Đăng ký/})).toBeNull();
    });

    it('keeps Google for partners when next points at /operations', () => {
        mocks.searchParams = new URLSearchParams('auth=login&next=/operations/overview');
        render(<AuthModalPopup/>);
        expect(screen.getByRole('button', {name: 'google-sign-in'})).toBeTruthy();
        expect(screen.getByText('UAV PAS · CỔNG XÁC THỰC')).toBeTruthy();
    });
});
