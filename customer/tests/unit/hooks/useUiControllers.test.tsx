// @vitest-environment jsdom
import {act, render, renderHook} from '@testing-library/react';
import {useRef} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useDialogFocusTrap} from '@/hooks/useDialogFocusTrap';
import {useDropdownMenu} from '@/hooks/useDropdownMenu';
import {useSidebarController} from '@/hooks/useSidebarController';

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

describe('UI controller hooks (dialog focus trap, dropdown menu, sidebar controller)', () => {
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
        expect(getByText('Item 1')).toBeTruthy();
        act(() => {
            document.dispatchEvent(new Event('pointerdown', {bubbles: true}));
        });
        expect(queryByText('Item 1')).toBeNull();
    });

    it('useSidebarController persists collapse toggle and closes mobile drawer on Escape', () => {
        const {result} = renderHook(() => useSidebarController('sidebar-test-key'));
        expect(result.current.collapsed).toBe(false);

        act(() => result.current.toggleCollapsed());
        expect(result.current.collapsed).toBe(true);
        expect(localStorage.getItem('sidebar-test-key')).toBe('true');

        act(() => result.current.setOpen(true));
        expect(result.current.railCollapsed).toBe(false);
        act(() => {
            document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
        });
        expect(result.current.open).toBe(false);
    });
});
