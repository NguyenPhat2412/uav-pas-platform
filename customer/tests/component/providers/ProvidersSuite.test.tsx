// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider, useMutation, useQuery} from '@tanstack/react-query';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {AuthResponse, UserResponse} from '@/types/auth.types';

const {fetchPublicLocaleBundleMock, switchPublicLocaleMock, authServiceMock} = vi.hoisted(() => ({
    fetchPublicLocaleBundleMock: vi.fn(),
    switchPublicLocaleMock: vi.fn(),
    authServiceMock: {
        getMe: vi.fn(),
        login: vi.fn(),
        loginWithApple: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
    },
}));

vi.mock('@/api/i18n.api', () => ({
    fetchPublicLocaleBundle: (...args: unknown[]) => fetchPublicLocaleBundleMock(...args),
    switchPublicLocale: (...args: unknown[]) => switchPublicLocaleMock(...args),
}));

vi.mock('@/api/auth.api', () => ({
    authService: authServiceMock,
}));

vi.mock('@/components/notification/popup/LiveNotificationPopupHost', () => ({
    LiveNotificationPopupHost: ({area}: {area: string}) => <div data-testid="live-notif-host">{area}</div>,
}));

import {normalizeLocale} from '@/i18n/config';
import {I18nProvider, notifyI18nCatalogUpdated, useI18n} from '@/providers/I18nContext';
import {ToastProvider, toast, useToast} from '@/providers/ToastContext';
import {ConfirmProvider, confirmDialog, confirmWithOption, promptDialog} from '@/providers/ConfirmContext';
import {QueryProvider} from '@/providers/QueryProvider';
import {AuthProvider, useAuth} from '@/providers/AuthContext';
import {PortalProviders} from '@/providers/PortalProviders';
import {
    ApiError,
    apiClient,
    PERMISSIONS_EVENT,
    SESSION_EVENT,
    SESSION_STORAGE_KEY,
    TRANSPORT_EVENT,
} from '@/lib/api';

const sampleUser: UserResponse = {
    id: 10,
    username: 'pilot1',
    email: 'pilot@example.com',
    fullName: 'Pilot One',
    role: 'CUSTOMER',
    accountType: 'INDIVIDUAL',
    active: true,
    emailVerified: true,
    createdAt: '2026-01-01T00:00:00Z',
};

