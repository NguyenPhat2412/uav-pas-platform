import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {AppState, Linking, Platform} from 'react-native';
import {Bell} from 'lucide-react-native';
import {UavLoader3D} from '@/components/shared/UavLoader3D';
import {SkyGradient, WeatherBackdrop, WeatherIcon} from '@/components/weather/WeatherVisuals';
import {ToastProvider, useToast} from '@/providers/ToastContext';
import {QueryProvider} from '@/providers/QueryProvider';
import {AppHeader, HeaderIconButton} from '@/components/layout/AppHeader';
import {TabStack} from '@/components/layout/TabStack';
import {ConnectionLostScreen, GlobalOfflineScreen} from '@/components/shared/ConnectionLostScreen';
import {TrainingCatalogScreen} from '@/components/training/TrainingCatalogScreen';
import {AccountMoreSheet} from '@/components/profile/AccountMoreSheet';
import {PushDeviceCard} from '@/components/profile/PushDeviceCard';
import {AppText} from '@/components/ui';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, q} from '../_setup/query';
import {nav, router} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';

const h = vi.hoisted(() => ({
    rendererRender: vi.fn(),
    rendererDispose: vi.fn(),
    throwRenderer: false,
    courses: {} as Record<string, unknown>,
    network: {isOffline: false, reason: 'network' as 'network' | 'server' | 'maintenance', dismissed: false, checking: false, recheck: vi.fn(), dismiss: vi.fn()},
    notifications: {
        savedPushEndpoint: null as string | null,
        registerPushDevice: {} as Record<string, unknown>,
        unregisterPushDevice: {} as Record<string, unknown>,
    },
}));

vi.mock('expo-modules-core', () => ({
    requireOptionalNativeModule: (name: string) => (name === 'ExpoGL' ? {} : null),
}));
vi.mock('expo-gl', () => ({
    GLView: ({onContextCreate}: {onContextCreate: (gl: unknown) => void}) => {
        React.useEffect(() => {
            onContextCreate({
                drawingBufferWidth: 280,
                drawingBufferHeight: 280,
                endFrameEXP: vi.fn(),
            });
        }, [onContextCreate]);
        return React.createElement('div', {'data-testid': 'expo-gl-view'});
    },
}));
vi.mock('three', async importOriginal => {
    const actual = await importOriginal<typeof import('three')>();
    class MockWebGLRenderer {
        outputColorSpace = '';
        toneMapping = 0;
        toneMappingExposure = 1;
        constructor() {
            if (h.throwRenderer) throw new Error('GL context lost');
        }
        setPixelRatio = vi.fn();
        setSize = vi.fn();
        setClearColor = vi.fn();
        render = h.rendererRender;
        dispose = h.rendererDispose;
    }
    return {
        ...actual,
        WebGLRenderer: MockWebGLRenderer,
    };
});

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/hooks/useTraining', () => ({useTrainingCourses: () => h.courses}));
vi.mock('@/hooks/useNetworkStatus', () => ({useNetworkStatus: () => h.network}));
vi.mock('@/hooks/useNotifications', () => ({
    useNotifications: () => h.notifications,
    useUserNotificationPreferences: () => ({data: [], isPending: false}),
    useUserNotificationPreferenceActions: () => ({updatePreference: {mutate: vi.fn(), isPending: false}}),
}));
vi.mock('@/hooks/useProfile', () => ({
    useAccountDeletionPolicy: () => ({data: {enabled: true, eligible: true}, isPending: false}),
    useDeleteOwnAccount: () => ({mutate: vi.fn(), isPending: false}),
}));

function ToastTrigger() {
    const toast = useToast();
    return (
        <>
            <button type="button" onClick={() => toast.show('Thành công', 'success')}>ok</button>
            <button type="button" onClick={() => toast.show('Lỗi', 'error')}>err</button>
            <button type="button" onClick={() => toast.show('ORDER_NOT_FOUND', 'error')}>code</button>
            <button type="button" onClick={() => toast.show('Thông tin')}>info</button>
        </>
    );
}

function ToastProbeOutside() {
    useToast();
    return null;
}

