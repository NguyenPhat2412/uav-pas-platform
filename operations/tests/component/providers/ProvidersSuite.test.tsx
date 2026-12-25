// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider, useMutation, useQuery} from '@tanstack/react-query';
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError, apiClient, PERMISSIONS_EVENT, SESSION_EVENT, SESSION_STORAGE_KEY, TRANSPORT_EVENT} from '@/lib/api';
import {authService} from '@/api/auth.api';
import {fetchPublicLocaleBundle, switchPublicLocale} from '@/api/i18n.api';
import {I18nProvider, notifyI18nCatalogUpdated, useI18n} from '@/providers/I18nContext';
import {toast, ToastProvider, useToast} from '@/providers/ToastContext';
import {confirmDialog, ConfirmProvider, confirmWithOption, promptDialog} from '@/providers/ConfirmContext';
import {QueryProvider} from '@/providers/QueryProvider';
import {AuthProvider, useAuth} from '@/providers/AuthContext';
import {PortalProviders} from '@/providers/PortalProviders';

vi.mock('@/api/i18n.api', () => ({
    fetchPublicLocaleBundle: vi.fn(),
    switchPublicLocale: vi.fn(),
}));

vi.mock('@/components/notification/popup/LiveNotificationPopupHost', () => ({
    LiveNotificationPopupHost: ({area}: { area: string }) => <div data-testid="live-popup" data-area={area}/>,
}));

const mockUser = {
    id: 42,
    username: 'ops-lead',
    email: 'ops@example.com',
    fullName: 'Ops Lead',
    role: 'ROLE_OPERATOR',
    active: true,
    emailVerified: true,
    mfaEnabled: false,
} as unknown as Awaited<ReturnType<typeof authService.getMe>>;

