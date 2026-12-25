// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {TRANSPORT_EVENT} from '@/lib/api';

const xm = vi.hoisted(() => ({
    probeResult: 'online' as 'online' | 'server_unreachable' | 'maintenance',
    orderSummary: {isSuccess: true, data: {pending: 120, scheduled: 3, inFlight: 0, delivered: 2, toReview: 1}},
}));

vi.mock('next/link', () => ({
    default: ({href, children, className, ...rest}: {href: string; children: ReactNode; className?: string; [k: string]: unknown}) => (
        <a href={href} className={className} {...rest}>{children}</a>
    ),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
    }),
}));
vi.mock('@/lib/api', async (importOriginal) => {
    const orig = await importOriginal<typeof import('@/lib/api')>();
    return {
        ...orig,
        probeApiHealth: vi.fn(async () => xm.probeResult),
    };
});
vi.mock('@/hooks/useCustomerProjects', () => ({
    useOrderSummary: () => xm.orderSummary,
    useOrderRealtimeSync: () => ({wsConnected: true}),
}));

import {TrendChart} from '@/components/dashboard/AdminTrendChart';
import {PortalErrorView} from '@/components/shared/PortalErrorView';
import {OfflineConnectionOverlay} from '@/components/shared/OfflineConnectionOverlay';
import {OrderStatusBar} from '@/components/mission/customer/OrderStatusBar';

describe('AdminTrendChart branch coverage', () => {
    afterEach(cleanup);

    it('covers bars (short/medium/long labels, hover enter/leave), area (single/multi point, dashed, mousemove/leave), and matrix modes', () => {
        const longLabels = Array.from({length: 40}, (_, i) => `D${i + 1}`);
        const medLabels = Array.from({length: 20}, (_, i) => `M${i + 1}`);
        const series = [
            {key: 'a', label: 'A', color: '#0284c7', values: longLabels.map((_, i) => (i % 3 === 0 ? 0 : i + 1))},
            {key: 'b', label: 'B', color: '#f97316', dashed: true, values: longLabels.map((_, i) => i % 2)},
        ];

        // 1. Bars mode with >35 labels + hover enter/leave
        const r1 = render(<TrendChart labels={longLabels} series={series} ariaLabel="Trend long" mode="bars" />);
        const barsContainer = r1.container.querySelector('.flex.h-full.items-end')!;
        fireEvent.mouseEnter(barsContainer.children[1]);
        fireEvent.mouseLeave(barsContainer);
        r1.unmount();

        // 2. Bars mode with 20 labels (10 < count <= 35)
        const r2 = render(
            <TrendChart
                labels={medLabels}
                series={[{key: 'a', label: 'A', color: '#0284c7', values: medLabels.map((_, i) => i)}]}
                ariaLabel="Trend med"
                mode="bars"
            />,
        );
        r2.unmount();

        // 3. Area mode with multi-point + mouseMove + mouseLeave
        const r3 = render(
            <TrendChart
                labels={['D1', 'D2', 'D3']}
                series={[
                    {key: 'a', label: 'A', color: '#0284c7', values: [2, 5, 3]},
                    {key: 'b', label: 'B', color: '#ef4444', dashed: true, values: [1, 2, 4]},
                ]}
                ariaLabel="Trend area"
                mode="area"
            />,
        );
        const areaBox = r3.container.querySelector('.relative.h-full.w-full')!;
        fireEvent.mouseMove(areaBox, {clientX: 50});
        fireEvent.mouseLeave(areaBox);
        r3.unmount();

        // 4. Area mode single point (count <= 1)
        const r4 = render(
            <TrendChart labels={['Only']} series={[{key: 'a', label: 'A', color: '#0284c7', values: [4]}]} ariaLabel="Trend single" mode="area" />,
        );
        const singleBox = r4.container.querySelector('.relative.h-full.w-full')!;
        fireEvent.mouseMove(singleBox, {clientX: 10});
        r4.unmount();

        // 5. Matrix mode
        render(<TrendChart labels={['D1', 'D2']} series={[{key: 'a', label: 'A', color: '#0284c7', values: [1, 3]}]} ariaLabel="Trend matrix" mode="matrix" />);
        expect(screen.getByLabelText('Trend matrix')).toBeTruthy();
    });
});

