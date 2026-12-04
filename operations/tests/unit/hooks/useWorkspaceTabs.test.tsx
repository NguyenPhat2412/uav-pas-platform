// @vitest-environment jsdom
import {act, cleanup, renderHook} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {UnsavedChangesContext, useUnsavedChanges, useWorkspaceTabs} from '@/hooks/useWorkspaceTabs';

describe('hooks/useWorkspaceTabs & useUnsavedChanges', () => {
    beforeEach(() => {
        window.sessionStorage.clear();
        window.localStorage.clear();
    });

    afterEach(cleanup);

    it('opens visited tabs, persists them, closes tabs, closes others, and tracks dirty state', () => {
        const {result, rerender} = renderHook(
            ({activeHref, pathname}: { activeHref?: string; pathname: string }) =>
                useWorkspaceTabs({
                    storageKey: 'test_ops_tabs',
                    pinnedHref: '/dashboard',
                    activeHref,
                    pathname,
                }),
            {initialProps: {activeHref: '/dashboard', pathname: '/dashboard'}},
        );

        expect(result.current.tabs.map(t => t.href)).toEqual(['/dashboard']);

        rerender({activeHref: '/missions', pathname: '/missions/42'});
        expect(result.current.tabs.map(t => t.href)).toEqual(['/dashboard', '/missions']);

        rerender({activeHref: '/maintenance', pathname: '/maintenance'});
        expect(result.current.tabs.map(t => t.href)).toEqual(['/dashboard', '/missions', '/maintenance']);

        // Mark current active tab dirty, then clean
        act(() => {
            result.current.reportDirty(true);
        });
        expect(result.current.dirtyHref).toBe('/maintenance');
        act(() => {
            result.current.reportDirty(false);
        });
        expect(result.current.dirtyHref).toBeNull();

        // Close current active tab -> returns navigation target
        let nextPath: string | undefined;
        act(() => {
            nextPath = result.current.close('/maintenance');
        });
        expect(nextPath).toBe('/missions/42');
        expect(result.current.tabs.map(t => t.href)).toEqual(['/dashboard', '/missions']);

        // Reopen maintenance and closeOthers keeping /missions while on /maintenance
        rerender({activeHref: '/maintenance', pathname: '/maintenance'});
        let redirect: string | undefined;
        act(() => {
            redirect = result.current.closeOthers('/missions');
        });
        expect(redirect).toBe('/missions/42');
        expect(result.current.tabs.map(t => t.href)).toEqual(['/dashboard', '/missions']);
    });

    it('reports dirty changes to UnsavedChangesContext and registers beforeunload warning', () => {
        const report = vi.fn();
        function Wrapper({children}: { children: ReactNode }) {
            return <UnsavedChangesContext.Provider value={report}>{children}</UnsavedChangesContext.Provider>;
        }

        const {rerender, unmount} = renderHook(
            ({dirty}: { dirty: boolean }) => useUnsavedChanges(dirty),
            {initialProps: {dirty: true}, wrapper: Wrapper},
        );
        expect(report).toHaveBeenCalledWith(true);

        const event = new Event('beforeunload', {cancelable: true});
        window.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);

        rerender({dirty: false});
        expect(report).toHaveBeenCalledWith(false);

        unmount();
    });
});
