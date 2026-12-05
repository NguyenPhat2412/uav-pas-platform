// @vitest-environment jsdom
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {OfflineConnectionOverlay} from '@/components/shared/OfflineConnectionOverlay';
import {TRANSPORT_EVENT, type TransportState} from '@/lib/api';

const probeMock = vi.fn<() => Promise<TransportState>>();

vi.mock('@/lib/api', async (orig) => {
    const actual = await orig<typeof import('@/lib/api')>();
    return {...actual, probeApiHealth: () => probeMock()};
});

describe('OfflineConnectionOverlay', () => {
    beforeEach(() => {
        localStorage.clear();
        probeMock.mockReset();
        Object.defineProperty(window.navigator, 'onLine', {value: true, configurable: true});
    });

    it('stays hidden when online, shows maintenance/unreachable overlay on TRANSPORT_EVENT, dismisses to pill, and recovers on retry', async () => {
        const {container} = render(<OfflineConnectionOverlay />);
        expect(container.firstChild).toBeNull();

        act(() => {
            window.dispatchEvent(new CustomEvent(TRANSPORT_EVENT, {detail: {state: 'maintenance', status: 503}}));
        });
        expect(screen.getByRole('alert')).toBeTruthy();
        expect(screen.getByText(/Hệ thống đang bảo trì/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'Tạm xem trang hiện tại'}));
        expect(screen.queryByRole('alert')).toBeNull();
        fireEvent.click(screen.getByRole('button', {name: /Hệ thống đang bảo trì/}));
        expect(screen.getByRole('alert')).toBeTruthy();

        probeMock.mockResolvedValue('online');
        fireEvent.click(screen.getByRole('button', {name: 'Thử kết nối lại'}));
        await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    });
});
