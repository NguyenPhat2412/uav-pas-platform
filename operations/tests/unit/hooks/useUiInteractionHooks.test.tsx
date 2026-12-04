// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {useRef} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useDialogFocusTrap} from '@/hooks/useDialogFocusTrap';
import {useDropdownMenu} from '@/hooks/useDropdownMenu';
import {useSidebarController} from '@/hooks/useSidebarController';

function mockVisibleRects(element: HTMLElement) {
    Object.defineProperty(element, 'getClientRects', {
        configurable: true,
        value: () => [{width: 100, height: 30}],
    });
}

function DialogHarness({open, onClose, empty}: { open: boolean; onClose?: () => void; empty?: boolean }) {
    const dialogRef = useRef<HTMLDivElement>(null);
    useDialogFocusTrap(dialogRef, open, onClose);
    return (
        <div>
            <button type="button">Trigger</button>
            {open && (
                <div ref={dialogRef} role="dialog" tabIndex={-1}>
                    {!empty && (
                        <>
                            <button type="button">First</button>
                            <button type="button">Last</button>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

function DropdownHarness({arrowNavigation = true}: { arrowNavigation?: boolean }) {
    const {open, setOpen, close, root, trigger} = useDropdownMenu({arrowNavigation});
    return (
        <div>
            <button type="button">Outside</button>
            <div ref={root}>
                <button ref={trigger} type="button" onClick={() => setOpen(v => !v)}>
                    Toggle
                </button>
                {open && (
                    <div role="menu">
                        <button type="button" role="menuitem">Item 1</button>
                        <button type="button" role="menuitem" onClick={close}>Item 2</button>
                    </div>
                )}
            </div>
        </div>
    );
}

function SidebarHarness({storageKey = 'test_sidebar'}: { storageKey?: string }) {
    const {open, setOpen, collapsed, railCollapsed, toggleCollapsed, shortcut, menuButton, rail, navList} =
        useSidebarController(storageKey);
    return (
        <div>
            <span data-testid="state">{`${open}|${collapsed}|${railCollapsed}|${shortcut}`}</span>
            <button ref={menuButton} type="button" onClick={() => setOpen(v => !v)}>
                Menu
            </button>
            <button type="button" onClick={toggleCollapsed}>
                Collapse
            </button>
            <aside ref={rail}>
                <button type="button" className="rail-close" onClick={() => setOpen(false)}>
                    CloseRail
                </button>
                <nav ref={navList}>
                    <button type="button" aria-current="page">Nav A</button>
                    <button type="button">Nav B</button>
                </nav>
            </aside>
        </div>
    );
}

describe('hooks/useDialogFocusTrap, useDropdownMenu, useSidebarController', () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.sessionStorage.clear();
        document.body.style.overflow = '';
    });

    afterEach(() => {
        cleanup();
    });

    it('useDialogFocusTrap locks body scroll, traps Tab/Shift+Tab, and closes on Escape', () => {
        vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
            cb(0);
            return 1;
        });
        vi.stubGlobal('cancelAnimationFrame', vi.fn());

        const onClose = vi.fn();
        const {rerender} = render(<DialogHarness open={false} onClose={onClose} />);
        const trigger = screen.getByRole('button', {name: 'Trigger'});
        trigger.focus();

        rerender(<DialogHarness open={true} onClose={onClose} />);
        expect(document.body.style.overflow).toBe('hidden');

        const first = screen.getByRole('button', {name: 'First'});
        const last = screen.getByRole('button', {name: 'Last'});
        mockVisibleRects(first);
        mockVisibleRects(last);

        // Tab from last wraps to first
        last.focus();
        fireEvent.keyDown(document, {key: 'Tab'});
        expect(document.activeElement).toBe(first);

        // Shift+Tab from first wraps to last
        fireEvent.keyDown(document, {key: 'Tab', shiftKey: true});
        expect(document.activeElement).toBe(last);

        // Escape triggers onClose
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(onClose).toHaveBeenCalledTimes(1);

        // Closing restores overflow and focus
        rerender(<DialogHarness open={false} onClose={onClose} />);
        expect(document.body.style.overflow).toBe('');
        expect(document.activeElement).toBe(trigger);
    });

    it('useDialogFocusTrap focuses dialog root when there are no focusable children', () => {
        vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
            cb(0);
            return 1;
        });
        render(<DialogHarness open={true} empty={true} />);
        const dialog = screen.getByRole('dialog');
        fireEvent.keyDown(document, {key: 'Tab'});
        expect(document.activeElement).toBe(dialog);
    });

    it('useDropdownMenu navigates menuitems with arrows, closes on Escape restoring trigger focus, and closes on outside pointerdown', () => {
        render(<DropdownHarness />);
        const toggle = screen.getByRole('button', {name: 'Toggle'});
        fireEvent.click(toggle);

        const item1 = screen.getByRole('menuitem', {name: 'Item 1'});
        const item2 = screen.getByRole('menuitem', {name: 'Item 2'});
        expect(document.activeElement).toBe(item1);

        fireEvent.keyDown(document, {key: 'ArrowDown'});
        expect(document.activeElement).toBe(item2);

        fireEvent.keyDown(document, {key: 'ArrowUp'});
        expect(document.activeElement).toBe(item1);

        fireEvent.keyDown(document, {key: 'Escape'});
        expect(screen.queryByRole('menu')).toBeNull();
        expect(document.activeElement).toBe(toggle);

        // Open again and click outside
        fireEvent.click(toggle);
        expect(screen.getByRole('menu')).toBeTruthy();
        fireEvent.pointerDown(screen.getByRole('button', {name: 'Outside'}));
        expect(screen.queryByRole('menu')).toBeNull();
    });

    it('useSidebarController toggles collapse, handles Ctrl+B shortcut, traps focus while drawer is open, and closes on desktop resize', () => {
        let mediaChangeHandler: (() => void) | null = null;
        let desktopMatches = false;
        vi.stubGlobal('matchMedia', vi.fn(() => ({
            get matches() {
                return desktopMatches;
            },
            addEventListener: (_e: string, fn: () => void) => {
                mediaChangeHandler = fn;
            },
            removeEventListener: vi.fn(),
        })));
        Element.prototype.scrollIntoView = vi.fn();

        render(<SidebarHarness storageKey="ops_sb_test" />);
        expect(screen.getByTestId('state').textContent).toContain('false|false|false|');

        // Toggle collapse persists to localStorage
        fireEvent.click(screen.getByRole('button', {name: 'Collapse'}));
        expect(screen.getByTestId('state').textContent).toContain('false|true|true|');
        expect(window.localStorage.getItem('ops_sb_test')).toBe('true');

        // Ctrl+B toggles back
        fireEvent.keyDown(window, {key: 'b', ctrlKey: true});
        expect(screen.getByTestId('state').textContent).toContain('false|false|false|');

        // Open drawer locks overflow and handles Tab/Escape
        fireEvent.click(screen.getByRole('button', {name: 'Menu'}));
        expect(document.body.style.overflow).toBe('hidden');
        const closeRail = screen.getByRole('button', {name: 'CloseRail'});
        const navB = screen.getByRole('button', {name: 'Nav B'});
        mockVisibleRects(closeRail);
        mockVisibleRects(navB);

        navB.focus();
        fireEvent.keyDown(document, {key: 'Tab'});
        expect(document.activeElement).toBe(closeRail);

        fireEvent.keyDown(document, {key: 'Tab', shiftKey: true});
        expect(document.activeElement).toBe(navB);

        // Match media desktop closes drawer
        desktopMatches = true;
        act(() => {
            mediaChangeHandler?.();
        });
        expect(screen.getByTestId('state').textContent).toContain('false|');

        // Reopen and close via Escape
        fireEvent.click(screen.getByRole('button', {name: 'Menu'}));
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(screen.getByTestId('state').textContent).toContain('false|');
    });
});
