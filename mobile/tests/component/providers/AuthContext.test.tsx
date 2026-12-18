import React, {type ReactNode} from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {act, renderHook, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {AuthProvider, useAuth, useOptionalAuth} from '@/providers/AuthContext';
import {ApiError} from '@/lib/api/core';
import type {AuthResponse, UserResponse} from '@/shared/types/auth.types';
import {authService, permissionService} from '@/api/auth.api';
import {notificationsService} from '@/api/notifications.api';
import {sessionStore} from '@/lib/api/session';

const s = vi.hoisted(() => ({
    hasSession: true,
    ended: null as null | ((reason: string) => void),
    tokens: {accessToken: 'a', refreshToken: 'r'} as {accessToken: string; refreshToken: string} | null,
    pushEndpoint: null as string | null,
}));

vi.mock('@/api/auth.api', () => ({
    authService: {me: vi.fn(), login: vi.fn(), google: vi.fn(), loginWithApple: vi.fn(), logout: vi.fn(async () => undefined)},
    permissionService: {mine: vi.fn(async () => ['MISSION_VIEW', 'MISSION_CREATE'])},
}));
vi.mock('@/api/notifications.api', () => ({notificationsService: {unregisterPushEndpoint: vi.fn(async () => undefined)}}));
vi.mock('@/lib/api/session', () => ({
    restoreSession: vi.fn(async () => s.hasSession),
    onSessionTokenChanged: vi.fn(() => () => undefined),
    registerSessionRefresher: vi.fn(),
    requestSessionRefresh: vi.fn(async () => null),
    onSessionEnded: (listener: (reason: string) => void) => {
        s.ended = listener;
        return () => { s.ended = null; };
    },
    sessionStore: {
        read: () => s.tokens,
        save: vi.fn(async (tokens: {accessToken: string; refreshToken: string}) => { s.tokens = tokens; }),
        clear: vi.fn(async () => { s.tokens = null; s.ended?.('signed-out'); }),
    },
}));
vi.mock('@/lib/storage/query-cache', () => ({
    clearQueryCache: vi.fn(async () => undefined),
    persistQueryCache: vi.fn(() => () => undefined),
    restoreQueryCache: vi.fn(async () => undefined),
}));
vi.mock('@/lib/storage/preferences', () => ({
    readSavedPortal: vi.fn(async () => 'operations'),
    savePortal: vi.fn(async () => undefined),
    clearPortal: vi.fn(async () => undefined),
    readSavedPushEndpoint: vi.fn(async () => s.pushEndpoint),
    savePushEndpoint: vi.fn(async () => undefined),
}));


const user = (over: Partial<UserResponse> = {}): UserResponse => ({id: 7, username: 'pilot7', email: 'p@example.com', role: 'ROLE_OPERATOR', status: 'ACTIVE', ...over});
const response = (over: Partial<AuthResponse> = {}): AuthResponse => ({accessToken: 'A2', refreshToken: 'R2', tokenType: 'Bearer', user: user(), ...over});

function setup() {
    const client = new QueryClient({defaultOptions: {queries: {retry: false}}});
    const wrapper = ({children}: {children: ReactNode}) => (
        <QueryClientProvider client={client}><AuthProvider>{children}</AuthProvider></QueryClientProvider>
    );
    return renderHook(() => useAuth(), {wrapper});
}

describe('AuthProvider', () => {
    beforeEach(() => {
        s.hasSession = true;
        s.tokens = {accessToken: 'a', refreshToken: 'r'};
        s.pushEndpoint = null;
        vi.mocked(authService.me).mockResolvedValue(user());
    });

    test('restores a saved session and loads permissions', async () => {
        const {result} = setup();
        expect(result.current.status).toBe('loading');
        await waitFor(() => expect(result.current.status).toBe('signed-in'));
        await waitFor(() => expect(result.current.permissionsReady).toBe(true));
        expect(result.current.can('MISSION_VIEW')).toBe(true);
        expect(result.current.can('ADMIN')).toBe(false);
        expect(result.current.activePortal).toBe('operations');
    });

    test('no saved session means signed out', async () => {
        s.hasSession = false;
        const {result} = setup();
        await waitFor(() => expect(result.current.status).toBe('signed-out'));
    });

    test('an unreachable server keeps the session and retry tries again', async () => {
        vi.mocked(authService.me).mockRejectedValueOnce(new ApiError(503, 'Unavailable', 'down'));
        const {result} = setup();
        await waitFor(() => expect(result.current.status).toBe('unreachable'));
        act(() => result.current.retry());
        await waitFor(() => expect(result.current.status).toBe('signed-in'));
    });

    test('a rejected session is cleared', async () => {
        vi.mocked(authService.me).mockRejectedValueOnce(new ApiError(401, 'Unauthorized', 'expired'));
        const {result} = setup();
        await waitFor(() => expect(result.current.status).toBe('signed-out'));
        expect(sessionStore.clear).toHaveBeenCalledWith('expired');
    });

    test('login, MFA, Google and Apple sign-in', async () => {
        s.hasSession = false;
        const {result} = setup();
        await waitFor(() => expect(result.current.status).toBe('signed-out'));

        vi.mocked(authService.login).mockResolvedValueOnce(response({mfaRequired: true, accessToken: undefined}));
        await act(async () => { await result.current.login(' pilot7 ', 'secret'); });
        expect(result.current.status).toBe('signed-out');
        expect(authService.login).toHaveBeenCalledWith({usernameOrEmail: 'pilot7', password: 'secret'});

        vi.mocked(authService.google).mockResolvedValueOnce(response({mfaMethod: 'PENDING_APPROVAL', accessToken: undefined}));
        await act(async () => { await result.current.loginWithGoogle('id-token'); });
        expect(result.current.status).toBe('signed-out');

        vi.mocked(authService.loginWithApple).mockResolvedValueOnce(response({user: user({id: 8, role: 'ROLE_CUSTOMER'})}));
        await act(async () => { await result.current.loginWithApple({identityToken: 't'} as never); });
        expect(result.current.status).toBe('signed-in');
        expect(result.current.user?.id).toBe(8);

        vi.mocked(authService.login).mockResolvedValueOnce(response());
        await act(async () => { await result.current.login('pilot7', 'secret'); });
        expect(result.current.user?.id).toBe(7);

        await expect(result.current.completeAuth(response({mfaRequired: true}))).rejects.toThrow();
    });

    test('switching portal falls back to customer for customers', async () => {
        vi.mocked(authService.me).mockResolvedValue(user({role: 'ROLE_CUSTOMER'}));
        const {result} = setup();
        await waitFor(() => expect(result.current.status).toBe('signed-in'));
        await act(async () => { await result.current.switchPortal('operations'); });
        expect(result.current.activePortal).toBe('customer');
    });

    test('refreshUser only accepts the same account; logout unregisters push and signs out', async () => {
        s.pushEndpoint = 'expo://push/1';
        const {result} = setup();
        await waitFor(() => expect(result.current.status).toBe('signed-in'));
        vi.mocked(authService.me).mockResolvedValueOnce(user({fullName: 'Tên mới'}));
        await act(async () => { await result.current.refreshUser(); });
        expect(result.current.user?.fullName).toBe('Tên mới');
        vi.mocked(authService.me).mockResolvedValueOnce(user({id: 99, fullName: 'Người khác'}));
        await act(async () => { await result.current.refreshUser(); });
        expect(result.current.user?.fullName).toBe('Tên mới');

        await act(async () => { await result.current.logout(); });
        expect(notificationsService.unregisterPushEndpoint).toHaveBeenCalledWith('expo://push/1');
        expect(authService.logout).toHaveBeenCalledWith('r');
        expect(result.current.status).toBe('signed-out');
    });

    test('revoked permissions (403) leave nothing allowed', async () => {
        vi.mocked(permissionService.mine).mockRejectedValue(new ApiError(403, 'Forbidden', 'revoked'));
        const {result} = setup();
        await waitFor(() => expect(result.current.status).toBe('signed-in'));
        await waitFor(() => expect(vi.mocked(permissionService.mine)).toHaveBeenCalled());
        expect(result.current.permissionsReady).toBe(false);
        expect(result.current.can('MISSION_VIEW')).toBe(false);
    });

    test('useAuth outside the provider throws; useOptionalAuth returns undefined', () => {
        expect(() => renderHook(() => useAuth())).toThrow();
        expect(renderHook(() => useOptionalAuth()).result.current).toBeUndefined();
    });
});
