// @vitest-environment jsdom
import {QueryClient, QueryClientProvider, useMutation, useQuery} from '@tanstack/react-query';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AuthProvider, useAuth} from '@/providers/AuthContext';
import {I18nProvider, notifyI18nCatalogUpdated, useI18n} from '@/providers/I18nContext';
import {ToastProvider, toast, useToast} from '@/providers/ToastContext';
import {ConfirmProvider, confirmDialog, confirmWithOption, promptDialog} from '@/providers/ConfirmContext';
import {QueryProvider} from '@/providers/QueryProvider';
import {PortalProviders} from '@/providers/PortalProviders';
import {ApiError, PERMISSIONS_EVENT, SESSION_EVENT, SESSION_STORAGE_KEY, TRANSPORT_EVENT, setAuthSession} from '@/lib/api';

vi.mock('@/components/notification/popup/LiveNotificationPopupHost', () => ({
    LiveNotificationPopupHost: ({area}: {area: string}) => <div data-testid={`live-popup-${area}`} />,
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('Providers Suite (I18n, Toast, Confirm, Query, Auth, PortalProviders)', () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-prov';
        window.history.replaceState({}, '', '/');
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    describe('I18nProvider & useI18n', () => {
        function I18nConsumer() {
            const {locale, setLocale, toggleLocale, t, formatNumber, formatDate, formatCurrency, isVietnamese, isEnglish, isJapanese} = useI18n();
            return (
                <div>
                    <span data-testid="locale">{locale}</span>
                    <span data-testid="flags">{`${isVietnamese}-${isEnglish}-${isJapanese}`}</span>
                    <span data-testid="translated">{t('common.confirm')}</span>
                    <span data-testid="remote-key">{t('remote.greeting', {name: 'Pilot'})}</span>
                    <span data-testid="stale-key">{t('remote.stale')}</span>
                    <span data-testid="missing-key">{t('does.not.exist.anywhere')}</span>
                    <span data-testid="num">{formatNumber(12345)}</span>
                    <span data-testid="date">{formatDate('2026-05-01T10:00:00Z')}</span>
                    <span data-testid="bad-date">{formatDate('invalid-date-val', {timeZone: 'Invalid/Zone'})}</span>
                    <span data-testid="curr">{formatCurrency(100000, 'VND')}</span>
                    <span data-testid="bad-curr">{formatCurrency(100, 'NOT_A_CURRENCY')}</span>
                    <button type="button" onClick={() => setLocale('en')}>to-en</button>
                    <button type="button" onClick={() => setLocale('ja')}>to-ja</button>
                    <button type="button" onClick={toggleLocale}>toggle</button>
                </div>
            );
        }

        it('throws when useI18n is called outside provider', () => {
            const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
            expect(() => render(<I18nConsumer />)).toThrow('useI18n must be used within an I18nProvider');
            spy.mockRestore();
        });

        it('loads remote bundles, ignores stale values, handles query/legacy locales, switches locales, and formats values', async () => {
            window.history.replaceState({}, '', '/?lang=en');
            let fetchCount = 0;
            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
                fetchCount++;
                const url = String(input);
                if (url.includes('/public/i18n/')) {
                    return json({
                        messages: {
                            remote: {
                                greeting: 'Hello {{name}} ({name})',
                                stale: '3P RFQ VietQR EMVCo',
                            },
                        },
                    });
                }
                return json({});
            }));

            render(
                <I18nProvider area="customer">
                    <I18nConsumer />
                </I18nProvider>,
            );

            expect(screen.getByTestId('locale').textContent).toBe('en');
            expect(screen.getByTestId('flags').textContent).toBe('false-true-false');
            await waitFor(() => expect(screen.getByTestId('remote-key').textContent).toBe('Hello Pilot (Pilot)'));
            expect(screen.getByTestId('stale-key').textContent).toBe('remote.stale');
            expect(screen.getByTestId('missing-key').textContent).toBe('does.not.exist.anywhere');
            expect(screen.getByTestId('bad-curr').textContent).toBe('100 NOT_A_CURRENCY');
            expect(screen.getByTestId('bad-date').textContent).toBe('invalid-date-val');

            // Toggle en -> ja -> vi
            fireEvent.click(screen.getByText('toggle'));
            expect(screen.getByTestId('locale').textContent).toBe('ja');
            expect(screen.getByTestId('flags').textContent).toBe('false-false-true');

            fireEvent.click(screen.getByText('toggle'));
            expect(screen.getByTestId('locale').textContent).toBe('vi');

            // Trigger catalog refresh event
            const before = fetchCount;
            act(() => {
                notifyI18nCatalogUpdated();
            });
            await waitFor(() => expect(fetchCount).toBeGreaterThan(before));

            // Test legacy storage migration
            cleanup();
            window.history.replaceState({}, '', '/');
            localStorage.removeItem('uav_locale');
            localStorage.setItem('uav_customer_locale', 'en');
            render(
                <I18nProvider area="admin">
                    <I18nConsumer />
                </I18nProvider>,
            );
            expect(screen.getByTestId('locale').textContent).toBe('en');
        });
    });

    describe('ToastProvider, toast dispatcher, and useToast', () => {
        function ToastTester() {
            const ctx = useToast();
            return (
                <div>
                    <span data-testid="toast-count">{ctx.toasts.length}</span>
                    <button type="button" onClick={() => ctx.success('Saved!', 'Title')}>ok</button>
                    <button type="button" onClick={() => ctx.error('Failed!', {duration: 200})}>err</button>
                    <button type="button" onClick={() => ctx.warning('Careful')}>warn</button>
                    <button type="button" onClick={() => ctx.info('FYI')}>info</button>
                </div>
            );
        }

        it('works outside provider with fallback hooks', () => {
            render(<ToastTester />);
            expect(screen.getByTestId('toast-count').textContent).toBe('0');
            fireEvent.click(screen.getByText('ok'));
        });

        it('displays toasts via hook & global dispatcher, caps at 5, pauses/resumes, and dismisses', () => {
            vi.useFakeTimers();
            render(
                <ToastProvider>
                    <ToastTester />
                </ToastProvider>,
            );

            fireEvent.click(screen.getByText('ok'));
            fireEvent.click(screen.getByText('err'));
            fireEvent.click(screen.getByText('warn'));
            fireEvent.click(screen.getByText('info'));

            act(() => {
                toast.success('Global 1');
                toast.error('Global 2', 'Err Title');
                toast.warning('Global 3');
                toast.info('Global 4');
            });

            // Max 5 toasts kept
            expect(screen.getByTestId('toast-count').textContent).toBe('5');
            const firstStatus = screen.getAllByRole('status')[0];
            fireEvent.mouseEnter(firstStatus);
            fireEvent.mouseLeave(firstStatus);

            // Manual dismiss button
            const closeBtns = screen.getAllByRole('button', {name: /close|đóng|dismiss/i});
            if (closeBtns.length > 0) fireEvent.click(closeBtns[0]);

            act(() => {
                vi.advanceTimersByTime(6500);
            });
            expect(screen.getByTestId('toast-count').textContent).toBe('0');
        });
    });

    describe('ConfirmProvider, confirmDialog, confirmWithOption, promptDialog', () => {
        beforeEach(() => {
            HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
                this.open = true;
            };
            HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
                this.open = false;
            };
        });

        it('handles confirmDialog, confirmWithOption, and promptDialog (confirm & cancel)', async () => {
            vi.stubGlobal('fetch', vi.fn(async () => json({messages: {}})));
            render(
                <I18nProvider area="admin">
                    <ConfirmProvider>
                        <div>child</div>
                    </ConfirmProvider>
                </I18nProvider>,
            );

            // 1. Plain string confirm -> confirm
            let p1!: Promise<boolean>;
            act(() => {
                p1 = confirmDialog('Delete item?');
            });
            expect(await screen.findByText('Delete item?')).toBeTruthy();
            fireEvent.click(screen.getByRole('button', {name: /xác nhận|confirm/i}));
            expect(await p1).toBe(true);

            // 2. ConfirmWithOption -> check box & confirm
            let p2!: Promise<{confirmed: boolean; checked: boolean}>;
            act(() => {
                p2 = confirmWithOption({
                    title: 'Purge?',
                    description: 'Purge files',
                    checkboxLabel: 'Also purge backups',
                    defaultChecked: false,
                    confirmLabel: 'Purge Now',
                    cancelLabel: 'Keep',
                });
            });
            expect(await screen.findByText('Purge files')).toBeTruthy();
            fireEvent.click(screen.getByLabelText('Also purge backups'));
            fireEvent.click(screen.getByRole('button', {name: 'Purge Now'}));
            expect(await p2).toEqual({confirmed: true, checked: true});

            // 3. PromptDialog -> type & confirm, then cancel another
            let p3!: Promise<string | null>;
            act(() => {
                p3 = promptDialog({
                    title: 'Reason',
                    description: 'Enter reason',
                    inputLabel: 'Reason field',
                    inputPlaceholder: 'type here',
                    confirmLabel: 'Submit Reason',
                    cancelLabel: 'Abort',
                });
            });
            const input = await screen.findByPlaceholderText('type here');
            fireEvent.change(input, {target: {value: '  maintenance  '}});
            fireEvent.click(screen.getByRole('button', {name: 'Submit Reason'}));
            expect(await p3).toBe('maintenance');

            let p4!: Promise<string | null>;
            act(() => {
                p4 = promptDialog({description: 'Cancel me', cancelLabel: 'Abort2'});
            });
            expect(await screen.findByText('Cancel me')).toBeTruthy();
            fireEvent.click(screen.getByRole('button', {name: 'Abort2'}));
            expect(await p4).toBeNull();
        });
    });

    describe('QueryProvider error handling', () => {
        function QueryErrorTrigger({err, suppress}: {err: unknown; suppress?: boolean}) {
            useQuery({
                queryKey: ['err-test', String(err), String(suppress)],
                queryFn: async () => {
                    throw err;
                },
                meta: suppress ? {suppressToast: true} : undefined,
            });
            const mut = useMutation({
                mutationFn: async () => {
                    throw err;
                },
                meta: suppress ? {suppressToast: true} : undefined,
            });
            return <button type="button" onClick={() => mut.mutate()}>run-mut</button>;
        }

        it('toasts on 500 and mutation errors; ignores outages, 401/403 and suppressed errors', async () => {
            const toastErr = vi.spyOn(toast, 'error').mockImplementation(() => '');
            vi.stubGlobal('fetch', vi.fn(async () => json({messages: {}})));

            const {rerender} = render(
                <I18nProvider>
                    <QueryProvider>
                        <QueryErrorTrigger err={new ApiError(500, 'Internal', 'Server down', '/test', 'SERVER_ERROR')} />
                    </QueryProvider>
                </I18nProvider>,
            );
            await waitFor(() => expect(toastErr).toHaveBeenCalledWith('Server down', expect.any(String)));

            fireEvent.click(screen.getByText('run-mut'));
            await waitFor(() => expect(toastErr).toHaveBeenCalledTimes(2));

            toastErr.mockClear();
            rerender(
                <I18nProvider>
                    <QueryProvider>
                        <QueryErrorTrigger err={new ApiError(0, 'Network', 'Offline', '/test', 'NETWORK_ERROR')} />
                    </QueryProvider>
                </I18nProvider>,
            );
            await new Promise(r => setTimeout(r, 30));
            expect(toastErr).not.toHaveBeenCalled(); // the connection popup announces it

            toastErr.mockClear();
            rerender(
                <I18nProvider>
                    <QueryProvider>
                        <QueryErrorTrigger err={new ApiError(401, 'Unauthorized', 'Unauthorized', '/test', 'UNAUTHORIZED')} />
                    </QueryProvider>
                </I18nProvider>,
            );
            await new Promise(r => setTimeout(r, 30));
            expect(toastErr).not.toHaveBeenCalled();

            rerender(
                <I18nProvider>
                    <QueryProvider>
                        <QueryErrorTrigger err={new ApiError(500, 'Suppressed', 'Suppressed', '/test', 'ERR')} suppress />
                    </QueryProvider>
                </I18nProvider>,
            );
            fireEvent.click(screen.getByText('run-mut'));
            await new Promise(r => setTimeout(r, 30));
            expect(toastErr).not.toHaveBeenCalled();
        });
    });

    describe('AuthProvider, useAuth, and PortalProviders', () => {
        function AuthTester() {
            const auth = useAuth();
            return (
                <div>
                    <span data-testid="user">{auth.user?.username ?? 'none'}</span>
                    <span data-testid="loading">{String(auth.isLoading)}</span>
                    <span data-testid="unreachable">{String(auth.isUnreachable)}</span>
                    <span data-testid="perms">{auth.permissions.join(',')}</span>
                    <span data-testid="can-view">{String(auth.can('USER_VIEW'))}</span>
                    <button type="button" onClick={() => void auth.login('admin', 'secret')}>login</button>
                    <button type="button" onClick={() => void auth.loginWithApple({identityToken: 'tok'})}>apple</button>
                    <button type="button" onClick={() => void auth.register({username: 'u', email: 'u@x.com', password: 'pw', fullName: 'U'})}>register</button>
                    <button type="button" onClick={() => void auth.refreshUser()}>refresh-user</button>
                    <button type="button" onClick={() => auth.retryAuth()}>retry</button>
                    <button type="button" onClick={() => void auth.logout()}>logout</button>
                </div>
            );
        }

        it('throws when useAuth is used outside AuthProvider', () => {
            const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
            expect(() => render(<AuthTester />)).toThrow('useAuth must be used within an AuthProvider');
            spy.mockRestore();
        });

        it('bootstraps session, loads permissions, handles login/apple/register/refresh/logout and events', async () => {
            let perms = ['USER_VIEW'];
            let meUser = {id: 10, username: 'admin_one', role: 'ROLE_ADMIN', email: 'a@b.c', fullName: 'Admin One'};
            let failLogout = false;

            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
                const path = new URL(String(input)).pathname;
                if (path.includes('/public/i18n/')) return json({messages: {}});
                if (path.endsWith('/auth/me')) return json(meUser);
                if (path.endsWith('/permissions/me')) return json(perms);
                if (path.endsWith('/auth/login')) return json({user: {id: 11, username: 'logged_in', role: 'ROLE_ADMIN'}});
                if (path.endsWith('/auth/apple')) return json({user: {id: 12, username: 'apple_user', role: 'ROLE_ADMIN'}});
                if (path.endsWith('/auth/register')) return json({message: 'ok'});
                if (path.endsWith('/auth/logout')) {
                    if (failLogout) return json({message: 'err'}, 500);
                    return json({ok: true});
                }
                void init;
                return json({});
            }));

            render(
                <PortalProviders area="admin">
                    <AuthTester />
                </PortalProviders>,
            );

            await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('admin_one'));
            expect(screen.getByTestId('can-view').textContent).toBe('true');
            expect(screen.getByTestId('live-popup-admin')).toBeTruthy();

            // Refresh user updates state
            meUser = {...meUser, username: 'admin_updated'};
            fireEvent.click(screen.getByText('refresh-user'));
            await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('admin_updated'));

            // Permissions change event
            perms = ['USER_VIEW', 'MISSION_VIEW'];
            act(() => {
                window.dispatchEvent(new Event(PERMISSIONS_EVENT));
            });
            await waitFor(() => expect(screen.getByTestId('perms').textContent).toContain('MISSION_VIEW'));

            // Login, Apple login, Register
            fireEvent.click(screen.getByText('login'));
            await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('logged_in'));

            fireEvent.click(screen.getByText('apple'));
            await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('apple_user'));

            fireEvent.click(screen.getByText('register'));

            // Session event clear
            act(() => {
                window.dispatchEvent(new CustomEvent(SESSION_EVENT, {detail: null}));
            });
            await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('none'));

            // Storage event from another tab signing in
            meUser = {id: 22, username: 'tab_user', role: 'ROLE_ADMIN', email: 't@b.c', fullName: 'Tab'};
            act(() => {
                window.dispatchEvent(new StorageEvent('storage', {key: SESSION_STORAGE_KEY, newValue: '22'}));
            });
            await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('tab_user'));

            // Logout success + logout failure path
            fireEvent.click(screen.getByText('logout'));
            await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('none'));

            failLogout = true;
            fireEvent.click(screen.getByText('logout'));
        });

        it('handles unreachable backend 500 error and recovers on transport online event', async () => {
            let down = true;
            vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
                const path = new URL(String(input)).pathname;
                if (path.includes('/public/i18n/')) return json({messages: {}});
                if (path.endsWith('/auth/me')) {
                    if (down) return json({message: '503 down'}, 503);
                    return json({id: 1, username: 'recovered', role: 'ROLE_ADMIN'});
                }
                if (path.endsWith('/permissions/me')) return json(['USER_VIEW']);
                return json({});
            }));

            const qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
            render(
                <I18nProvider>
                    <QueryClientProvider client={qc}>
                        <AuthProvider>
                            <AuthTester />
                        </AuthProvider>
                    </QueryClientProvider>
                </I18nProvider>,
            );

            await waitFor(() => expect(screen.getByTestId('unreachable').textContent).toBe('true'));

            down = false;
            act(() => {
                window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'online'}}));
            });
            await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('recovered'));
            expect(screen.getByTestId('unreachable').textContent).toBe('false');
        });

        it('skips bootstrap fetch when known signed out and clears session on 401', async () => {
            setAuthSession(null);
            const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
                const path = new URL(String(input)).pathname;
                if (path.includes('/public/i18n/')) return json({messages: {}});
                return json({message: 'Unauthorized'}, 401);
            });
            vi.stubGlobal('fetch', fetchSpy);

            const qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
            render(
                <I18nProvider>
                    <QueryClientProvider client={qc}>
                        <AuthProvider>
                            <AuthTester />
                        </AuthProvider>
                    </QueryClientProvider>
                </I18nProvider>,
            );

            await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('false'));
            expect(screen.getByTestId('user').textContent).toBe('none');
            expect(fetchSpy.mock.calls.some(c => String(c[0]).includes('/auth/me'))).toBe(false);
        });
    });
});
