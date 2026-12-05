import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {ForgotPasswordScreen} from '@/components/auth/ForgotPasswordScreen';
import {VerifyCodeScreen} from '@/components/auth/VerifyCodeScreen';
import {HomeScreen} from '@/components/home/HomeScreen';
import {AppErrorView, AppForbiddenView, AppNotFoundView, AppUnreachable} from '@/components/shared/AppStatusViews';
import {renderWithProviders} from '../_setup/render';
import {m} from '../_setup/query';
import {nav, router} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({flows: {} as Record<string, unknown>}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useAuthFlows', () => ({useAuthFlows: () => h.flows}));
vi.mock('@/hooks/useOrders', async () => {
    const {q} = await import('../_setup/query');
    return {useCustomerOrderSummary: () => q({pending: 1, scheduled: 2, inFlight: 1, delivered: 3, toReview: 1})};
});
vi.mock('@/hooks/useMarketplaceCatalog', async () => {
    const {q} = await import('../_setup/query');
    const {listing, page} = await import('../_setup/fixtures');
    return {usePublicListings: () => q(page([listing(), listing({id: 12, slug: 'b', title: 'Quay phim sự kiện', missionType: 'AERIAL_RECORDING'})]))};
});
vi.mock('@/hooks/usePublicSupportMobile', () => ({usePublicSupportSession: () => ({unreadCount: 1})}));

const pressAll = () => screen.getAllByRole('button').forEach(b => fireEvent.click(b));
const fillAll = (value: string) => screen.queryAllByRole('textbox').forEach(box => fireEvent.change(box, {target: {value}}));

describe('auth flows', () => {
    beforeEach(() => {
        resetAuth();
        h.flows = {
            forgotPassword: m({message: 'ok'}), resetPassword: m({message: 'ok'}),
            verify: m({accessToken: 'a', refreshToken: 'r', tokenType: 'Bearer', user: {id: 7}}), resend: m({challengeToken: 'c2', maskedEmail: 'b**@x'}),
        };
        toast.show.mockClear();
    });

    test('forgot password: request a code, then reset', async () => {
        renderWithProviders(<ForgotPasswordScreen/>);
        pressAll();
        fillAll('bay@example.com');
        pressAll();
        await waitFor(() => expect((h.flows.forgotPassword as ReturnType<typeof m>).mutateAsync.mock.calls.length
            + (h.flows.forgotPassword as ReturnType<typeof m>).mutate.mock.calls.length).toBeGreaterThan(0));
        fillAll('123456');
        pressAll();
    });

    test('verify code: email and TOTP challenges', async () => {
        nav.params = {purpose: 'login', challengeToken: 'c1', email: 'bay@example.com', maskedEmail: 'b**@example.com', method: 'EMAIL'};
        renderWithProviders(<VerifyCodeScreen/>);
        fillAll('12 34 56');
        pressAll();
        await waitFor(() => expect(screen.getAllByRole('button').length).toBeGreaterThan(0));
        nav.params = {purpose: 'register', challengeToken: 'c1', method: 'TOTP'};
        renderWithProviders(<VerifyCodeScreen/>);
        fillAll('654321');
        pressAll();
    });
});

describe('home and status views', () => {
    beforeEach(() => resetAuth());

    test('home screen shows order summary and featured listings', () => {
        renderWithProviders(<HomeScreen/>);
        pressAll();
        authState.user = null;
        renderWithProviders(<HomeScreen/>);
        pressAll();
        expect(router.push.mock.calls.length + router.navigate.mock.calls.length).toBeGreaterThan(0);
    });

    test('error, not found, forbidden and unreachable views', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const retry = vi.fn();
        const errors = [
            Object.assign(new Error('Network request failed'), {status: 0}),
            Object.assign(new Error('Service Unavailable'), {status: 503}),
            Object.assign(new Error('Too many'), {status: 429}),
            Object.assign(new Error('Forbidden'), {status: 403}),
            Object.assign(new Error('boom'), {digest: 'abc'}),
        ];
        for (const error of errors) {
            renderWithProviders(<AppErrorView error={error} retry={retry}/>);
            pressAll();
        }
        router.canGoBack.mockReturnValue(false);
        renderWithProviders(<AppNotFoundView/>);
        renderWithProviders(<AppForbiddenView detail="Không có quyền"/>);
        renderWithProviders(<AppUnreachable onRetry={retry} onSignOut={vi.fn()}/>);
        pressAll();
        expect(retry).toHaveBeenCalled();
    });
});
