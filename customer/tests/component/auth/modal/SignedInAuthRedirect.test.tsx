// @vitest-environment jsdom
import {cleanup, render} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const mocks = vi.hoisted(() => ({
    params: new URLSearchParams(),
    replace: vi.fn(),
    auth: {isAuthenticated: true, isLoading: false},
}));
const router = vi.hoisted(() => ({replace: (href: string) => mocks.replace(href)}));

vi.mock('next/navigation', () => ({useRouter: () => router, useSearchParams: () => mocks.params}));
vi.mock('@/providers/AuthContext', () => ({useAuth: () => mocks.auth}));

import {SignedInAuthRedirect} from '@/components/auth/modal/SignedInAuthRedirect';

const visit = (query: string) => {
    mocks.params = new URLSearchParams(query);
    return render(<SignedInAuthRedirect/>);
};

beforeEach(() => {
    mocks.replace.mockReset();
    mocks.auth = {isAuthenticated: true, isLoading: false};
});
afterEach(cleanup);

describe('SignedInAuthRedirect', () => {
    it.each([
        ['auth=login', '/customer/dashboard'],
        ['auth=register', '/customer/dashboard'],
        ['auth=login&next=/customer/missions/2?tab=x', '/customer/missions/2?tab=x'],
        ['auth=login&next=https://evil.example/customer', '/customer/dashboard'],
    ])('forwards a live session on ?%s', (query, target) => {
        visit(query);
        expect(mocks.replace).toHaveBeenCalledExactlyOnceWith(target);
    });

    it('never forwards to a portal that keeps its own session, nor outside the login entry', () => {
        for (const query of ['auth=login&next=/admin/dashboard', 'auth=login&next=/operations/overview', 'auth=forgot', '']) {
            visit(query);
            cleanup();
        }
        expect(mocks.replace).not.toHaveBeenCalled();
    });

    it('waits for the session check and leaves a sign-in made on this page to the dialog', () => {
        mocks.auth = {isAuthenticated: false, isLoading: true};
        const {rerender} = visit('auth=login');
        mocks.auth = {isAuthenticated: false, isLoading: false};
        rerender(<SignedInAuthRedirect/>);
        mocks.auth = {isAuthenticated: true, isLoading: false};
        rerender(<SignedInAuthRedirect/>);
        expect(mocks.replace).not.toHaveBeenCalled();
    });
});