describe('i18n config & I18nProvider', () => {
    afterEach(() => {
        cleanup();
        localStorage.clear();
        window.history.replaceState({}, '', '/');
        vi.clearAllMocks();
    });

    it('normalizes locale variants', () => {
        expect(normalizeLocale(null)).toBe('vi');
        expect(normalizeLocale('')).toBe('vi');
        expect(normalizeLocale('en')).toBe('en');
        expect(normalizeLocale('en-US')).toBe('en');
        expect(normalizeLocale('ja')).toBe('ja');
        expect(normalizeLocale('jp')).toBe('ja');
        expect(normalizeLocale('ja-JP')).toBe('ja');
        expect(normalizeLocale('vn')).toBe('vi');
        expect(normalizeLocale('nv')).toBe('vi');
        expect(normalizeLocale('vi-VN')).toBe('vi');
        expect(normalizeLocale('fr-FR')).toBe('vi');
    });

    it('throws when useI18n is called outside I18nProvider', () => {
        const Bad = () => {
            useI18n();
            return null;
        };
        expect(() => render(<Bad />)).toThrow('useI18n must be used within an I18nProvider');
    });

    it('loads locale from query/legacy storage, fetches remote bundle, translates, formats, and switches locales', async () => {
        fetchPublicLocaleBundleMock.mockResolvedValue({
            messages: {remote: {greeting: 'Hello {{name}} ({count})'}},
        });
        switchPublicLocaleMock.mockResolvedValue({
            messages: {remote: {switched: 'Switched OK'}},
        });

        localStorage.setItem('uav_customer_locale', 'ja');

        function Consumer() {
            const {locale, localeMeta, setLocale, toggleLocale, isVietnamese, isEnglish, isJapanese, t, formatNumber, formatDate, formatCurrency} = useI18n();
            return (
                <div>
                    <span data-testid="locale">{locale}:{localeMeta.displayCode}:{String(isVietnamese)}:{String(isEnglish)}:{String(isJapanese)}</span>
                    <span data-testid="t-remote">{t('remote.greeting', {name: 'Alice', count: 3})}</span>
                    <span data-testid="t-missing">{t('nonexistent.deep.key')}</span>
                    <span data-testid="t-common">{t('common.confirm')}</span>
                    <span data-testid="fmt-num">{formatNumber(1234)}</span>
                    <span data-testid="fmt-date">{formatDate('2026-05-01T10:00:00Z')}</span>
                    <span data-testid="fmt-date-obj">{formatDate(new Date('2026-05-01T10:00:00Z'))}</span>
                    <span data-testid="fmt-curr">{formatCurrency(50000, 'VND')}</span>
                    <span data-testid="fmt-curr-bad">{formatCurrency(10, 'INVALID_CURRENCY_XYZ')}</span>
                    <button type="button" onClick={() => setLocale('en')}>to-en</button>
                    <button type="button" onClick={toggleLocale}>toggle</button>
                </div>
            );
        }

        render(
            <I18nProvider area="customer">
                <Consumer />
            </I18nProvider>
        );

        expect(screen.getByTestId('locale').textContent).toBe('ja:JP:false:false:true');
        await waitFor(() => {
            expect(screen.getByTestId('t-remote').textContent).toBe('Hello Alice (3)');
        });
        expect(screen.getByTestId('t-missing').textContent).toBe('nonexistent.deep.key');
        expect(screen.getByTestId('fmt-curr-bad').textContent).toBe('10 INVALID_CURRENCY_XYZ');
        expect(localStorage.getItem('uav_locale')).toBe('ja');

        // Trigger catalog update event
        act(() => {
            notifyI18nCatalogUpdated();
        });
        await waitFor(() => expect(fetchPublicLocaleBundleMock).toHaveBeenCalledTimes(2));

        // Switch locale explicitly
        fireEvent.click(screen.getByText('to-en'));
        await waitFor(() => expect(screen.getByTestId('locale').textContent).toBe('en:EN:false:true:false'));
        expect(switchPublicLocaleMock).toHaveBeenCalledWith('en');

        // Toggle cycles en -> ja -> vi
        fireEvent.click(screen.getByText('toggle'));
        expect(screen.getByTestId('locale').textContent).toBe('ja:JP:false:false:true');
        fireEvent.click(screen.getByText('toggle'));
        expect(screen.getByTestId('locale').textContent).toBe('vi:VN:true:false:false');
    });

    it('reads locale from URL search query param', async () => {
        fetchPublicLocaleBundleMock.mockResolvedValue(null);
        window.history.replaceState({}, '', '/?lang=en');
        function ShowLocale() {
            const {locale} = useI18n();
            return <div data-testid="q-locale">{locale}</div>;
        }
        render(
            <I18nProvider>
                <ShowLocale />
            </I18nProvider>
        );
        expect(screen.getByTestId('q-locale').textContent).toBe('en');
        expect(localStorage.getItem('uav_locale')).toBe('en');
    });
});

