// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, render, renderHook, waitFor} from '@testing-library/react';
import {useRef, type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useDialogFocusTrap} from '@/hooks/useDialogFocusTrap';
import {useDropdownMenu} from '@/hooks/useDropdownMenu';
import {useSidebarController} from '@/hooks/useSidebarController';
import {useSidebarShortcut} from '@/hooks/useSidebarShortcut';
import {useSidebarCounts} from '@/hooks/useSidebarCounts';
import {UnsavedChangesContext, useUnsavedChanges, useWorkspaceTabs} from '@/hooks/useWorkspaceTabs';
import {readBrowserStorage, useBrowserStorage, writeBrowserStorage} from '@/hooks/useBrowserStorage';
import {useAlertMessage} from '@/hooks/useAlertMessage';
import type {PlatformAlert} from '@/types/alerts.types';

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 1, role: 'ROLE_ADMIN'}, can: () => true, permissionsReady: true}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) => {
            if (key === 'admin.health.component.database') return 'PostgreSQL';
            if (key === 'adminPlatform.alerts.sources.billing') return 'Billing Engine';
            if (key === 'alerts.down') return `${params?.component} via ${params?.source} down`;
            if (key === 'adminPlatform.alerts.messages.MISSIONS_OVERDUE') return `${params?.code}|${params?.status}|${params?.hours}`;
            return key;
        },
    }),
}));

function TestDialog({open, onClose}: {open: boolean; onClose: () => void}) {
    const ref = useRef<HTMLDivElement>(null);
    useDialogFocusTrap(ref, open, onClose);
    return (
        <div ref={ref} tabIndex={-1}>
            <button type="button">First</button>
            <button type="button">Last</button>
        </div>
    );
}

