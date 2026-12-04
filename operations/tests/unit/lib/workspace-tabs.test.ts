// @vitest-environment jsdom
import {beforeEach, describe, expect, it} from 'vitest';
import {
    WORKSPACE_TAB_LIMIT,
    closeOtherWorkspaceTabs,
    closeWorkspaceTab,
    openWorkspaceTab,
    readWorkspaceTabs,
    withPinnedTab,
    writeWorkspaceTabs,
    type WorkspaceTab,
} from '@/lib/workspace-tabs';

describe('lib/workspace-tabs', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('reads and writes valid tabs up to WORKSPACE_TAB_LIMIT and ignores corrupt JSON', () => {
        expect(readWorkspaceTabs('k')).toEqual([]);
        localStorage.setItem('k', '{bad');
        expect(readWorkspaceTabs('k')).toEqual([]);
        localStorage.setItem('k', '"not-array"');
        expect(readWorkspaceTabs('k')).toEqual([]);

        const many: WorkspaceTab[] = Array.from({length: WORKSPACE_TAB_LIMIT + 3}, (_, i) => ({
            href: `/p${i}`,
            path: `/p${i}`,
        }));
        writeWorkspaceTabs('k', many);
        expect(readWorkspaceTabs('k')).toHaveLength(WORKSPACE_TAB_LIMIT);
    });

    it('keeps pinned tab first once and returns same array reference if already valid', () => {
        const tabs: WorkspaceTab[] = [
            {href: '/missions', path: '/missions/1'},
            {href: '/', path: '/'},
            {href: '/', path: '/dup'},
        ];
        const normalized = withPinnedTab(tabs, '/');
        expect(normalized).toEqual([
            {href: '/', path: '/'},
            {href: '/missions', path: '/missions/1'},
        ]);
        expect(withPinnedTab(normalized, '/')).toBe(normalized);
        expect(withPinnedTab([], '/')).toEqual([{href: '/', path: '/'}]);
    });

    it('opens/updates tabs and evicts oldest non-pinned tab when over limit', () => {
        const initial: WorkspaceTab[] = [
            {href: '/', path: '/'},
            {href: '/a', path: '/a'},
            {href: '/b', path: '/b'},
        ];
        // No-op returns exact reference
        expect(openWorkspaceTab(initial, {href: '/a', path: '/a'}, '/', 3)).toBe(initial);
        // Updating existing tab path replaces in place
        expect(openWorkspaceTab(initial, {href: '/a', path: '/a/42'}, '/', 3)).toEqual([
            {href: '/', path: '/'},
            {href: '/a', path: '/a/42'},
            {href: '/b', path: '/b'},
        ]);
        // Opening past limit=3 evicts '/a' (oldest closable), never pinned '/'
        expect(openWorkspaceTab(initial, {href: '/c', path: '/c'}, '/', 3)).toEqual([
            {href: '/', path: '/'},
            {href: '/b', path: '/b'},
            {href: '/c', path: '/c'},
        ]);
    });

    it('protects pinned tab from closing, picks right/left neighbor when closing active tab, and supports closeOther', () => {
        const tabs: WorkspaceTab[] = [
            {href: '/', path: '/'},
            {href: '/a', path: '/a/1'},
            {href: '/b', path: '/b/2'},
        ];
        expect(closeWorkspaceTab(tabs, '/', '/', '/')).toEqual({tabs});
        expect(closeWorkspaceTab(tabs, '/missing', '/a', '/')).toEqual({tabs});
        // Closing inactive tab does not return next
        expect(closeWorkspaceTab(tabs, '/b', '/a', '/')).toEqual({tabs: tabs.slice(0, 2)});
        // Closing active middle tab navigates to right neighbor '/b/2'
        expect(closeWorkspaceTab(tabs, '/a', '/a', '/')).toEqual({
            tabs: [tabs[0], tabs[2]],
            next: '/b/2',
        });
        // Closing active last tab navigates to left neighbor '/a/1'
        expect(closeWorkspaceTab(tabs, '/b', '/b', '/')).toEqual({
            tabs: [tabs[0], tabs[1]],
            next: '/a/1',
        });
        expect(closeOtherWorkspaceTabs(tabs, '/', '/b')).toEqual([tabs[0], tabs[2]]);
    });
});
