// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode; [k: string]: unknown}) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k}),
}));

import {PortalErrorView} from '@/components/shared/PortalErrorView';

describe('PortalErrorView branch coverage', () => {
    const reloadMock = vi.fn();
    const origLocation = window.location;

    beforeEach(() => {
        vi.clearAllMocks();
        sessionStorage.clear();
        localStorage.clear();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        Object.defineProperty(window, 'location', {
            configurable: true,
            value: {...origLocation, pathname: '/operations/test', reload: reloadMock},
        });
        Object.defineProperty(navigator, 'onLine', {configurable: true, value: true});
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        Object.defineProperty(window, 'location', {configurable: true, value: origLocation});
    });

    it('covers stale_build auto-reload (including sessionStorage fallback & throwing storage), offline kind, inShell, and manual reload button', () => {
        // 1. stale_build auto-reloads when no prior timestamp
        const chunkErr = Object.assign(new Error('Loading chunk 123 failed'), {name: 'ChunkLoadError'});
        const {unmount} = render(
            <PortalErrorView error={chunkErr} reset={vi.fn()} area="operations" homeHref="/operations" inShell />,
        );
        expect(screen.getByText('errorPage.staleTitle')).toBeTruthy();
        expect(reloadMock).toHaveBeenCalledTimes(1);
        unmount();

        // 2. stale_build within cooldown skips auto-reload
        sessionStorage.setItem('uav_chunk_reload_at', String(Date.now()));
        const {unmount: unmount2} = render(
            <PortalErrorView error={chunkErr} reset={vi.fn()} area="operations" homeHref="/operations" />,
        );
        expect(reloadMock).toHaveBeenCalledTimes(1);
        unmount2();

        // 3. stale_build with throwing sessionStorage still reloads
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
        const {unmount: unmount3} = render(
            <PortalErrorView error={chunkErr} reset={vi.fn()} area="operations" homeHref="/operations" />,
        );
        expect(reloadMock).toHaveBeenCalledTimes(2);
        unmount3();

        // 4. offline kind + manual reload button sets reloading=true
        Object.defineProperty(navigator, 'onLine', {configurable: true, value: false});
        render(
            <PortalErrorView error={new Error('Failed to fetch')} reset={vi.fn()} area="customer" homeHref="/customer" />,
        );
        expect(screen.getByText('errorPage.offlineTitle')).toBeTruthy();
        const reloadBtn = screen.getByRole('button', {name: 'errorPage.reload'});
        fireEvent.click(reloadBtn);
        expect(reloadMock).toHaveBeenCalledTimes(3);
    });
});