describe('ToastProvider & useToast', () => {
    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('provides fallback API when useToast is used outside ToastProvider', () => {
        let api: ReturnType<typeof useToast> | null = null;
        const Outside = () => {
            api = useToast();
            return null;
        };
        render(<Outside />);
        expect(api).not.toBeNull();
        expect(api!.toasts).toEqual([]);
        expect(() => api!.dismiss('x')).not.toThrow();
        expect(typeof api!.info('hi')).toBe('string');
    });

    it('never shows a machine code in an error toast, from the hook or the global dispatcher', () => {
        document.documentElement.lang = 'vi';
        const Trigger = () => {
            const {error} = useToast();
            return <button type="button" onClick={() => error('ORDER_NOT_FOUND')}>hook</button>;
        };
        render(<ToastProvider><Trigger/></ToastProvider>);
        fireEvent.click(screen.getByText('hook'));
        act(() => { toast.error('Failed to fetch'); });
        act(() => { toast.error('Đơn này đã được xử lý.'); });
        expect(screen.getAllByText(/Chưa thực hiện được thao tác này/)).toHaveLength(2);
        expect(screen.getByText('Đơn này đã được xử lý.')).toBeTruthy();
        expect(document.body.textContent).not.toMatch(/ORDER_NOT_FOUND|Failed to fetch/);
    });

    it('renders toasts via hook & global dispatcher, supports pause/resume, manual dismiss, cap at 5, and auto-dismiss', () => {
        vi.useFakeTimers();

        function Triggers() {
            const {success, error, warning, info, toasts} = useToast();
            return (
                <div>
                    <span data-testid="count">{toasts.length}</span>
                    <button type="button" onClick={() => success('Saved!', 'Done')}>s</button>
                    <button type="button" onClick={() => error('Boom', {title: 'Err', duration: 3000})}>e</button>
                    <button type="button" onClick={() => warning('Careful')}>w</button>
                    <button type="button" onClick={() => info('FYI')}>i</button>
                </div>
            );
        }

        render(
            <ToastProvider>
                <Triggers />
            </ToastProvider>
        );

        fireEvent.click(screen.getByText('s'));
        fireEvent.click(screen.getByText('e'));
        fireEvent.click(screen.getByText('w'));
        fireEvent.click(screen.getByText('i'));
        act(() => {
            toast.success('Global 1', 'G1');
            toast.warning('Global 2');
        });
        // Max 5 visible
        expect(screen.getByTestId('count').textContent).toBe('5');
        expect(screen.getByText('Global 2')).toBeTruthy();

        // Hover pause and resume on a toast
        const statusEl = screen.getByText('Global 2').closest('[role="status"]')!;
        fireEvent.mouseEnter(statusEl);
        act(() => {
            vi.advanceTimersByTime(1000);
        });
        fireEvent.mouseLeave(statusEl);

        // Close button dismiss
        const closeBtns = screen.getAllByRole('button', {name: 'Đóng thông báo'});
        fireEvent.click(closeBtns[0]);
        act(() => {
            vi.advanceTimersByTime(300);
        });
        expect(screen.getByTestId('count').textContent).toBe('4');

        // Advance past remaining timers to auto-dismiss all
        act(() => {
            vi.advanceTimersByTime(10_000);
        });
        expect(screen.getByTestId('count').textContent).toBe('0');
    });
});

describe('ConfirmProvider & ConfirmDialog', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('handles confirmDialog, confirmWithOption, promptDialog, cancel, and escape', async () => {
        fetchPublicLocaleBundleMock.mockResolvedValue(null);
        render(
            <I18nProvider>
                <ConfirmProvider>
                    <div>app</div>
                </ConfirmProvider>
            </I18nProvider>
        );

        // 1. Plain string confirmDialog -> confirm
        let p1!: Promise<boolean>;
        act(() => {
            p1 = confirmDialog('Delete item?');
        });
        expect(await screen.findByText('Delete item?')).toBeTruthy();
        const confirmBtn = screen.getByRole('button', {name: /Xác nhận|Confirm/i});
        fireEvent.click(confirmBtn);
        expect(await p1).toBe(true);

        // 2. Options confirmDialog -> cancel
        let p2!: Promise<boolean>;
        act(() => {
            p2 = confirmDialog({title: 'Remove', description: 'Sure?', confirmLabel: 'Yes', cancelLabel: 'No', variant: 'primary'});
        });
        expect(await screen.findByText('Remove')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'No'}));
        expect(await p2).toBe(false);

        // 3. confirmWithOption -> toggle checkbox and confirm
        let p3!: Promise<{confirmed: boolean; checked: boolean}>;
        act(() => {
            p3 = confirmWithOption({
                title: 'Archive',
                description: 'Archive mission?',
                checkboxLabel: 'Also delete files',
                defaultChecked: false,
                confirmLabel: 'Proceed',
            });
        });
        const checkbox = await screen.findByRole('checkbox');
        fireEvent.click(checkbox);
        fireEvent.click(screen.getByRole('button', {name: 'Proceed'}));
        expect(await p3).toEqual({confirmed: true, checked: true});

        // 4. promptDialog -> required input disables confirm until typed, Enter confirms
        let p4!: Promise<string | null>;
        act(() => {
            p4 = promptDialog({
                title: 'Reason',
                description: 'Provide reason',
                inputLabel: 'Note',
                inputPlaceholder: 'Enter note',
                confirmLabel: 'Submit',
            });
        });
        const input = await screen.findByPlaceholderText('Enter note');
        const submitBtn = screen.getByRole('button', {name: 'Submit'}) as HTMLButtonElement;
        expect(submitBtn.disabled).toBe(true);
        fireEvent.change(input, {target: {value: '  weather delay  '}});
        expect(submitBtn.disabled).toBe(false);
        fireEvent.click(submitBtn);
        expect(await p4).toBe('weather delay');

        // 5. promptDialog -> cancel via Escape (or backdrop) returns null
        let p5!: Promise<string | null>;
        act(() => {
            p5 = promptDialog({description: 'Cancel me'});
        });
        await screen.findByText('Cancel me');
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(await p5).toBeNull();
    });
});