describe('PortalErrorView, OfflineConnectionOverlay & OrderStatusBar branch coverage', () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        xm.probeResult = 'online';
        xm.orderSummary = {isSuccess: true, data: {pending: 120, scheduled: 3, inFlight: 0, delivered: 2, toReview: 1}};
    });
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('covers all PortalErrorView exception kinds, technical details, retry, reload, and inShell variants', () => {
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const origLoc = window.location;
        const reloadSpy = vi.fn();
        Object.defineProperty(window, 'location', {configurable: true, value: {...origLoc, reload: reloadSpy, pathname: '/customer/x'}});

        try {
            const cases: Array<Error & {status?: number; code?: string}> = [
                Object.assign(new Error('HTTP 401'), {status: 401, code: 'UNAUTH'}),
                Object.assign(new Error('HTTP 403'), {status: 403}),
                Object.assign(new Error('HTTP 404'), {status: 404}),
                Object.assign(new Error('HTTP 429'), {status: 429}),
                Object.assign(new Error('HTTP 503'), {status: 503}),
                Object.assign(new Error('Failed to fetch'), {status: 0}),
                Object.assign(new Error('ChunkLoadError: Loading chunk 12 failed'), {name: 'ChunkLoadError'}),
                new Error('Boom'),
            ];
            for (const err of cases) {
                const reset = vi.fn();
                const r = render(<PortalErrorView error={err} reset={reset} area="customer" homeHref="/customer/dashboard" inShell={err.status === 404} />);
                // Status and code are for the console; the visitor only gets the support reference.
                expect(screen.getByText('errorPage.reference').textContent).not.toMatch(/HTTP|UNAUTH/);
                fireEvent.click(screen.getByText('errorPage.reload'));
                const retryBtn = screen.queryByText('errorPage.retry');
                if (retryBtn) fireEvent.click(retryBtn);
                r.unmount();
            }
            expect(reloadSpy).toHaveBeenCalled();
            expect(consoleSpy).toHaveBeenCalled();
        } finally {
            Object.defineProperty(window, 'location', {configurable: true, value: origLoc});
        }
    });

    it('covers OfflineConnectionOverlay transport events (maintenance, server_unreachable, online), dismiss/restore pill, retry, and en/ja locales', async () => {
        localStorage.setItem('uav_locale', 'en');
        render(<OfflineConnectionOverlay />);

        // Transport event with empty detail ignored
        act(() => {
            window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {}}));
        });
        expect(screen.queryByRole('alertdialog')).toBeNull();

        // Maintenance mode in English
        act(() => {
            window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'maintenance'}}));
        });
        expect(screen.getByText('We are upgrading the system')).toBeTruthy();

        // Dismiss -> shows pill -> click pill restores overlay
        fireEvent.click(screen.getByText('Later'));
        fireEvent.click(screen.getByText(/System upgrade in progress/));
        expect(screen.getByRole('alertdialog')).toBeTruthy();

        // Switch to ja + server_unreachable
        localStorage.setItem('uav_locale', 'ja');
        act(() => {
            window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'server_unreachable'}}));
        });
        expect(screen.getByText('システムをアップグレード中です')).toBeTruthy();

        // Click retry -> probes online -> clears overlay
        xm.probeResult = 'online';
        fireEvent.click(screen.getByText('今すぐ再試行'));
        await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

        // Offline event while navigator.onLine = false -> offline mode
        const origOnLine = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine');
        Object.defineProperty(navigator, 'onLine', {configurable: true, value: false});
        xm.probeResult = 'server_unreachable';
        localStorage.setItem('uav_locale', 'vi');
        act(() => {
            window.dispatchEvent(new Event('offline'));
        });
        await waitFor(() => expect(screen.getByText('Máy của bạn đang mất mạng')).toBeTruthy());

        // Online transport event clears overlay
        act(() => {
            window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'online'}}));
        });
        expect(screen.queryByRole('alertdialog')).toBeNull();
        if (origOnLine) Object.defineProperty(Navigator.prototype, 'onLine', origOnLine);
        else Object.defineProperty(navigator, 'onLine', {configurable: true, value: true});
    });

    it('covers OrderStatusBar button mode (showAllTab, 99+ badge, select/toggle, ArrowLeft/ArrowRight) and linkMode', () => {
        const onSelect = vi.fn();

        // Button mode with showAllTab & activeGroup='PENDING'
        const r1 = render(<OrderStatusBar showAllTab activeGroup="PENDING" onSelectGroup={onSelect} />);
        expect(screen.getByText('99+')).toBeTruthy();
        const buttons = screen.getAllByRole('button');
        fireEvent.click(buttons[0]); // All tab
        expect(onSelect).toHaveBeenCalledWith('');
        fireEvent.click(buttons[1]); // Active PENDING toggles off -> ''
        expect(onSelect).toHaveBeenCalledWith('');
        fireEvent.click(buttons[2]); // SCHEDULED selects 'SCHEDULED'
        expect(onSelect).toHaveBeenCalledWith('SCHEDULED');
        fireEvent.keyDown(buttons[1], {key: 'ArrowRight'});
        fireEvent.keyDown(buttons[1], {key: 'ArrowLeft'});
        fireEvent.keyDown(buttons[1], {key: 'Enter'});
        r1.unmount();

        // Link mode with activeGroup='' & failed summary query
        xm.orderSummary = {isSuccess: false, data: null as never};
        render(<OrderStatusBar linkMode showAllTab activeGroup="" />);
        expect(screen.getAllByRole('link')).toHaveLength(5);
    });
});
