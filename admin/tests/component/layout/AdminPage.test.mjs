import assert from 'node:assert/strict';
import {test, vi} from 'vitest';
import viRoot from '@/messages/vi.json';
import viAdmin from '@/messages/sections/admin/vi.json';

const viCatalog = {...viRoot, ...viAdmin};
const translate = (key, params) => {
    const value = key.split('.').reduce((node, part) => node && typeof node === 'object' ? node[part] : undefined, viCatalog);
    if (typeof value !== 'string') return key;
    return Object.entries(params ?? {}).reduce((text, [name, param]) => text.replaceAll(`{${name}}`, String(param)), value);
};
const element = (type, props) => ({type, props: props || {}});
const content = node => {
    if (node == null || typeof node === 'boolean') return '';
    if (Array.isArray(node)) return node.map(content).join('');
    if (typeof node !== 'object') return String(node);
    return typeof node.type === 'function' ? content(node.type(node.props)) : content(node.props.children);
};

const state = vi.hoisted(() => ({
    auth: {},
    redirects: [],
    permissions: [],
}));

vi.mock('react', () => ({
    useEffect: callback => callback(),
    useLayoutEffect: callback => callback(),
    useState: () => [true, () => {}],
    createContext: () => ({Provider: ({children}) => children}),
    useContext: () => null,
}));
vi.mock('react/jsx-runtime', () => ({jsx: element, jsxs: element, Fragment: 'fragment'}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({replace: path => state.redirects.push(path)}),
    usePathname: () => '/admin/users',
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        ...state.auth,
        user: state.auth.isAuthenticated ? {id: 42, role: state.auth.role ?? 'ROLE_ADMIN'} : null,
        can: permission => {
            state.permissions.push(permission);
            return !!state.auth.allowed;
        },
        refreshPermissions() {},
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: translate,
        locale: 'vi',
        formatDate: value => value,
        formatNumber: value => String(value),
        formatCurrency: value => String(value),
    }),
}));
vi.mock('@/components/ui', () => ({
    Spinner: () => 'AUTH_LOADING',
    Alert: ({children}) => children,
    Button: ({children}) => children,
}));
vi.mock('@/components/layout/AdminAppShell', () => ({AppShell: ({children}) => children}));

import {AdminPage} from '@/components/layout/AdminPage';

function setup(auth, search, storedDemo) {
    state.auth = auth;
    state.redirects = [];
    state.permissions = [];
    vi.stubGlobal('window', {
        location: {search},
        localStorage: {getItem: key => key === 'isDemo' ? storedDemo : null},
    });
    return state;
}

for (const [search, storedDemo] of [['', null], ['?demo=true', null], ['', 'true'], ['?demo=true', 'true']]) {
    const mode = `query=${search || '(none)'}, storedDemo=${storedDemo}`;
    for (const state of [
        {
            name: 'anonymous',
            isAuthenticated: false,
            isLoading: false,
            permissionsReady: false,
            allowed: false,
            visible: false,
            redirect: true
        },
        {
            name: 'session loading',
            isAuthenticated: false,
            isLoading: true,
            permissionsReady: false,
            allowed: false,
            visible: false,
            redirect: false
        },
        {
            name: 'permission denied',
            isAuthenticated: true,
            isLoading: false,
            permissionsReady: true,
            allowed: false,
            visible: false,
            redirect: false
        },
        {
            name: 'permissions loading',
            isAuthenticated: true,
            isLoading: false,
            permissionsReady: false,
            allowed: true,
            visible: false,
            redirect: false
        },
        {
            name: 'permission error',
            isAuthenticated: true,
            isLoading: false,
            permissionsReady: true,
            allowed: true,
            permissionError: new Error('permission unavailable'),
            visible: false,
            redirect: false
        },
        {
            name: 'authorized',
            isAuthenticated: true,
            isLoading: false,
            permissionsReady: true,
            allowed: true,
            visible: true,
            redirect: false
        },
    ]) test(`AdminPage protects ${state.name} with ${mode}`, () => {
        const h = setup(state, search, storedDemo);
        const rendered = content(AdminPage({
            title: 'Users',
            permission: 'USER_VIEW',
            activeResource: 'users',
            children: 'PROTECTED_USER_DATA'
        }));
        assert.equal(rendered.includes('PROTECTED_USER_DATA'), state.visible);
        const next = '/admin/users' + (search ? encodeURIComponent(search) : '');
        assert.deepEqual(h.redirects, state.redirect ? [`/?auth=login&next=${next}`] : []);
        if (state.visible) assert.ok(h.permissions.includes('USER_VIEW'));
    });

    for (const [role, home] of [['ROLE_PILOT', '/customer/dashboard'], ['ROLE_OPERATOR', '/operations'], ['ROLE_COMMANDER', '/operations']]) {
        test(`AdminPage sends ${role} to its own portal with ${mode}`, () => {
            const h = setup({
                isAuthenticated: true, isLoading: false, permissionsReady: true, allowed: true, role
            }, search, storedDemo);
            const rendered = content(AdminPage({
                title: 'Users',
                permission: 'USER_VIEW',
                activeResource: 'users',
                children: 'PROTECTED_USER_DATA'
            }));
            assert.ok(!rendered.includes('PROTECTED_USER_DATA'));
            assert.deepEqual(h.redirects, [home]);
        });
    }
}