describe('QueryProvider', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('dispatches toasts on 5xx and mutation errors, leaves outages to the popup and reloads failed data afterwards, while ignoring 401/403 and suppressToast', async () => {
        fetchPublicLocaleBundleMock.mockResolvedValue(null);
        const toastErrorSpy = vi.spyOn(toast, 'error');
        let netCalls = 0;

        function Probe({mode}: {mode: '500' | 'net' | '401' | 'suppressed'}) {
            useQuery({
                queryKey: ['probe', mode],
                meta: mode === 'suppressed' ? {suppressToast: true} : undefined,
                queryFn: async () => {
                    if (mode === '500') throw new ApiError(500, 'INTERNAL', 'Server down');
                    if (mode === 'net') netCalls += 1;
                    if (mode === 'net') throw new ApiError(0, 'NETWORK_ERROR', 'Offline', undefined, 'NETWORK_ERROR');
                    if (mode === '401') throw new ApiError(401, 'UNAUTHORIZED', 'Unauth');
                    throw new ApiError(503, 'INTERNAL', 'Suppressed');
                },
            });
            const m1 = useMutation({
                mutationFn: async () => {
                    throw new Error('Bad payload');
                },
            });
            const m2 = useMutation({
                meta: {suppressToast: true},
                mutationFn: async () => {
                    throw 'non-error';
                },
            });
            const m3 = useMutation({
                mutationFn: async () => {
                    throw 'plain-string-error';
                },
            });
            return (
                <div>
                    <button type="button" onClick={() => m1.mutate()}>m1</button>
                    <button type="button" onClick={() => m2.mutate()}>m2</button>
                    <button type="button" onClick={() => m3.mutate()}>m3</button>
                </div>
            );
        }

        const {rerender} = render(
            <I18nProvider>
                <QueryProvider>
                    <Probe mode="500" />
                </QueryProvider>
            </I18nProvider>
        );
        await waitFor(() => expect(toastErrorSpy).toHaveBeenCalledWith('Server down', expect.any(String)));

        toastErrorSpy.mockClear();
        rerender(
            <I18nProvider>
                <QueryProvider>
                    <Probe mode="net" />
                </QueryProvider>
            </I18nProvider>
        );
        await waitFor(() => expect(netCalls).toBe(1));
        act(() => { window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'server_unreachable'}})); });
        act(() => { window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'online'}})); });
        await waitFor(() => expect(netCalls).toBe(2));
        expect(toastErrorSpy).not.toHaveBeenCalled();

        toastErrorSpy.mockClear();
        rerender(
            <I18nProvider>
                <QueryProvider>
                    <Probe mode="401" />
                </QueryProvider>
            </I18nProvider>
        );
        rerender(
            <I18nProvider>
                <QueryProvider>
                    <Probe mode="suppressed" />
                </QueryProvider>
            </I18nProvider>
        );

        fireEvent.click(screen.getByText('m1'));
        await waitFor(() => expect(toastErrorSpy).toHaveBeenCalledWith('Bad payload', expect.any(String)));

        toastErrorSpy.mockClear();
        fireEvent.click(screen.getByText('m2'));
        fireEvent.click(screen.getByText('m3'));
        await waitFor(() => expect(toastErrorSpy).toHaveBeenCalledTimes(1));
    });
});

