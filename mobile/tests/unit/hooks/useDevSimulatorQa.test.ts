import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {useDevSimulatorQa} from '@/hooks/useDevSimulatorQa';
import {cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

const h = vi.hoisted(() => ({
    globalParams: {} as {__devQa?: string},
    initialUrl: null as string | null,
    urlListener: null as ((event: {url: string}) => void) | null,
    removeListener: vi.fn(),
    ignoreAllLogs: vi.fn(),
    setDevApiBaseUrl: vi.fn(),
    setDevSimulatedOffline: vi.fn(),
    setSize: vi.fn(),
    auth: {
        status: 'signed-out' as string,
        user: null as {username: string} | null,
        logout: vi.fn(async () => undefined),
        completeAuth: vi.fn(async () => undefined),
        login: vi.fn(async () => ({})),
        switchPortal: vi.fn(async () => undefined),
    },
}));

vi.mock('react-native', () => ({
    Linking: {
        getInitialURL: vi.fn(async () => h.initialUrl),
        addEventListener: vi.fn((_type: string, cb: (e: {url: string}) => void) => {
            h.urlListener = cb;
            return {remove: h.removeListener};
        }),
    },
    LogBox: {ignoreAllLogs: (...a: unknown[]) => h.ignoreAllLogs(...a)},
}));
vi.mock('expo-router', () => ({
    useGlobalSearchParams: () => h.globalParams,
    usePathname: () => '/customer/home',
}));
vi.mock('@/config/env', () => ({
    setDevApiBaseUrl: (...a: unknown[]) => h.setDevApiBaseUrl(...a),
}));
vi.mock('@/hooks/useNetworkStatus', () => ({
    setDevSimulatedOffline: (...a: unknown[]) => h.setDevSimulatedOffline(...a),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => h.auth,
}));
vi.mock('@/providers/TextSizeContext', () => ({
    TEXT_SIZES: [{value: 'normal'}, {value: 'large'}],
    useTextSize: () => ({setSize: h.setSize}),
}));

const toHex = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj), 'utf8').toString('hex');

describe('useDevSimulatorQa', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.globalParams = {};
        h.initialUrl = null;
        h.urlListener = null;
        h.auth.status = 'signed-out';
        h.auth.user = null;
    });

    afterEach(() => {
        cleanupHooks();
        vi.unstubAllGlobals();
    });

    test('no-ops when __DEV__ is false', () => {
        vi.stubGlobal('__DEV__', false);
        h.globalParams = {__devQa: toHex({api: 'http://x'})};
        renderHook(() => useDevSimulatorQa());
        expect(h.setDevApiBaseUrl).not.toHaveBeenCalled();
    });

    test('executes full QA payload from globalParams (api, maxWidth, textSize, offline, logout, auth, scrollToEnd)', async () => {
        vi.stubGlobal('__DEV__', true);
        vi.useFakeTimers();
        const scrollToEnd = vi.fn();
        (globalThis as Record<string, unknown>).__uavScrollRefs = {main: {current: {scrollToEnd}}};

        h.globalParams = {
            __devQa: toHex({
                api: 'http://127.0.0.1:8080',
                maxWidth: 420,
                textSize: 'large',
                offline: 'banner',
                logout: true,
                auth: {accessToken: 'a', refreshToken: 'r'},
                scrollToEnd: true,
            }),
        };

        renderHook(() => useDevSimulatorQa());
        await vi.advanceTimersByTimeAsync(900);

        expect(h.ignoreAllLogs).toHaveBeenCalledWith(true);
        expect(h.setDevApiBaseUrl).toHaveBeenCalledWith('http://127.0.0.1:8080');
        expect(h.setSize).toHaveBeenCalledWith('large');
        expect(h.setDevSimulatedOffline).toHaveBeenCalledWith(true, true);
        expect(h.auth.logout).toHaveBeenCalled();
        expect(h.auth.completeAuth).toHaveBeenCalled();
        expect(h.auth.switchPortal).toHaveBeenCalledWith('customer');
        expect(scrollToEnd).toHaveBeenCalled();
        vi.useRealTimers();
    });

    test('handles url events for user/pass login, offline modal/off, invalid hex, and error branches', async () => {
        vi.stubGlobal('__DEV__', true);
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        h.auth.status = 'signed-in';
        h.auth.user = {username: 'other'};
        h.initialUrl = `uavpas://home?__devQa=${toHex({offline: 'modal', user: 'pilot', pass: '123'})}`;

        renderHook(() => useDevSimulatorQa());
        await waitFor(() => expect(h.setDevSimulatedOffline).toHaveBeenCalledWith(true, false));
        await waitFor(() => expect(h.auth.logout).toHaveBeenCalled());

        // Trigger url listener with invalid hex, offline off, and failing auth/login
        h.urlListener?.({url: 'uavpas://home?__devQa=zzzz'});
        h.auth.completeAuth.mockRejectedValueOnce(new Error('bad auth'));
        h.urlListener?.({url: `uavpas://home?__devQa=${toHex({offline: 'off', auth: {accessToken: 'bad'}})}`});
        await waitFor(() => expect(h.setDevSimulatedOffline).toHaveBeenCalledWith(false, false));

        h.auth.status = 'signed-out';
        h.auth.login.mockRejectedValueOnce(new Error('bad login'));
        h.urlListener?.({url: `uavpas://home?__devQa=${toHex({user: 'u1', pass: 'p1'})}`});
        await waitFor(() => expect(h.auth.login).toHaveBeenCalledWith('u1', 'p1'));
    });
});
