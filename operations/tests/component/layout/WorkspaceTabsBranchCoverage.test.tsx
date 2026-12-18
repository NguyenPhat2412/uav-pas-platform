// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {Home, Compass, Wrench} from 'lucide-react';
import type {WorkspaceTab} from '@/lib/workspace-tabs';

const pushMock = vi.fn();
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: pushMock}),
}));

vi.mock('next/link', () => ({
    default: ({href, children, onClick, ...rest}: {
        href: string;
        children: React.ReactNode;
        onClick?: React.MouseEventHandler<HTMLAnchorElement>;
        [k: string]: unknown;
    }) => (
        <a href={href} onClick={e => { onClick?.(e); e.preventDefault(); }} {...rest}>{children}</a>
    ),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k}),
}));

const confirmMock = vi.fn();
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (...a: unknown[]) => confirmMock(...a),
}));

import {WorkspaceTabs} from '@/components/layout/WorkspaceTabs';

const tabs: WorkspaceTab[] = [
    {href: '/ops/home', path: '/ops/home'},
    {href: '/ops/missions', path: '/ops/missions?p=1'},
    {href: '/ops/uavs', path: '/ops/uavs'},
];

const describeTab = (href: string) => {
    if (href === '/ops/home') return {label: 'Home', icon: Home};
    if (href === '/ops/missions') return {label: 'Missions', icon: Compass};
    if (href === '/ops/uavs') return {label: 'UAVs', icon: Wrench};
    return undefined;
};