describe('UavLoader3D', () => {
    beforeEach(() => {
        h.rendererRender.mockClear();
        h.rendererDispose.mockClear();
        h.throwRenderer = false;
    });

    test('builds Three.js quadcopter scene, steps frames, and disposes on unmount', async () => {
        const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 123);
        const cafSpy = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => undefined);

        const r = renderWithProviders(<UavLoader3D size={160} label="Đang tải UAV"/>);
        await waitFor(() => expect(h.rendererRender).toHaveBeenCalled());
        expect(screen.getByText('Đang tải UAV')).toBeTruthy();

        r.unmount();
        expect(cafSpy).toHaveBeenCalledWith(123);
        expect(h.rendererDispose).toHaveBeenCalled();

        // Fallback path when WebGLRenderer throws
        h.throwRenderer = true;
        renderWithProviders(<UavLoader3D/>);
        await waitFor(() => expect(screen.getByRole('progressbar')).toBeTruthy());

        rafSpy.mockRestore();
        cafSpy.mockRestore();
    });
});

describe('WeatherVisuals (WeatherIcon, WeatherBackdrop, SkyGradient)', () => {
    test('renders icons and all sky effects after layout', () => {
        const effects = ['sun', 'stars', 'clouds', 'fog', 'drizzle', 'rain', 'showers', 'storm', 'snow'] as const;
        for (const effect of effects) {
            const {container, unmount} = renderWithProviders(
                <WeatherBackdrop effect={effect} dark={effect === 'stars' || effect === 'storm'}/>,
            );
            // Trigger RN onLayout via react-native-web's ResizeObserver/layout fallback or direct layout event
            const root = container.firstElementChild as HTMLElement;
            // React fiber onLayout invocation for RNW View
            const propsKey = Object.keys(root).find(k => k.startsWith('__reactProps$'));
            const fiberKey = Object.keys(root).find(k => k.startsWith('__reactFiber$'));
            const fiber = fiberKey ? (root as unknown as Record<string, {return?: {memoizedProps?: {onLayout?: (e: unknown) => void}}}>)[fiberKey] : null;
            const onLayout = fiber?.return?.memoizedProps?.onLayout ?? (propsKey ? (root as unknown as Record<string, {onLayout?: (e: unknown) => void}>)[propsKey]?.onLayout : undefined);
            if (onLayout) {
                act(() => {
                    onLayout({nativeEvent: {layout: {width: 320, height: 200, x: 0, y: 0}}});
                });
            }
            unmount();
        }

        renderWithProviders(
            <>
                <WeatherIcon condition="clear" night color="#fff"/>
                <WeatherIcon condition="partly" night color="#fff"/>
                <WeatherIcon condition="rain" night={false} color="#000"/>
                <SkyGradient background="linear-gradient(135deg, #0ea5e9, #1e3a8a)"/>
            </>,
        );
    });
});

describe('ToastProvider & QueryProvider', () => {
    test('ToastProvider shows, dismisses on press & auto-dismisses, and throws outside provider', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        expect(() => render(<ToastProbeOutside/>)).toThrow(/ToastProvider/);

        vi.useFakeTimers();
        renderWithProviders(<ToastProvider><ToastTrigger/></ToastProvider>);
        fireEvent.click(screen.getByText('ok'));
        expect(screen.getByText('Thành công')).toBeTruthy();
        // Tap toast to dismiss
        fireEvent.click(screen.getByRole('alert'));
        expect(screen.queryByText('Thành công')).toBeNull();

        // Auto-dismiss after 4000ms
        fireEvent.click(screen.getByText('err'));
        expect(screen.getByText('Lỗi')).toBeTruthy();
        act(() => {
            vi.advanceTimersByTime(4500);
        });
        fireEvent.click(screen.getByText('code'));
        expect(screen.queryByText('ORDER_NOT_FOUND')).toBeNull();
        expect(screen.getByText(/Chưa thực hiện được thao tác này/)).toBeTruthy();
        fireEvent.click(screen.getByText('info'));
        expect(screen.getByText('Thông tin')).toBeTruthy();
        vi.useRealTimers();
    });

    test('QueryProvider subscribes to AppState on native and skips on web', () => {
        const origOs = Platform.OS;
        const remove = vi.fn();
        let cb: ((status: string) => void) | undefined;
        const spy = vi.spyOn(AppState, 'addEventListener').mockImplementation(((_e: string, fn: (s: string) => void) => {
            cb = fn;
            return {remove};
        }) as never);

        Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
        const r1 = render(<QueryProvider><AppText>Inside</AppText></QueryProvider>);
        expect(screen.getByText('Inside')).toBeTruthy();
        cb?.('active');
        cb?.('background');
        r1.unmount();
        expect(remove).toHaveBeenCalled();

        Object.defineProperty(Platform, 'OS', {value: 'web', configurable: true});
        render(<QueryProvider><AppText>Web</AppText></QueryProvider>).unmount();

        Object.defineProperty(Platform, 'OS', {value: origOs, configurable: true});
        spy.mockRestore();
    });
});

