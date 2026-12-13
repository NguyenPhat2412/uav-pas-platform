import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, vi} from 'vitest';
import {cleanup} from '@testing-library/react';
import {AccessibilityInfo, Keyboard, TextInput} from 'react-native';
import {nav, resetNativeMocks, router} from './native-mocks';

// react-native-web renders into jsdom; these modules have native code with no web build that works under jsdom.
type AnyProps = {children?: ReactNode; testID?: string; [key: string]: unknown};

function host(name: string) {
    const Host = ({children, testID}: AnyProps) =>
        React.createElement('div', {'data-native': name, 'data-testid': testID}, children as ReactNode);
    Host.displayName = name;
    return Host;
}

vi.mock('lucide-react-native', () => {
    const icons = new Map<string, unknown>();
    return new Proxy(
        {},
        {
            get: (_t, name) => {
                if (name === '__esModule') return true;
                if (typeof name !== 'string' || name === 'then') return undefined;
                if (!icons.has(name)) icons.set(name, host(`icon:${name}`));
                return icons.get(name);
            },
            has: () => true,
        },
    );
});

vi.mock('expo-router', () => {
    const Stack = Object.assign(host('Stack'), {Screen: host('Stack.Screen')});
    return {
        useRouter: () => router,
        usePathname: () => nav.pathname,
        useLocalSearchParams: () => nav.params,
        useGlobalSearchParams: () => nav.params,
        useFocusEffect: (effect: () => void | (() => void)) => React.useEffect(effect, [effect]),
        useNavigation: () => ({setOptions: vi.fn(), addListener: vi.fn(() => vi.fn())}),
        router,
        Redirect: ({href}: {href: string}) => React.createElement('div', {'data-redirect': href}),
        Link: ({children, href}: AnyProps & {href: string}) => React.createElement('a', {href}, children as ReactNode),
        Stack,
        Tabs: Object.assign(host('Tabs'), {Screen: host('Tabs.Screen')}),
        Slot: host('Slot'),
        ThemeProvider: host('ThemeProvider'),
        DefaultTheme: {colors: {}},
    };
});

vi.mock('expo-router/native-tabs', () => ({
    NativeTabs: Object.assign(host('NativeTabs'), {
        Trigger: Object.assign(host('NativeTabs.Trigger'), {Label: host('Label'), Icon: host('Icon')}),
    }),
}));

vi.mock('react-native-safe-area-context', () => ({
    SafeAreaProvider: host('SafeAreaProvider'),
    SafeAreaView: host('SafeAreaView'),
    useSafeAreaInsets: () => ({top: 0, right: 0, bottom: 0, left: 0}),
}));

vi.mock('react-native-svg', () => {
    const names = ['Circle', 'Defs', 'Ellipse', 'G', 'Line', 'LinearGradient', 'Path', 'Pattern', 'Polygon',
        'Polyline', 'RadialGradient', 'Rect', 'Stop', 'Text'];
    return {default: host('Svg'), Svg: host('Svg'), ...Object.fromEntries(names.map(n => [n, host(`svg:${n}`)]))};
});

vi.mock('react-native-maps', () => ({
    default: host('MapView'),
    Marker: host('Marker'),
    Polygon: host('Polygon'),
    Polyline: host('Polyline'),
    Circle: host('Circle'),
}));

vi.mock('react-native-qrcode-svg', () => ({default: host('QRCode')}));
vi.mock('@react-native-community/datetimepicker', () => ({default: host('DateTimePicker')}));
vi.mock('@react-native-community/netinfo', () => ({
    default: {addEventListener: vi.fn(() => vi.fn()), fetch: vi.fn(async () => ({isConnected: true}))},
}));

vi.mock('expo-glass-effect', () => ({
    GlassView: host('GlassView'),
    isGlassEffectAPIAvailable: () => false,
    isLiquidGlassAvailable: () => false,
}));

vi.mock('expo-image-picker', () => ({
    requestMediaLibraryPermissionsAsync: vi.fn(async () => ({granted: true})),
    requestCameraPermissionsAsync: vi.fn(async () => ({granted: true})),
    launchImageLibraryAsync: vi.fn(async () => ({canceled: true, assets: []})),
    launchCameraAsync: vi.fn(async () => ({canceled: true, assets: []})),
    MediaTypeOptions: {Images: 'Images', All: 'All'},
    UIImagePickerPreferredAssetRepresentationMode: {Automatic: 'automatic', Compatible: 'compatible', Current: 'current'},
}));

vi.mock('expo-document-picker', () => ({
    getDocumentAsync: vi.fn(async () => ({canceled: true, assets: null})),
}));

vi.mock('expo-web-browser', () => ({
    openBrowserAsync: vi.fn(async () => ({type: 'opened'})),
    openAuthSessionAsync: vi.fn(async () => ({type: 'cancel'})),
    maybeCompleteAuthSession: vi.fn(),
    dismissBrowser: vi.fn(),
}));

vi.mock('expo-clipboard', () => ({setStringAsync: vi.fn(async () => true), getStringAsync: vi.fn(async () => '')}));
vi.mock('expo-localization', () => ({getLocales: () => [{languageCode: 'vi'}]}));
vi.mock('expo-video', () => ({useVideoPlayer: () => ({play: vi.fn(), pause: vi.fn()}), VideoView: host('VideoView')}));
vi.mock('expo-splash-screen', () => ({preventAutoHideAsync: vi.fn(async () => true), hideAsync: vi.fn(async () => true)}));
vi.mock('expo-status-bar', () => ({StatusBar: host('StatusBar')}));
vi.mock('expo-modules-core', () => ({requireOptionalNativeModule: () => null}));
vi.mock('expo', () => ({useEventListener: vi.fn()}));
vi.mock('expo-constants', () => ({default: {expoConfig: {extra: {}}}}));
vi.mock('expo-secure-store', () => {
    const store = new Map<string, string>();
    return {
        getItemAsync: vi.fn(async (k: string) => store.get(k) ?? null),
        setItemAsync: vi.fn(async (k: string, v: string) => void store.set(k, v)),
        deleteItemAsync: vi.fn(async (k: string) => void store.delete(k)),
        WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
        WHEN_UNLOCKED: 'WHEN_UNLOCKED',
    };
});
vi.mock('@react-native-async-storage/async-storage', () => {
    const store = new Map<string, string>();
    return {
        default: {
            getItem: vi.fn(async (k: string) => store.get(k) ?? null),
            setItem: vi.fn(async (k: string, v: string) => void store.set(k, v)),
            removeItem: vi.fn(async (k: string) => void store.delete(k)),
        },
    };
});

// Native always returns a subscription; react-native-web returns undefined for events it does not support.
const addAccessibilityListener = AccessibilityInfo.addEventListener.bind(AccessibilityInfo);
AccessibilityInfo.addEventListener = ((...args: Parameters<typeof AccessibilityInfo.addEventListener>) =>
    addAccessibilityListener(...args) ?? {remove: () => undefined}) as typeof AccessibilityInfo.addEventListener;

// Screen's keyboard auto-reveal reads these native-only helpers; nothing is focused or shown under jsdom.
const textInputState = TextInput.State as {currentlyFocusedInput?: () => unknown};
textInputState.currentlyFocusedInput ??= () => null;
const keyboard = Keyboard as {metrics?: () => unknown; isVisible?: () => boolean};
keyboard.metrics ??= () => undefined;
keyboard.isVisible ??= () => false;

beforeEach(() => resetNativeMocks());
afterEach(() => cleanup());