function TestDropdown() {
    const {open, setOpen, root, trigger} = useDropdownMenu();
    return (
        <div ref={root}>
            <button ref={trigger} type="button" onClick={() => setOpen(v => !v)}>Toggle</button>
            {open && (
                <div>
                    <button role="menuitem" type="button">Item 1</button>
                    <button role="menuitem" type="button">Item 2</button>
                </div>
            )}
        </div>
    );
}

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('UI controller, workspace tabs, browser storage, sidebar & alert message hooks', () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        vi.stubGlobal('matchMedia', vi.fn(() => ({
            matches: false,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        })));
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        document.body.style.overflow = '';
    });

    it('useDialogFocusTrap locks body overflow, wraps Tab focus, and closes on Escape', () => {
        const onClose = vi.fn();
        const {getByText, unmount} = render(<TestDialog open={true} onClose={onClose} />);
        expect(document.body.style.overflow).toBe('hidden');

        const first = getByText('First');
        const last = getByText('Last');
        vi.spyOn(first, 'getClientRects').mockReturnValue([{} as DOMRect] as unknown as DOMRectList);
        vi.spyOn(last, 'getClientRects').mockReturnValue([{} as DOMRect] as unknown as DOMRectList);

        last.focus();
        document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', bubbles: true, cancelable: true}));
        expect(document.activeElement).toBe(first);

        document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', shiftKey: true, bubbles: true, cancelable: true}));
        expect(document.activeElement).toBe(last);

        document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
        expect(onClose).toHaveBeenCalledTimes(1);

        unmount();
        expect(document.body.style.overflow).toBe('');
    });

    it('useDropdownMenu navigates menuitems with arrows and closes on Escape or outside pointerdown', () => {
        const {getByText, queryByText} = render(<TestDropdown />);
        act(() => getByText('Toggle').click());
        expect(document.activeElement).toBe(getByText('Item 1'));

        act(() => {
            document.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, cancelable: true}));
        });
        expect(document.activeElement).toBe(getByText('Item 2'));

        act(() => {
            document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
        });
        expect(queryByText('Item 1')).toBeNull();

        act(() => getByText('Toggle').click());
        act(() => {
            document.dispatchEvent(new Event('pointerdown', {bubbles: true}));
        });
        expect(queryByText('Item 1')).toBeNull();
    });

    it('useSidebarController persists collapse toggle and useSidebarShortcut handles Ctrl+B outside inputs', () => {
        const {result, unmount} = renderHook(() => useSidebarController('admin-sidebar-key'));
        expect(result.current.collapsed).toBe(false);
        act(() => result.current.toggleCollapsed());
        expect(result.current.collapsed).toBe(true);
        expect(localStorage.getItem('admin-sidebar-key')).toBe('true');

        act(() => result.current.setOpen(true));
        act(() => {
            document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
        });
        expect(result.current.open).toBe(false);
        unmount();

        const toggle = vi.fn();
        renderHook(() => useSidebarShortcut(toggle));
        window.dispatchEvent(new KeyboardEvent('keydown', {key: 'b', ctrlKey: true, cancelable: true}));
        expect(toggle).toHaveBeenCalledTimes(1);

        const input = document.createElement('input');
        document.body.appendChild(input);
        input.dispatchEvent(new KeyboardEvent('keydown', {key: 'b', ctrlKey: true, bubbles: true, cancelable: true}));
        expect(toggle).toHaveBeenCalledTimes(1);
    });

    it('useWorkspaceTabs opens, closes, closes others, and integrates with useUnsavedChanges', () => {
        const {result, rerender} = renderHook(
            ({activeHref, pathname}: {activeHref: string; pathname: string}) =>
                useWorkspaceTabs({storageKey: 'admin-tabs', pinnedHref: '/admin', activeHref, pathname}),
            {initialProps: {activeHref: '/admin/users', pathname: '/admin/users'}},
        );
        expect(result.current.tabs.map(t => t.href)).toEqual(['/admin', '/admin/users']);

        rerender({activeHref: '/admin/billing', pathname: '/admin/billing?tab=invoices'});
        expect(result.current.tabs.map(t => t.href)).toEqual(['/admin', '/admin/users', '/admin/billing']);

        act(() => result.current.reportDirty(true));
        expect(result.current.dirtyHref).toBe('/admin/billing');

        let nextPath: string | undefined;
        act(() => {
            nextPath = result.current.closeOthers('/admin/users');
        });
        expect(nextPath).toBe('/admin/users');

        act(() => {
            result.current.close('/admin/users');
        });
        expect(result.current.tabs.map(t => t.href)).toEqual(['/admin']);

        const report = vi.fn();
        const unsavedWrapper = ({children}: {children: ReactNode}) => (
            <UnsavedChangesContext.Provider value={report}>{children}</UnsavedChangesContext.Provider>
        );
        const unsaved = renderHook(() => useUnsavedChanges(true), {wrapper: unsavedWrapper});
        expect(report).toHaveBeenCalledWith(true);

        const beforeUnload = new Event('beforeunload', {cancelable: true});
        window.dispatchEvent(beforeUnload);
        expect(beforeUnload.defaultPrevented).toBe(true);
        unsaved.unmount();
        expect(report).toHaveBeenCalledWith(false);
    });

    it('useBrowserStorage syncs writes/removals and useAlertMessage & useSidebarCounts format real data', async () => {
        const {result} = renderHook(() => useBrowserStorage('theme-pref'));
        expect(result.current).toBeNull();

        act(() => {
            expect(writeBrowserStorage('theme-pref', 'dark')).toBe(true);
        });
        expect(result.current).toBe('dark');
        expect(readBrowserStorage('theme-pref')).toBe('dark');

        act(() => {
            writeBrowserStorage('theme-pref', null);
        });
        expect(result.current).toBeNull();

        const alertMsg = renderHook(() => useAlertMessage());
        expect(
            alertMsg.result.current({
                code: 'DB_DOWN',
                messageKey: 'alerts.down',
                params: {component: 'database', source: 'billing'},
            } as unknown as PlatformAlert),
        ).toBe('PostgreSQL via Billing Engine down');
        // MISSIONS_OVERDUE: the raw mission status is shown through the presentation label (vi default)
        expect(
            alertMsg.result.current({
                code: 'MISSIONS_OVERDUE',
                messageKey: 'adminPlatform.alerts.messages.MISSIONS_OVERDUE',
                params: {code: 'MSN-1', status: 'IN_PROGRESS', hours: 14},
            } as unknown as PlatformAlert),
        ).toBe('MSN-1|Đang thực hiện|14');
        expect(
            alertMsg.result.current({code: 'RAW_CODE', messageKey: 'missing.key', params: {}} as unknown as PlatformAlert),
        ).toBe('RAW_CODE');

        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.endsWith('/unread-count')) return json({unreadCount: 4});
            return json({pipeline: {waiting: 1, scheduled: 2, active: 3}, pendingInvoices: {count: 2}});
        }));

        const qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        const wrapper = ({children}: {children: ReactNode}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        const counts = renderHook(() => useSidebarCounts(), {wrapper});
        await waitFor(() => expect(counts.result.current.unreadNotifications).toBe(4));
        expect(counts.result.current).toEqual({activeMissions: 6, pendingInvoices: 2, unreadNotifications: 4});
    });
});
