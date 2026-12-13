'use client';

import {useCallback, useEffect, useRef, useState} from 'react';

const EMPTY_PEEK_PROPS: Record<string, never> = {};
const NOOP = () => {};

/**
 * Custom hook dùng chung cho cả 3 cổng (Admin, Operations, Customer):
 * - Desktop luôn giữ dạng cột icon cố định (hover mở flyout nhóm, không mở rộng che nội dung).
 * - Mobile (< lg) mở ngăn kéo đầy đủ khi bấm menu (`open === true`) kèm focus trap & Escape.
 */
export function useSidebarController(storageKey = 'uav_sidebar_collapsed') {
    const [open, setOpen] = useState(false);
    const collapsed = true;
    const menuButton = useRef<HTMLButtonElement>(null);
    const rail = useRef<HTMLElement>(null);

    useEffect(() => {
        if (!open) return;
        const trigger = menuButton.current;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        rail.current?.querySelector<HTMLButtonElement>('.rail-close')?.focus();
        const close = () => {
            setOpen(false);
            menuButton.current?.focus();
        };
        const keydown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') close();
            if (event.key !== 'Tab') return;
            const items = [
                ...(rail.current?.querySelectorAll<HTMLElement>(
                    'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled)',
                ) ?? []),
            ].filter(el => el.getClientRects().length);
            const first = items[0];
            const last = items[items.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first?.focus();
            }
        };
        const desktop = window.matchMedia('(min-width: 1024px)');
        const resize = () => {
            if (desktop.matches) setOpen(false);
        };
        desktop.addEventListener('change', resize);
        document.addEventListener('keydown', keydown);
        return () => {
            document.body.style.overflow = previousOverflow;
            requestAnimationFrame(() => trigger?.focus());
            document.removeEventListener('keydown', keydown);
            desktop.removeEventListener('change', resize);
        };
    }, [open]);

    const toggleCollapsed = NOOP;
    const shortcut = '';
    const peeking = false;
    const railCollapsed = collapsed && !open;

    // Admin and operations pages each mount their own shell, so the nav list would jump back to the
    // top on every click. Keep its scroll offset for the tab and restore it when the next page mounts.
    const navList = useCallback((node: HTMLElement | null) => {
        if (!node) return;
        // Admin and operations share the collapse key, so the portal segment keeps their offsets apart.
        const navScrollKey = `${storageKey}_nav_scroll_${window.location.pathname.split('/')[1]}`;
        try {
            const saved = Number(sessionStorage.getItem(navScrollKey));
            if (saved > 0) node.scrollTop = saved;
        } catch {
            // ignore storage errors
        }
        node.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({block: 'nearest'});
        node.addEventListener('scroll', () => {
            try {
                sessionStorage.setItem(navScrollKey, String(node.scrollTop));
            } catch {
                // ignore storage errors
            }
        }, {passive: true});
    }, [storageKey]);

    return {
        open,
        setOpen,
        collapsed,
        railCollapsed,
        peeking,
        peekProps: EMPTY_PEEK_PROPS,
        toggleCollapsed,
        shortcut,
        menuButton,
        rail,
        navList,
    };
}
