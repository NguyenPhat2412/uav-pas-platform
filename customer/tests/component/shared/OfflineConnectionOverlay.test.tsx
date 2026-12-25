// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {useRef} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {OfflineConnectionOverlay} from '@/components/shared/OfflineConnectionOverlay';
import {useDialogFocusTrap} from '@/hooks/useDialogFocusTrap';
import {TRANSPORT_EVENT, type TransportState} from '@/lib/api';

const probeMock = vi.fn<() => Promise<TransportState>>();

vi.mock('@/lib/api', async (orig) => {
    const actual = await orig<typeof import('@/lib/api')>();
    return {...actual, probeApiHealth: () => probeMock()};
});

const transport = (state: TransportState) =>
    act(() => { window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state}})); });
const wait = (seconds: number) => act(async () => { await vi.advanceTimersByTimeAsync(seconds * 1000); });

describe('OfflineConnectionOverlay', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        localStorage.clear();
        probeMock.mockReset();
        Object.defineProperty(window.navigator, 'onLine', {value: true, configurable: true});
    });
    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('announces the upgrade with the UAV, counts down 30 seconds, retries by itself and closes when back', async () => {
        const {container} = render(<OfflineConnectionOverlay/>);
        expect(container.firstChild).toBeNull();

        transport('server_unreachable');
        const popup = screen.getByRole('alertdialog', {name: 'Hệ thống đang nâng cấp một chút'});
        expect(popup.textContent).toContain('thử lại sau 30 giây nha');
        expect(popup.textContent).not.toMatch(/\b50\d\b|HTTP|máy chủ/i);
        expect(popup.querySelector('svg[data-mood="upgrading"]')).toBeTruthy();

        await wait(10);
        expect(screen.getByText('Tự thử lại sau 20 giây')).toBeTruthy();
        expect(probeMock).not.toHaveBeenCalled();

        probeMock.mockResolvedValueOnce('maintenance');
        await wait(20);
        expect(probeMock).toHaveBeenCalledTimes(1);
        await wait(1);
        expect(screen.getByText('Tự thử lại sau 29 giây')).toBeTruthy();

        probeMock.mockResolvedValue('online');
        await wait(30);
        expect(screen.queryByRole('alertdialog')).toBeNull();
        expect(container.firstChild).toBeNull();
    });

    it('steps aside on "later" but keeps retrying, and reopens from the pill', async () => {
        render(<OfflineConnectionOverlay/>);
        transport('maintenance');
        fireEvent.click(screen.getByRole('button', {name: 'Để sau'}));
        expect(screen.queryByRole('alertdialog')).toBeNull();
        await wait(5);
        fireEvent.click(screen.getByRole('button', {name: /đang nâng cấp · Tự thử lại sau 25 giây/}));
        expect(screen.getByRole('alertdialog')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'Để sau'}));
        probeMock.mockResolvedValue('online');
        await wait(30);
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('does not blame an upgrade when the visitor has no network', async () => {
        Object.defineProperty(window.navigator, 'onLine', {value: false, configurable: true});
        probeMock.mockResolvedValue('server_unreachable');
        render(<OfflineConnectionOverlay/>);
        await wait(0);
        const popup = screen.getByRole('alertdialog', {name: 'Máy của bạn đang mất mạng'});
        expect(popup.textContent).not.toMatch(/nâng cấp|Tự thử lại/);
        expect(popup.querySelector('svg[data-mood="lost"]')).toBeTruthy();
    });

    it('takes Escape for itself, so the form open underneath keeps what was typed', () => {
        const closeForm = vi.fn();
        function Form() {
            const ref = useRef<HTMLDivElement>(null);
            useDialogFocusTrap(ref, true, closeForm);
            return <div ref={ref}><input aria-label="note"/></div>;
        }
        const {unmount} = render(<><Form/><OfflineConnectionOverlay/></>);
        transport('maintenance');
        expect(document.body.style.overflow).toBe('hidden');

        fireEvent.keyDown(document, {key: 'Escape'});
        expect(screen.queryByRole('alertdialog')).toBeNull();
        expect(closeForm).not.toHaveBeenCalled();
        expect(document.body.style.overflow).toBe('hidden');

        fireEvent.keyDown(document, {key: 'Escape'});
        expect(closeForm).toHaveBeenCalledTimes(1);
        unmount();
        expect(document.body.style.overflow).toBe('');
    });
});
