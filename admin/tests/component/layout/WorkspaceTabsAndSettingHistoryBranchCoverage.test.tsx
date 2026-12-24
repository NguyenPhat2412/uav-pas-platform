// @vitest-environment jsdom
import {cleanup, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {buildSettingHint, flatKey, SettingHistoryDrawer} from '@/components/settings/SettingHistoryDrawer';
import type {TypedSetting, SettingHistoryEntry} from '@/types/platform-settings.types';

const state = vi.hoisted(() => ({
    routerPush: vi.fn(),
    confirmResult: true,
    historyQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as SettingHistoryEntry[] | undefined,
    },
    resizeCb: null as (() => void) | null,
}));

vi.mock('next/link', () => ({
    default: ({href, children, onClick, ...props}: {href: string; children: ReactNode; onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void}) => (
        <a href={href} onClick={(e) => { e.preventDefault(); onClick?.(e); }} {...props}>{children}</a>
    ),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: state.routerPush}),
}));

vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: vi.fn(async () => state.confirmResult),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatDate: (v: string) => `dt:${v}`,
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/hooks/useSettings', () => ({
    useSettingHistory: () => state.historyQuery,
}));

beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function () {
        this.removeAttribute('open');
    };
    globalThis.ResizeObserver = class {
        constructor(cb: ResizeObserverCallback) {
            state.resizeCb = () => cb([], this as unknown as ResizeObserver);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
    };
});

describe('SettingHistoryDrawer & buildSettingHint branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.historyQuery = {isPending: false, isError: false, error: null, refetch: vi.fn(), data: undefined};
    });
    afterEach(cleanup);

    const t = (key: string, params?: Record<string, string | number>) => {
        if (key === 'adminPlatform.settings.notes.billing_tax_rate') return 'Custom billing note';
        return params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key;
    };

    it('covers every buildSettingHint branch (INTEGER/DECIMAL min/max combos, STRING pattern/max, URL/JSON/ENUM/BOOLEAN, notes, emptyAllowed, isPublic)', () => {
        expect(flatKey('billing.tax-rate')).toBe('billing_tax_rate');

        const base: TypedSetting = {
            configKey: 'billing.tax-rate',
            valueType: 'INTEGER',
            minValue: 1,
            maxValue: 10,
            valuePattern: null,
            emptyAllowed: true,
            isPublic: true,
        } as unknown as TypedSetting;

        expect(buildSettingHint(base, t, String)).toContain('between:min=1,max=10');
        expect(buildSettingHint({...base, maxValue: null}, t, String)).toContain('atLeast:min=1');
        expect(buildSettingHint({...base, minValue: null, valueType: 'DECIMAL'}, t, String)).toContain('atMost:max=10');
        expect(buildSettingHint({...base, minValue: null, maxValue: null}, t, String)).toContain('Custom billing note');
        expect(buildSettingHint({...base, configKey: 'app.name', valueType: 'STRING', valuePattern: '^[a-z]+$', maxValue: 50}, t, String)).toContain('pattern');
        expect(buildSettingHint({...base, configKey: 'app.name', valueType: 'STRING', valuePattern: null, maxValue: null, emptyAllowed: true, isPublic: false}, t, String)).toContain('emptyHidden');
        expect(buildSettingHint({...base, valueType: 'BOOLEAN', emptyAllowed: false, isPublic: false}, t, String)).toBe('Custom billing note');
        expect(buildSettingHint({...base, valueType: 'ENUM', emptyAllowed: false, isPublic: false}, t, String)).toBe('Custom billing note');
        expect(buildSettingHint({...base, valueType: 'JSON' as TypedSetting['valueType'], emptyAllowed: false, isPublic: false}, t, String)).toContain('hint.JSON');
    });

    it('renders SettingHistoryDrawer empty and populated states (null, empty string, value, null changedBy)', () => {
        const setting = {configKey: 'billing.fee', valueType: 'STRING'} as TypedSetting;
        state.historyQuery.data = [];
        const {rerender} = render(<SettingHistoryDrawer setting={setting} title="Fee" onClose={vi.fn()}/>);
        expect(screen.getByText('adminPlatform.settings.historyEmpty')).toBeTruthy();

        state.historyQuery.data = [
            {id: 1, changedAt: '2026-01-01T00:00:00Z', changedBy: 'admin', oldValue: null, newValue: ''},
            {id: 2, changedAt: '2026-01-02T00:00:00Z', changedBy: null, oldValue: '', newValue: '15'},
        ] as unknown as SettingHistoryEntry[];
        rerender(<SettingHistoryDrawer setting={setting} title="Fee" onClose={vi.fn()}/>);
        expect(screen.getByText('15')).toBeTruthy();
        expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    });
});
