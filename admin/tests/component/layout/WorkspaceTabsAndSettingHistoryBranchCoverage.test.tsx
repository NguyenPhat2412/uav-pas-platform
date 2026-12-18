// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {Home, Layers} from 'lucide-react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {WorkspaceTabs} from '@/components/layout/WorkspaceTabs';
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

describe('WorkspaceTabs branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.confirmResult = true;
        Element.prototype.scrollIntoView = vi.fn();
        Element.prototype.scrollBy = vi.fn();
    });
    afterEach(cleanup);

    const makeTabs = (count: number) =>
        Array.from({length: count}, (_, i) => ({
            href: i === 0 ? '/admin' : `/admin/p${i}`,
            path: i === 0 ? '/admin' : `/admin/p${i}`,
        }));

    const describeTab = (href: string) =>
        href.startsWith('/admin') ? {label: href === '/admin' ? 'Overview' : `Page ${href.slice(-1)}`, icon: href === '/admin' ? Home : Layers} : undefined;

    it('covers scroll edges, wheel horizontal scroll, dirty tab click confirm/cancel, overflow menu navigate/close, and context menu actions', async () => {
        const onClose = vi.fn((href: string) => (href === '/admin/p1' ? '/admin' : undefined));
        const onCloseOthers = vi.fn(() => '/admin');

        // 8 tabs -> triggers overflow menu (+2)
        render(
            <WorkspaceTabs
                tabs={makeTabs(8)}
                activeHref="/admin/p1"
                pinnedHref="/admin"
                dirtyHref="/admin/p1"
                describe={describeTab}
                onClose={onClose}
                onCloseOthers={onCloseOthers}
            />,
        );

        const strip = screen.getByRole('tablist');
        Object.defineProperty(strip, 'scrollWidth', {value: 900, configurable: true});
        Object.defineProperty(strip, 'clientWidth', {value: 300, configurable: true});
        Object.defineProperty(strip, 'scrollLeft', {value: 50, writable: true, configurable: true});

        // Fire ResizeObserver callback -> sets edges.left=true and edges.right=true
        act(() => state.resizeCb?.());

        // Click scrollLeft and scrollRight buttons
        fireEvent.click(screen.getByRole('button', {name: 'shell.tabs.scrollLeft'}));
        fireEvent.click(screen.getByRole('button', {name: 'shell.tabs.scrollRight'}));
        expect(Element.prototype.scrollBy).toHaveBeenCalledTimes(2);

        // Wheel event: deltaX >= deltaY (no-op) vs vertical wheel (scrolls horizontally)
        fireEvent.wheel(strip, {deltaX: 50, deltaY: 10});
        fireEvent.wheel(strip, {deltaX: 0, deltaY: 40});
        expect(strip.scrollLeft).toBe(90);

        // Click another primary tab while active tab is dirty -> confirm false then true
        state.confirmResult = false;
        fireEvent.click(screen.getByRole('tab', {name: 'Overview'}));
        await waitFor(() => expect(state.routerPush).not.toHaveBeenCalled());

        state.confirmResult = true;
        fireEvent.click(screen.getByRole('tab', {name: 'Overview'}));
        await waitFor(() => expect(state.routerPush).toHaveBeenCalledWith('/admin'));

        // Open overflow menu -> click item (dirty confirm), and click close button inside overflow menu
        const moreBtn = screen.getByRole('button', {name: /moreTabs/});
        fireEvent.click(moreBtn);
        const menuItems = screen.getAllByRole('menuitem');
        fireEvent.click(menuItems[0]);
        await waitFor(() => expect(state.routerPush).toHaveBeenCalledTimes(2));

        // Re-open overflow menu and close an overflow tab
        fireEvent.click(moreBtn);
        const menuCloseBtns = screen.getAllByRole('button', {name: /shell\.tabs\.close/});
        fireEvent.click(menuCloseBtns[menuCloseBtns.length - 1]);
        await waitFor(() => expect(onClose).toHaveBeenCalled());

        // Context menu on non-pinned tab -> test closeThis, closeOthers, closeAll
        const p2Tab = screen.getByRole('tab', {name: 'Page 2'}).parentElement!;
        fireEvent.contextMenu(p2Tab, {clientX: 100, clientY: 100});
        fireEvent.click(screen.getByRole('menuitem', {name: 'shell.tabs.closeThis'}));
        await waitFor(() => expect(onClose).toHaveBeenCalledWith('/admin/p2'));

        // Context menu -> closeOthers with dirty cancelled first, then closeAll with dirty confirmed
        state.confirmResult = false;
        fireEvent.contextMenu(p2Tab, {clientX: 100, clientY: 100});
        fireEvent.click(screen.getByRole('menuitem', {name: 'shell.tabs.closeOthers'}));
        await waitFor(() => expect(onCloseOthers).not.toHaveBeenCalled());

        state.confirmResult = true;
        fireEvent.contextMenu(p2Tab, {clientX: 100, clientY: 100});
        fireEvent.click(screen.getByRole('menuitem', {name: 'shell.tabs.closeAll'}));
        await waitFor(() => expect(onCloseOthers).toHaveBeenCalledWith(undefined));

        // Middle-click (auxClick button=1) on pinned (ignored) and non-pinned active (dirty cancel)
        state.confirmResult = false;
        fireEvent(screen.getByRole('tab', {name: 'Overview'}).parentElement!, new MouseEvent('auxclick', {bubbles: true, button: 1}));
        fireEvent(screen.getByRole('tab', {name: /Page 1/}).parentElement!, new MouseEvent('auxclick', {bubbles: true, button: 1}));
    });

    it('covers clean tab navigation from all-tabs menu (no overflow, active vs inactive tab)', () => {
        render(
            <WorkspaceTabs
                tabs={makeTabs(2)}
                activeHref="/admin/p1"
                pinnedHref="/admin"
                dirtyHref={null}
                describe={describeTab}
                onClose={vi.fn()}
                onCloseOthers={vi.fn()}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: 'shell.tabs.all'}));
        // Clicking already-active item -> no push
        fireEvent.click(screen.getByRole('menuitem', {name: 'Page 1'}));
        expect(state.routerPush).not.toHaveBeenCalled();

        // Re-open and click inactive item -> direct push without confirm
        fireEvent.click(screen.getByRole('button', {name: 'shell.tabs.all'}));
        fireEvent.click(screen.getByRole('menuitem', {name: 'Overview'}));
        expect(state.routerPush).toHaveBeenCalledWith('/admin');
    });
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
