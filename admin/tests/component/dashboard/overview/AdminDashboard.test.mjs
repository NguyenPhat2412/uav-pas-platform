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
    cards: [],
}));

vi.mock('react/jsx-runtime', () => ({jsx: element, jsxs: element, Fragment: 'fragment'}));
vi.mock('next/link', () => ({default: ({children}) => children}));
vi.mock('lucide-react', () => Object.fromEntries(
    ['Database', 'ShieldAlert', 'ArrowUpRight', 'Users', 'MapPin', 'Plane', 'History', 'ChevronRight', 'CreditCard', 'Settings', 'ShieldCheck']
        .map(name => [name, () => null]),
));
vi.mock('@tanstack/react-query', () => ({
    keepPreviousData: v => v,
    useQuery: options => ({
        data: options.queryKey.includes('admin-dashboard') ? state.auth.summary : {content: []},
        isPending: false,
        error: null,
    }),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        ...state.auth,
        user: {id: 42, role: 'ROLE_ADMIN'},
        can: () => !!state.auth.allowed,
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
    KpiCard: props => {
        state.cards.push(props);
        return [props.value, props.meta];
    },
    MetricStrip: ({children}) => children,
    Spinner: () => 'AUTH_LOADING',
    Alert: ({children}) => children,
    Button: ({children}) => children,
    SystemTable: ({children, isEmpty, empty}) => (isEmpty ? empty : children),
    SystemTableHead: ({children}) => children,
    SystemTableTh: ({children}) => children,
    SystemTableBody: ({children}) => children,
    SystemTableRow: ({children}) => children,
    SystemTableTd: ({children}) => children,
}));
vi.mock('@/components/dashboard/overview/AdminMonitoringCard', () => ({AdminMonitoringCard: () => null}));
vi.mock('@/api/admin-dashboard.api', () => ({adminDashboardService: {}}));
vi.mock('@/api/audit.api', () => ({auditService: {}}));

import {Dashboard} from '@/components/dashboard/overview/AdminDashboard';

for (const [available, total, expectedValue, expectedMeta] of [
    [3, 20, 3, 'Tổng số: 20 UAV'],
    [0, 20, 0, 'Tổng số: 20 UAV'],
    [undefined, undefined, '—', 'Tổng số: — UAV'],
]) test(`admin dashboard preserves ready/total fleet data (${available}/${total})`, () => {
    state.auth = {
        isAuthenticated: true, permissionsReady: true, allowed: true,
        summary: {totalUsers: 1, totalStations: 1, availableUavs: available, totalUavs: total, totalAuditEvents: 1}
    };
    state.cards = [];
    content(Dashboard());
    const fleet = state.cards.find(card => card.label === 'UAV sẵn sàng');
    assert.ok(fleet);
    assert.equal(fleet.value, expectedValue);
    assert.equal(fleet.meta, expectedMeta);
});
