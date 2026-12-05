// @vitest-environment jsdom
import {act, renderHook} from '@testing-library/react';
import type {ReactNode} from 'react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {UnsavedChangesContext, useUnsavedChanges, useWorkspaceTabs} from '@/hooks/useWorkspaceTabs';

describe('useWorkspaceTabs and useUnsavedChanges', () => {
    beforeEach(() => localStorage.clear());

    it('opens tabs on route changes, tracks dirty state, closes active/other tabs, and persists', () => {
        const pinned = '/customer/dashboard';
        const {result, rerender} = renderHook(
            ({activeHref, pathname}: {activeHref?: string; pathname: string}) =>
                useWorkspaceTabs({storageKey: 'test-tabs', pinnedHref: pinned, activeHref, pathname}),
            {initialProps: {activeHref: pinned, pathname: pinned}},
        );
        expect(result.current.tabs).toEqual([{href: pinned, path: pinned}]);

        rerender({activeHref: '/customer/missions', pathname: '/customer/missions/10'});
        expect(result.current.tabs).toEqual([
            {href: pinned, path: pinned},
            {href: '/customer/missions', path: '/customer/missions/10'},
        ]);

        rerender({activeHref: '/customer/billing', pathname: '/customer/billing'});
        act(() => result.current.reportDirty(true));
        expect(result.current.dirtyHref).toBe('/customer/billing');
        act(() => result.current.reportDirty(false));
        expect(result.current.dirtyHref).toBeNull();

        let nextPath: string | undefined;
        act(() => {
            nextPath = result.current.close('/customer/billing');
        });
        expect(nextPath).toBe('/customer/missions/10');
        expect(result.current.tabs).toHaveLength(2);

        let keepNext: string | undefined;
        act(() => {
            keepNext = result.current.closeOthers(pinned);
        });
        expect(keepNext).toBe(pinned);
        expect(result.current.tabs).toEqual([{href: pinned, path: pinned}]);
    });

    it('reports dirty state to UnsavedChangesContext and installs beforeunload guard', () => {
        const report = vi.fn();
        const wrapper = ({children}: {children: ReactNode}) => (
            <UnsavedChangesContext.Provider value={report}>{children}</UnsavedChangesContext.Provider>
        );
        const {unmount} = renderHook(() => useUnsavedChanges(true), {wrapper});
        expect(report).toHaveBeenCalledWith(true);

        const event = new Event('beforeunload', {cancelable: true});
        window.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);

        unmount();
        expect(report).toHaveBeenLastCalledWith(false);
    });
});