describe('AppHeader, TabStack, ConnectionLostScreen, TrainingCatalogScreen, AccountMoreSheet & PushDeviceCard', () => {
    beforeEach(() => {
        resetAuth();
        nav.pathname = '/customer/home';
        h.courses = q([
            {
                id: 1, slug: 'an-toan-bay', title: 'An toàn bay UAV', summary: 'Cơ bản', category: 'SAFETY',
                isMandatory: true, lessonCount: 4, completedLessons: 2, estimatedMinutes: 30, documentCount: 2,
                progressPercent: 50, status: 'IN_PROGRESS', coverUrl: 'https://cdn.test/c1.jpg',
            },
            {
                id: 2, slug: 'quy-chuan', title: 'Quy chuẩn pháp lý', category: 'REGULATION',
                isMandatory: false, lessonCount: 3, completedLessons: 3, estimatedMinutes: 20, documentCount: 0,
                progressPercent: 100, status: 'COMPLETED', coverUrl: null,
            },
            {
                id: 3, slug: 'trong', title: 'Khoá chưa có bài', category: 'SAFETY',
                isMandatory: false, lessonCount: 0, completedLessons: 0, estimatedMinutes: 0, documentCount: 0,
                progressPercent: 0, status: 'NOT_STARTED', coverUrl: null,
            },
        ]);
        h.network = {isOffline: false, reason: 'network', dismissed: false, checking: false, recheck: vi.fn(), dismiss: vi.fn()};
        h.notifications = {
            savedPushEndpoint: null,
            registerPushDevice: m({}),
            unregisterPushDevice: m({}),
        };
        (Linking as unknown as {openSettings: () => Promise<void>}).openSettings = vi.fn(async () => undefined);
    });

    test('AppHeader, HeaderIconButton & TabStack', () => {
        const goBack = vi.fn();
        const onRight = vi.fn();
        const r1 = renderWithProviders(
            <>
                <HeaderIconButton icon={Bell} label="Thông báo" count={120} onPress={onRight}/>
                <HeaderIconButton icon={Bell} label="Loading" loading onPress={onRight}/>
                <AppHeader
                    back={{title: 'Back', href: '/'}}
                    route={{key: 'k1', name: 'detail'}}
                    options={{
                        title: 'Chi tiết',
                        presentation: 'modal',
                        headerRight: () => <AppText>RightSlot</AppText>,
                    }}
                    navigation={{canGoBack: () => true, goBack} as never}
                />
                <AppHeader
                    route={{key: 'k2', name: 'root'}}
                    options={{
                        headerTitle: () => <AppText>CustomTitle</AppText>,
                        headerBackVisible: false,
                        headerTitleAlign: 'left',
                    }}
                    navigation={{canGoBack: () => false, goBack} as never}
                />
                <TabStack titleKey="nav.home"/>
            </>,
        );
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        expect(onRight).toHaveBeenCalled();
        expect(goBack).toHaveBeenCalled();
        r1.unmount();

        // Deep link without back history replaces to portal entry
        nav.pathname = '/operations/detail';
        renderWithProviders(
            <AppHeader
                route={{key: 'k3', name: 'deep'}}
                options={{headerTitle: 'Deep'}}
                navigation={{canGoBack: () => false, goBack} as never}
            />,
        );
        fireEvent.click(screen.getByRole('button'));
        expect(router.replace).toHaveBeenCalled();
    });

    test('ConnectionLostScreen & GlobalOfflineScreen across network/server/maintenance modes', () => {
        const onRetry = vi.fn();
        const onDismiss = vi.fn();
        const onSignOut = vi.fn();
        renderWithProviders(<GlobalOfflineScreen/>).unmount();

        h.network = {...h.network, isOffline: true, reason: 'maintenance'};
        const rOff = renderWithProviders(<GlobalOfflineScreen/>);
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        expect(h.network.recheck).toHaveBeenCalled();
        expect(h.network.dismiss).toHaveBeenCalled();
        rOff.unmount();

        renderWithProviders(
            <ConnectionLostScreen mode="server" onRetry={onRetry} onDismiss={onDismiss} onSignOut={onSignOut}/>,
        );
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        expect(onRetry).toHaveBeenCalled();
        expect(onSignOut).toHaveBeenCalled();
    });

    test('ConnectionLostScreen counts down and retries by itself while the system is upgraded, not when the phone is offline', () => {
        vi.useFakeTimers();
        try {
            const onRetry = vi.fn();
            const upgrading = renderWithProviders(<ConnectionLostScreen mode="server" onRetry={onRetry}/>);
            expect(screen.getByText('Hệ thống đang nâng cấp một chút')).toBeTruthy();
            act(() => { vi.advanceTimersByTime(29_000); });
            expect(onRetry).not.toHaveBeenCalled();
            act(() => { vi.advanceTimersByTime(31_000); });
            expect(onRetry).toHaveBeenCalledTimes(2);
            upgrading.unmount();

            onRetry.mockClear();
            renderWithProviders(<ConnectionLostScreen mode="network" onRetry={onRetry}/>);
            expect(screen.getByText('Máy của bạn đang mất mạng')).toBeTruthy();
            act(() => { vi.advanceTimersByTime(60_000); });
            expect(onRetry).not.toHaveBeenCalled();
        } finally {
            vi.useRealTimers();
        }
    });

    test('TrainingCatalogScreen: loading, error, search, category chips & navigation', () => {
        h.courses = loading();
        renderWithProviders(<TrainingCatalogScreen/>).unmount();

        h.courses = failed();
        const rErr = renderWithProviders(<TrainingCatalogScreen/>);
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        rErr.unmount();

        h.courses = q([
            {
                id: 1, slug: 'an-toan-bay', title: 'An toàn bay UAV', summary: 'Cơ bản', category: 'SAFETY',
                isMandatory: true, lessonCount: 4, completedLessons: 2, estimatedMinutes: 30, documentCount: 2,
                progressPercent: 50, status: 'IN_PROGRESS', coverUrl: 'https://cdn.test/c1.jpg',
            },
            {
                id: 2, slug: 'quy-chuan', title: 'Quy chuẩn pháp lý', category: 'REGULATION',
                isMandatory: false, lessonCount: 3, completedLessons: 3, estimatedMinutes: 20, documentCount: 0,
                progressPercent: 100, status: 'COMPLETED', coverUrl: null,
            },
            {
                id: 3, slug: 'trong', title: 'Khoá chưa có bài', category: 'SAFETY',
                isMandatory: false, lessonCount: 0, completedLessons: 0, estimatedMinutes: 0, documentCount: 0,
                progressPercent: 0, status: 'NOT_STARTED', coverUrl: null,
            },
        ]);
        nav.pathname = '/operations/training';
        renderWithProviders(<TrainingCatalogScreen/>);
        // Click a course card first, then category chips
        fireEvent.click(screen.getByRole('button', {name: 'An toàn bay UAV'}));
        expect(router.push).toHaveBeenCalled();
        screen.getAllByRole('button').slice(0, 3).forEach(b => fireEvent.click(b));
        // Search with no match -> EmptyState
        fireEvent.change(screen.getByRole('textbox'), {target: {value: 'xyz-no-match'}});
    });

    test('AccountMoreSheet & PushDeviceCard', async () => {
        authState.user = {id: 7, username: 'admin', role: 'ROLE_ADMIN'};
        (router as unknown as {canDismiss?: () => boolean}).canDismiss = vi.fn(() => true);
        const rSheet = renderWithProviders(<ToastProvider><AccountMoreSheet/></ToastProvider>);
        fireEvent.click(screen.getByRole('button', {name: /quản trị|admin/i}));
        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/operations/admin-quick'));
        // Also switch language & text size chips
        screen.getAllByRole('button').slice(0, 6).forEach(b => fireEvent.click(b));
        rSheet.unmount();

        // PushDeviceCard: register success, permission denied + open settings, unregister
        const rPush = renderWithProviders(
            <ToastProvider><PushDeviceCard/></ToastProvider>,
        );
        const sw = screen.getByRole('switch');
        fireEvent.click(sw);

        // Permission denied error
        h.notifications = {
            savedPushEndpoint: null,
            registerPushDevice: {
                ...m({}),
                mutate: vi.fn((_v: unknown, opts?: {onError?: (e: unknown) => void}) =>
                    opts?.onError?.({code: 'PUSH_PERMISSION_DENIED'})),
            },
            unregisterPushDevice: m({}),
        };
        rPush.rerender(<ToastProvider><PushDeviceCard/></ToastProvider>);
        fireEvent.click(screen.getByRole('switch'));
        fireEvent.click(screen.getByRole('button'));
        expect(Linking.openSettings).toHaveBeenCalled();

        // Active -> unregister
        h.notifications = {
            savedPushEndpoint: 'ExponentPushToken[abc]',
            registerPushDevice: m({}),
            unregisterPushDevice: m({}),
        };
        rPush.rerender(<ToastProvider><PushDeviceCard/></ToastProvider>);
        fireEvent.click(screen.getByRole('switch'));
    });
});