describe('AuthProvider & PortalProviders', () => {
    let qc: QueryClient;

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        localStorage.clear();
        sessionStorage.clear();
        fetchPublicLocaleBundleMock.mockResolvedValue(null);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.clearAllMocks();
    });

    it('throws when useAuth is used outside AuthProvider', () => {
        const Bad = () => {
            useAuth();
            return null;
        };
        expect(() => render(<Bad />)).toThrow('useAuth must be used within an AuthProvider');
    });

    it('bootstraps session, loads permissions, handles login/apple/register/refresh/logout and events', async () => {
        authServiceMock.getMe.mockResolvedValue(sampleUser);
        const authResp: AuthResponse = {user: sampleUser, token: 't1'};
        authServiceMock.login.mockResolvedValue(authResp);
        authServiceMock.loginWithApple.mockResolvedValue(authResp);
        authServiceMock.register.mockResolvedValue({message: 'ok'});
        authServiceMock.logout.mockResolvedValue(undefined);
        const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue(['MISSION_VIEW']);

        let authRef!: ReturnType<typeof useAuth>;
        function Consumer() {
            const auth = useAuth();
            authRef = auth;
            return (
                <div>
                    <span data-testid="user">{auth.user?.username ?? 'none'}</span>
                    <span data-testid="can">{String(auth.can('MISSION_VIEW'))}</span>
                    <span data-testid="unreach">{String(auth.isUnreachable)}</span>
                </div>
            );
        }

        render(
            <I18nProvider>
                <QueryClientProvider client={qc}>
                    <AuthProvider>
                        <Consumer />
                    </AuthProvider>
                </QueryClientProvider>
            </I18nProvider>
        );

        await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('pilot1'));
        await waitFor(() => expect(screen.getByTestId('can').textContent).toBe('true'));

        // Permission change resets other queries
        getSpy.mockResolvedValue(['MISSION_VIEW', 'MISSION_CREATE']);
        act(() => {
            window.dispatchEvent(new Event(PERMISSIONS_EVENT));
        });
        await waitFor(() => expect(authRef.can('MISSION_CREATE')).toBe(true));

        // refreshUser updates user
        authServiceMock.getMe.mockResolvedValue({...sampleUser, fullName: 'Pilot Updated'});
        await act(async () => {
            await authRef.refreshUser();
        });
        expect(authRef.user?.fullName).toBe('Pilot Updated');

        // login, loginWithApple, register
        await act(async () => {
            await authRef.login('pilot1', 'secret');
            await authRef.loginWithApple({identityToken: 'tok'});
            await authRef.register({username: 'u', email: 'u@x.com', password: 'p', fullName: 'U'});
        });
        expect(authServiceMock.login).toHaveBeenCalled();
        expect(authServiceMock.loginWithApple).toHaveBeenCalled();
        expect(authServiceMock.register).toHaveBeenCalled();

        // SESSION_EVENT switching to null clears user
        act(() => {
            window.dispatchEvent(new CustomEvent(SESSION_EVENT, {detail: null}));
        });
        expect(screen.getByTestId('user').textContent).toBe('none');

        // storage event from another tab signing in updates session
        authServiceMock.getMe.mockResolvedValue(sampleUser);
        act(() => {
            window.dispatchEvent(new StorageEvent('storage', {key: SESSION_STORAGE_KEY, newValue: '10'}));
        });
        await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('pilot1'));

        // storage event when another tab signs out (401)
        authServiceMock.getMe.mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', 'Unauthorized'));
        act(() => {
            window.dispatchEvent(new StorageEvent('storage', {key: SESSION_STORAGE_KEY, newValue: '0'}));
        });
        await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('none'));

        // logout success & error branches
        await act(async () => {
            await authRef.logout();
        });
        authServiceMock.logout.mockRejectedValueOnce(new Error('net'));
        await act(async () => {
            await authRef.logout();
        });
    });

    it('handles unreachable 500 error on bootstrap and retries on online / transport events', async () => {
        authServiceMock.getMe
            .mockRejectedValueOnce(new ApiError(503, 'SERVICE_UNAVAILABLE', 'Down'))
            .mockResolvedValueOnce(sampleUser);
        vi.spyOn(apiClient, 'get').mockResolvedValue([]);

        function Consumer() {
            const auth = useAuth();
            return (
                <div>
                    <span data-testid="unreach">{String(auth.isUnreachable)}</span>
                    <span data-testid="user">{auth.user?.username ?? 'none'}</span>
                </div>
            );
        }

        render(
            <I18nProvider>
                <QueryClientProvider client={qc}>
                    <AuthProvider>
                        <Consumer />
                    </AuthProvider>
                </QueryClientProvider>
            </I18nProvider>
        );

        await waitFor(() => expect(screen.getByTestId('unreach').textContent).toBe('true'));

        // Dispatch transport online recovery
        act(() => {
            window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'online'}}));
        });
        await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('pilot1'));
        expect(screen.getByTestId('unreach').textContent).toBe('false');
    });

    it('handles 401 refusal on bootstrap and PortalProviders composition', async () => {
        authServiceMock.getMe.mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'Unauth'));
        render(
            <PortalProviders area="customer">
                <div data-testid="portal-child">ready</div>
            </PortalProviders>
        );
        expect(screen.getByTestId('portal-child').textContent).toBe('ready');
        expect(screen.getByTestId('live-notif-host').textContent).toBe('customer');
        await waitFor(() => expect(authServiceMock.getMe).toHaveBeenCalled());
    });
});