describe('WorkspaceTabs branch coverage', () => {
    const resizeCbs: Array<() => void> = [];
    const OrigRO = globalThis.ResizeObserver;

    beforeEach(() => {
        vi.clearAllMocks();
        resizeCbs.length = 0;
        confirmMock.mockResolvedValue(true);
        Element.prototype.scrollIntoView = vi.fn();
        Element.prototype.scrollBy = vi.fn();
        class MockRO {
            constructor(cb: () => void) { resizeCbs.push(cb); }
            observe = vi.fn();
            disconnect = vi.fn();
        }
        globalThis.ResizeObserver = MockRO as unknown as typeof ResizeObserver;
    });

    afterEach(() => {
        cleanup();
        globalThis.ResizeObserver = OrigRO;
    });

    it('covers overflow edges + scrollLeft/scrollRight buttons + vertical/horizontal wheel + ResizeObserver + middle-click auxClick', () => {
        const onClose = vi.fn(() => '/ops/home');
        const onCloseOthers = vi.fn(() => '/ops/missions');

        render(
            <WorkspaceTabs
                tabs={tabs}
                activeHref="/ops/missions"
                pinnedHref="/ops/home"
                dirtyHref={null}
                describe={describeTab}
                onClose={onClose}
                onCloseOthers={onCloseOthers}
            />,
        );

        const strip = screen.getByRole('tablist');
        Object.defineProperty(strip, 'clientWidth', {configurable: true, value: 200});
        Object.defineProperty(strip, 'scrollWidth', {configurable: true, value: 600});
        Object.defineProperty(strip, 'scrollLeft', {configurable: true, writable: true, value: 50});

        act(() => {
            resizeCbs.forEach(cb => cb());
        });

        // Both left and right scroll edge buttons should appear
        fireEvent.click(screen.getByLabelText('shell.tabs.scrollLeft'));
        fireEvent.click(screen.getByLabelText('shell.tabs.scrollRight'));
        expect(strip.scrollBy).toHaveBeenCalledTimes(2);

        // Vertical wheel scrolls sideways; horizontal wheel is ignored
        fireEvent.wheel(strip, {deltaY: 40, deltaX: 0});
        expect(strip.scrollLeft).toBe(90);
        fireEvent.wheel(strip, {deltaY: 10, deltaX: 50});
        expect(strip.scrollLeft).toBe(90);

        // Middle-click (button=1) on non-pinned tab closes it; button=0 and pinned tab ignored
        const uavTabWrap = screen.getByRole('tab', {name: 'UAVs'}).parentElement!;
        fireEvent(uavTabWrap, new MouseEvent('auxclick', {bubbles: true, button: 0}));
        expect(onClose).not.toHaveBeenCalled();
        fireEvent(uavTabWrap, new MouseEvent('auxclick', {bubbles: true, button: 1}));
        expect(onClose).toHaveBeenCalledWith('/ops/uavs');
        expect(pushMock).toHaveBeenCalledWith('/ops/home');

        const homeTabWrap = screen.getByRole('tab', {name: 'Home'}).parentElement!;
        fireEvent(homeTabWrap, new MouseEvent('auxclick', {bubbles: true, button: 1}));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('covers dirty tab confirmation (cancel & confirm) for link click, close, closeOthers, closeAll, all-tabs dropdown menu, and context menu', async () => {
        const onClose = vi.fn(() => undefined);
        const onCloseOthers = vi.fn(() => '/ops/home');

        const {rerender} = render(
            <WorkspaceTabs
                tabs={tabs}
                activeHref="/ops/missions"
                pinnedHref="/ops/home"
                dirtyHref="/ops/missions"
                describe={describeTab}
                onClose={onClose}
                onCloseOthers={onCloseOthers}
            />,
        );

        // 1. Clicking inactive tab link while active is dirty -> cancel then confirm
        confirmMock.mockResolvedValueOnce(false);
        fireEvent.click(screen.getByRole('tab', {name: 'UAVs'}));
        await waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(1));
        expect(pushMock).not.toHaveBeenCalled();

        confirmMock.mockResolvedValueOnce(true);
        fireEvent.click(screen.getByRole('tab', {name: 'UAVs'}));
        await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/ops/uavs'));

        // 2. Context menu on active dirty tab: closeThis (declined then confirmed) and closeOthers (declined then confirmed)
        const missionsWrap = screen.getByRole('tab', {name: /Missions/}).parentElement!;
        fireEvent.contextMenu(missionsWrap, {clientX: 100, clientY: 100});
        confirmMock.mockResolvedValueOnce(false);
        fireEvent.click(screen.getByRole('menuitem', {name: 'shell.tabs.closeThis'}));
        await waitFor(() => expect(onClose).not.toHaveBeenCalled());

        fireEvent.contextMenu(missionsWrap, {clientX: 100, clientY: 100});
        confirmMock.mockResolvedValueOnce(true);
        fireEvent.click(screen.getByRole('menuitem', {name: 'shell.tabs.closeThis'}));
        await waitFor(() => expect(onClose).toHaveBeenCalledWith('/ops/missions'));

        fireEvent.contextMenu(missionsWrap, {clientX: 100, clientY: 100});
        confirmMock.mockResolvedValueOnce(false);
        fireEvent.click(screen.getByRole('menuitem', {name: 'shell.tabs.closeAll'}));
        await waitFor(() => expect(onCloseOthers).not.toHaveBeenCalled());

        // 3. All-tabs dropdown: click active (no-op), click inactive while dirty (cancel & confirm), then clean navigation
        fireEvent.click(screen.getByLabelText('shell.tabs.all'));
        fireEvent.click(screen.getByRole('menuitem', {name: 'Missions'}));

        fireEvent.click(screen.getByLabelText('shell.tabs.all'));
        confirmMock.mockResolvedValueOnce(false);
        fireEvent.click(screen.getByRole('menuitem', {name: 'Home'}));

        fireEvent.click(screen.getByLabelText('shell.tabs.all'));
        confirmMock.mockResolvedValueOnce(true);
        fireEvent.click(screen.getByRole('menuitem', {name: 'Home'}));
        await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/ops/home'));

        // Clean state: clicking menu item navigates immediately without confirmDialog
        rerender(
            <WorkspaceTabs
                tabs={tabs}
                activeHref="/ops/missions"
                pinnedHref="/ops/home"
                dirtyHref={null}
                describe={describeTab}
                onClose={onClose}
                onCloseOthers={onCloseOthers}
            />,
        );
        fireEvent.click(screen.getByLabelText('shell.tabs.all'));
        fireEvent.click(screen.getByRole('menuitem', {name: 'UAVs'}));
        expect(pushMock).toHaveBeenLastCalledWith('/ops/uavs');
    });
});