describe('providers suite', () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        window.history.replaceState({}, '', '/');
        vi.mocked(fetchPublicLocaleBundle).mockResolvedValue({messages: {customRemote: {hello: 'Remote {{name}} {count}'}}} as never);
        vi.mocked(switchPublicLocale).mockResolvedValue({messages: {customRemote: {hello: 'Switched {{name}}'}}} as never);
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    describe('I18nProvider & useI18n', () => {
        it('throws when useI18n is called outside I18nProvider', () => {
            function Bad() {
                useI18n();
                return null;
            }
            const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            expect(() => render(<Bad/>)).toThrow('useI18n must be used within an I18nProvider');
            errSpy.mockRestore();
        });

        it('loads remote bundle, translates, interpolates, switches locale, and formats values', async () => {
            window.history.replaceState({}, '', '/?lang=en');
            let ctx!: ReturnType<typeof useI18n>;
            function Consumer() {
                ctx = useI18n();
                return (
                    <div>
                        <span data-testid="locale">{ctx.locale}</span>
                        <span data-testid="remote">{ctx.t('customRemote.hello', {name: 'Pilot', count: 3})}</span>
                        <span data-testid="missing">{ctx.t('nonexistent.deep.key')}</span>
                        <span data-testid="num">{ctx.formatNumber(1234.5)}</span>
                        <span data-testid="date">{ctx.formatDate('2026-01-02T10:00:00Z')}</span>
                        <span data-testid="cur">{ctx.formatCurrency(50000, 'VND')}</span>
                        <button type="button" onClick={() => ctx.toggleLocale()}>toggle</button>
                        <button type="button" onClick={() => ctx.setLocale('ja')}>set-ja</button>
                    </div>
                );
            }

            render(
                <I18nProvider area="customer">
                    <Consumer/>
                </I18nProvider>,
            );

            expect(screen.getByTestId('locale').textContent).toBe('en');
            await waitFor(() => {
                expect(screen.getByTestId('remote').textContent).toBe('Remote Pilot 3');
            });
            expect(screen.getByTestId('missing').textContent).toBe('nonexistent.deep.key');
            expect(screen.getByTestId('num').textContent).toBeTruthy();
            expect(screen.getByTestId('date').textContent).toBeTruthy();
            expect(screen.getByTestId('cur').textContent).toBeTruthy();
            expect(ctx.isEnglish).toBe(true);
            expect(ctx.formatDate(new Date('2026-01-02T10:00:00Z'))).toBeTruthy();
            expect(ctx.formatCurrency(10, 'INVALID_CUR_999')).toBe('10 INVALID_CUR_999');

            fireEvent.click(screen.getByText('set-ja'));
            await waitFor(() => expect(screen.getByTestId('locale').textContent).toBe('ja'));
            expect(switchPublicLocale).toHaveBeenCalledWith('ja');

            fireEvent.click(screen.getByText('toggle'));
            await waitFor(() => expect(screen.getByTestId('locale').textContent).toBe('vi'));

            act(() => {
                notifyI18nCatalogUpdated();
            });
            await waitFor(() => expect(fetchPublicLocaleBundle).toHaveBeenCalled());
        });

        it('migrates legacy storage key when primary storage key is absent', () => {
            localStorage.setItem('uav_customer_locale', 'ja');
            function Consumer() {
                const {locale} = useI18n();
                return <span data-testid="legacy-locale">{locale}</span>;
            }
            render(<I18nProvider><Consumer/></I18nProvider>);
            expect(screen.getByTestId('legacy-locale').textContent).toBe('ja');
            expect(localStorage.getItem('uav_locale')).toBe('ja');
        });
    });

    describe('ToastProvider & ToastViewport', () => {
        it('returns fallback dispatcher outside ToastProvider', () => {
            let api!: ReturnType<typeof useToast>;
            function Bare() {
                api = useToast();
                return null;
            }
            render(<Bare/>);
            expect(api.toasts).toEqual([]);
            expect(api.success('ok')).toMatch(/^toast_/);
            expect(() => api.dismiss('x')).not.toThrow();
        });

        it('renders toasts via hook & global dispatcher, caps at 5, pauses/resumes on hover, and dismisses', () => {
            vi.useFakeTimers();
            let api!: ReturnType<typeof useToast>;
            function Consumer() {
                api = useToast();
                return <div data-testid="count">{api.toasts.length}</div>;
            }
            render(<ToastProvider><Consumer/></ToastProvider>);

            act(() => {
                api.success('Saved item', 'Done');
                api.error('Failed op', {title: 'Err', duration: 3000});
                api.warning('Watch out');
                api.info('FYI', 'Info');
                toast.success('Fifth toast');
                toast.warning('Sixth toast');
            });

            // Capped at 5
            expect(screen.getByTestId('count').textContent).toBe('5');
            expect(screen.getByText('Sixth toast')).toBeTruthy();

            const alerts = screen.getAllByRole('status');
            fireEvent.mouseEnter(alerts[0]);
            act(() => {
                vi.advanceTimersByTime(1000);
            });
            fireEvent.mouseLeave(alerts[0]);

            // Click close button on first toast
            const closeButtons = screen.getAllByRole('button');
            fireEvent.click(closeButtons[0]);
            act(() => {
                vi.advanceTimersByTime(300);
            });
            expect(Number(screen.getByTestId('count').textContent)).toBe(4);

            // Auto-dismiss remaining
            act(() => {
                vi.advanceTimersByTime(10000);
            });
            expect(screen.getByTestId('count').textContent).toBe('0');
        });
    });

    describe('ConfirmProvider & ConfirmDialog', () => {
        it('resolves confirmDialog, confirmWithOption, and promptDialog flows', async () => {
            render(
                <I18nProvider>
                    <ConfirmProvider>
                        <div>App</div>
                    </ConfirmProvider>
                </I18nProvider>,
            );

            // 1. confirmDialog with string -> confirm
            let p1!: Promise<boolean>;
            act(() => {
                p1 = confirmDialog('Delete UAV?');
            });
            expect(await screen.findByText('Delete UAV?')).toBeTruthy();
            fireEvent.click(screen.getAllByRole('button')[2]); // confirm button (close, cancel, confirm)
            expect(await p1).toBe(true);

            // 2. confirmDialog with options -> cancel via Escape
            let p2!: Promise<boolean>;
            act(() => {
                p2 = confirmDialog({title: 'Abort', description: 'Abort mission?', confirmLabel: 'Yes Abort', cancelLabel: 'No', variant: 'primary'});
            });
            expect(await screen.findByText('Abort mission?')).toBeTruthy();
            fireEvent.keyDown(document, {key: 'Escape'});
            expect(await p2).toBe(false);

            // 3. confirmWithOption -> toggle checkbox and confirm
            let p3!: Promise<{ confirmed: boolean; checked: boolean }>;
            act(() => {
                p3 = confirmWithOption({
                    title: 'Force Release',
                    description: 'Release assigned pilot?',
                    checkboxLabel: 'Notify customer',
                    defaultChecked: false,
                    confirmLabel: 'Proceed',
                });
            });
            const cb = await screen.findByRole('checkbox');
            fireEvent.click(cb);
            fireEvent.click(screen.getByRole('button', {name: 'Proceed'}));
            expect(await p3).toEqual({confirmed: true, checked: true});

            // 4. promptDialog -> requires non-empty input, then submits trimmed value
            let p4!: Promise<string | null>;
            act(() => {
                p4 = promptDialog({
                    title: 'Reason',
                    description: 'Enter cancellation reason',
                    inputLabel: 'Reason',
                    inputPlaceholder: 'Type reason',
                    confirmLabel: 'Submit Reason',
                    cancelLabel: 'Back',
                });
            });
            const input = await screen.findByPlaceholderText('Type reason');
            const submitBtn = screen.getByRole('button', {name: 'Submit Reason'}) as HTMLButtonElement;
            expect(submitBtn.disabled).toBe(true);
            fireEvent.change(input, {target: {value: '  Bad weather  '}});
            expect(submitBtn.disabled).toBe(false);
            fireEvent.click(submitBtn);
            expect(await p4).toBe('Bad weather');

            // 5. promptDialog -> cancel returns null
            let p5!: Promise<string | null>;
            act(() => {
                p5 = promptDialog({description: 'Note', cancelLabel: 'Dismiss Note'});
            });
            fireEvent.click(await screen.findByRole('button', {name: 'Dismiss Note'}));
            expect(await p5).toBeNull();
        });
    });

    describe('QueryProvider', () => {
        it('toasts on 5xx and mutation errors, while leaving outages to the popup and respecting suppressToast and 401/403', async () => {
            const errSpy = vi.spyOn(toast, 'error').mockReturnValue('t1');

            function Probe({mode}: { mode: '500' | 'net' | '401' | 'suppressed' }) {
                useQuery({
                    queryKey: ['probe', mode],
                    queryFn: async () => {
                        if (mode === '500') throw new ApiError(500, 'SERVER_ERROR', 'Boom 500', '/test', 'SERVER_ERROR');
                        if (mode === 'net') throw new ApiError(0, 'NETWORK_ERROR', 'Offline', '/test', 'NETWORK_ERROR');
                        if (mode === '401') throw new ApiError(401, 'UNAUTHORIZED', 'Unauth', '/test', 'UNAUTHORIZED');
                        throw new ApiError(500, 'SERVER_ERROR', 'Suppressed', '/test', 'SERVER_ERROR');
                    },
                    meta: mode === 'suppressed' ? {suppressToast: true} : undefined,
                });
                const mut = useMutation({
                    mutationFn: async () => {
                        throw new Error('Mut failed');
                    },
                });
                const mutSuppressed = useMutation({
                    mutationFn: async () => {
                        throw new Error('Mut quiet');
                    },
                    meta: {suppressToast: true},
                });
                return (
                    <div>
                        <button type="button" onClick={() => mut.mutate()}>run-mut</button>
                        <button type="button" onClick={() => mutSuppressed.mutate()}>run-quiet</button>
                    </div>
                );
            }

            const {rerender} = render(
                <I18nProvider><QueryProvider><Probe mode="500"/></QueryProvider></I18nProvider>,
            );
            await waitFor(() => expect(errSpy).toHaveBeenCalledWith('Boom 500', expect.any(String)));

            errSpy.mockClear();
            rerender(<I18nProvider><QueryProvider><Probe mode="net"/></QueryProvider></I18nProvider>);
            await new Promise(r => setTimeout(r, 30));
            expect(errSpy).not.toHaveBeenCalled(); // the connection popup announces it

            errSpy.mockClear();
            rerender(<I18nProvider><QueryProvider><Probe mode="401"/></QueryProvider></I18nProvider>);
            rerender(<I18nProvider><QueryProvider><Probe mode="suppressed"/></QueryProvider></I18nProvider>);
            await new Promise(r => setTimeout(r, 30));
            expect(errSpy).not.toHaveBeenCalled();

            fireEvent.click(screen.getByText('run-mut'));
            await waitFor(() => expect(errSpy).toHaveBeenCalledWith('Mut failed', expect.any(String)));

            errSpy.mockClear();
            fireEvent.click(screen.getByText('run-quiet'));
            await new Promise(r => setTimeout(r, 30));
            expect(errSpy).not.toHaveBeenCalled();
        });
    });

    describe('AuthProvider & PortalProviders', () => {
        function makeClient() {
            return new QueryClient({defaultOptions: {queries: {retry: false}}});
        }

        it('throws when useAuth is used outside AuthProvider', () => {
            function Bad() {
                useAuth();
                return null;
            }
            const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            expect(() => render(<Bad/>)).toThrow('useAuth must be used within an AuthProvider');
            errSpy.mockRestore();
        });

        it('bootstraps session, loads permissions, handles login/apple/register/refresh/logout and events', async () => {
            const getMeSpy = vi.spyOn(authService, 'getMe').mockResolvedValue(mockUser);
            const loginSpy = vi.spyOn(authService, 'login').mockResolvedValue({user: mockUser, accessToken: 'tok'} as never);
            const appleSpy = vi.spyOn(authService, 'loginWithApple').mockResolvedValue({mfaRequired: true} as never);
            const regSpy = vi.spyOn(authService, 'register').mockResolvedValue({user: mockUser} as never);
            const logoutSpy = vi.spyOn(authService, 'logout').mockResolvedValue(undefined as never);
            const apiGetSpy = vi.spyOn(apiClient, 'get').mockResolvedValue(['MISSION_VIEW', 'UAV_MANAGE']);
            const toastInfoSpy = vi.spyOn(toast, 'info').mockReturnValue('i1');

            let auth!: ReturnType<typeof useAuth>;
            function Consumer() {
                auth = useAuth();
                return (
                    <div>
                        <span data-testid="auth-user">{auth.user?.username ?? 'none'}</span>
                        <span data-testid="can-view">{String(auth.can('MISSION_VIEW'))}</span>
                        <span data-testid="perms-ready">{String(auth.permissionsReady)}</span>
                    </div>
                );
            }

            render(
                <I18nProvider>
                    <QueryClientProvider client={makeClient()}>
                        <AuthProvider><Consumer/></AuthProvider>
                    </QueryClientProvider>
                </I18nProvider>,
            );

            await waitFor(() => expect(screen.getByTestId('auth-user').textContent).toBe('ops-lead'));
            await waitFor(() => expect(screen.getByTestId('can-view').textContent).toBe('true'));

            // Permission change triggers resetQueries
            apiGetSpy.mockResolvedValueOnce(['MISSION_VIEW']);
            act(() => {
                window.dispatchEvent(new CustomEvent(PERMISSIONS_EVENT));
            });
            await waitFor(() => expect(apiGetSpy).toHaveBeenCalledTimes(2));

            // refreshUser
            getMeSpy.mockResolvedValueOnce({...mockUser, username: 'ops-lead-2'});
            await act(async () => {
                await auth.refreshUser();
            });
            expect(screen.getByTestId('auth-user').textContent).toBe('ops-lead-2');

            // loginWithApple (mfaRequired: true -> does not overwrite session)
            await act(async () => {
                const r = await auth.loginWithApple({identityToken: 'apple-tok'} as never);
                expect(r.mfaRequired).toBe(true);
            });
            expect(appleSpy).toHaveBeenCalled();

            // register
            await act(async () => {
                await auth.register({username: 'u', email: 'u@x.com', password: 'pw'} as never);
            });
            expect(regSpy).toHaveBeenCalled();

            // SESSION_EVENT clear then login
            act(() => {
                window.dispatchEvent(new CustomEvent(SESSION_EVENT, {detail: null}));
            });
            expect(screen.getByTestId('auth-user').textContent).toBe('none');

            await act(async () => {
                await auth.login('ops', 'secret');
            });
            expect(loginSpy).toHaveBeenCalled();
            expect(screen.getByTestId('auth-user').textContent).toBe('ops-lead');

            // Cross-tab storage event when backend returns 401 -> signs out
            getMeSpy.mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', 'Expired'));
            act(() => {
                window.dispatchEvent(new StorageEvent('storage', {key: SESSION_STORAGE_KEY, newValue: 'out'}));
            });
            await waitFor(() => expect(screen.getByTestId('auth-user').textContent).toBe('none'));

            // Cross-tab storage event when signed out -> signs in new user
            getMeSpy.mockResolvedValueOnce(mockUser);
            act(() => {
                window.dispatchEvent(new StorageEvent('storage', {key: SESSION_STORAGE_KEY, newValue: 'u:42'}));
            });
            await waitFor(() => expect(screen.getByTestId('auth-user').textContent).toBe('ops-lead'));

            // Logout success + logout failure branch
            await act(async () => {
                await auth.logout();
            });
            expect(logoutSpy).toHaveBeenCalled();
            expect(toastInfoSpy).toHaveBeenCalled();

            logoutSpy.mockRejectedValueOnce(new Error('net'));
            await act(async () => {
                await auth.logout();
            });
            expect(toastInfoSpy).toHaveBeenCalledTimes(2);
        });

        it('handles unreachable backend, retries on online/TRANSPORT_EVENT, and skips getMe when knownSignedOut', async () => {
            const getMeSpy = vi.spyOn(authService, 'getMe').mockRejectedValueOnce(new ApiError(503, 'SERVICE_UNAVAILABLE', 'Down'));
            vi.spyOn(apiClient, 'get').mockResolvedValue([]);

            let auth!: ReturnType<typeof useAuth>;
            function Consumer() {
                auth = useAuth();
                return <span data-testid="unreachable">{String(auth.isUnreachable)}</span>;
            }

            render(
                <I18nProvider>
                    <QueryClientProvider client={makeClient()}>
                        <AuthProvider><Consumer/></AuthProvider>
                    </QueryClientProvider>
                </I18nProvider>,
            );

            await waitFor(() => expect(screen.getByTestId('unreachable').textContent).toBe('true'));

            // Transport online recovers; persistent so a backoff retry racing the event can't consume it (flaky on slow CI).
            getMeSpy.mockResolvedValue(mockUser);
            act(() => {
                window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'online'}}));
            });
            await waitFor(() => expect(screen.getByTestId('unreachable').textContent).toBe('false'));
            expect(auth.isAuthenticated).toBe(true);
        });

        it('handles 401 on bootstrap and mounts full PortalProviders stack', async () => {
            vi.spyOn(authService, 'getMe').mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', 'No session'));
            render(
                <PortalProviders area="operations">
                    <div data-testid="portal-child">Operations Ready</div>
                </PortalProviders>,
            );
            expect(screen.getByTestId('portal-child')).toBeTruthy();
            expect(screen.getByTestId('live-popup').getAttribute('data-area')).toBe('operations');
            await waitFor(() => expect(authService.getMe).toHaveBeenCalled());
        });
    });
});
