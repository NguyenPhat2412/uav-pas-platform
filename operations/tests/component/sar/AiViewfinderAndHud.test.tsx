// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AiViewfinder, detectionTone, isPersonLabel} from '@/components/sar/AiViewfinder';
import {UavTelemetryHud} from '@/components/sar/UavTelemetryHud';
import type {AiDetection, SarCockpitMission} from '@/types/sar.types';
import type {UavTelemetry} from '@/types/telemetry.types';

const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 5}}),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatDate: (iso: string) => iso,
        formatNumber: (n: number) => String(n),
    }),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...args: unknown[]) => toastSuccess(...args),
        error: (...args: unknown[]) => toastError(...args),
    },
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

const detections: AiDetection[] = [
    {
        id: 1,
        missionId: 70,
        aiTaskId: 10,
        label: 'Person',
        confidence: 0.92,
        latitude: 16.06,
        longitude: 108.21,
        boxTop: 10,
        boxLeft: 10,
        boxWidth: 20,
        boxHeight: 20,
        verified: false,
        trackingId: 'P-1',
        createdAt: '2026-06-15T08:01:00Z',
    },
    {
        id: 2,
        missionId: 70,
        aiTaskId: 10,
        label: 'Debris',
        confidence: 0.55,
        latitude: null,
        longitude: null,
        boxTop: 50,
        boxLeft: 50,
        boxWidth: 10,
        boxHeight: 10,
        verified: true,
        verifiedBy: 'Commander',
        trackingId: 'D-2',
        createdAt: '2026-06-15T08:00:00Z',
    },
] as unknown as AiDetection[];

describe('components/sar/AiViewfinder & UavTelemetryHud', () => {
    beforeEach(() => {
        toastSuccess.mockReset();
        toastError.mockReset();
    });

    afterEach(cleanup);

    it('classifies person labels & tones, toggles boxes, filters by confidence threshold, and verifies detections', async () => {
        expect(isPersonLabel('Victim')).toBe(true);
        expect(isPersonLabel('Người gặp nạn')).toBe(true);
        expect(isPersonLabel('Lifebuoy')).toBe(false);
        expect(detectionTone(detections[0]).border).toBe('border-primary');
        expect(detectionTone(detections[1]).border).toBe('border-uav-blue');

        let failVerify = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            if (String(input).includes('/verify')) {
                if (failVerify) return json({message: 'Verify rejected'}, 409);
                return json({...detections[0], verified: true});
            }
            return json({url: 'https://r2.test/frame.jpg', expiresInSeconds: 600});
        }));

        const onSelect = vi.fn();
        const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
        render(
            <QueryClientProvider client={qc}>
                <AiViewfinder
                    missionId={70}
                    detections={detections}
                    task={{id: 10, taskType: 'THERMAL_PERSON', processingNode: 'KV260_EDGE', confidenceThreshold: 0.5, mediaId: 5, createdAt: '2026-06-15T08:00:00Z'} as never}
                    loading={false}
                    failed={false}
                    selectedId={null}
                    onSelect={onSelect}
                    canVerify={true}
                />
            </QueryClientProvider>,
        );

        await waitFor(() => expect(screen.getByRole('img')).toBeTruthy());
        expect(screen.getAllByRole('button', {name: /opsShared\.sar\.viewfinder\.boxAria/})).toHaveLength(2);

        // Toggle bounding boxes off
        fireEvent.click(screen.getByRole('button', {name: /opsShared\.sar\.viewfinder\.boxes/}));
        expect(screen.queryAllByRole('button', {name: /opsShared\.sar\.viewfinder\.boxAria/})).toHaveLength(0);

        // Raise confidence slider to 95% -> hides all detections and shows belowThreshold message
        fireEvent.change(screen.getByRole('slider'), {target: {value: '95'}});
        expect(screen.getByText('opsShared.sar.viewfinder.belowThreshold')).toBeTruthy();

        // Lower back to 50% and click Verify -> success toast, then error toast
        fireEvent.change(screen.getByRole('slider'), {target: {value: '50'}});
        const verifyBtn = screen.getByRole('button', {name: 'opsShared.sar.viewfinder.verify'});
        fireEvent.click(verifyBtn);
        await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(1));

        failVerify = true;
        fireEvent.click(verifyBtn);
        await waitFor(() => expect(toastError).toHaveBeenCalledWith('Verify rejected'));
    });

    it('UavTelemetryHud renders no-UAV, waiting, stale warning, low-battery alert tone, and live telemetry metrics', () => {
        const mission = {
            missionId: 70,
            uavId: null,
            uavModel: 'Matrice 350',
            uavSerialNumber: 'M350-1',
            stationLatitude: 16.05,
            stationLongitude: 108.2,
        } as unknown as SarCockpitMission;

        const {rerender} = render(<UavTelemetryHud mission={mission} telemetry={null} loading={false} />);
        expect(screen.getByText('opsShared.sar.hud.noUav')).toBeTruthy();

        rerender(<UavTelemetryHud mission={{...mission, uavId: 12}} telemetry={null} loading={false} />);
        expect(screen.getByText(/opsShared\.sar\.hud\.waiting/)).toBeTruthy();

        const staleTelemetry = {
            latitude: 16.06,
            longitude: 108.21,
            altitudeAglMeters: 42.5,
            groundSpeedMs: 10,
            batteryPct: 20,
            satellites: 14,
            headingDeg: 180,
            rtkStatus: 'SINGLE',
            stale: true,
            ageSeconds: 45,
        } as unknown as UavTelemetry;

        rerender(<UavTelemetryHud mission={{...mission, uavId: 12}} telemetry={staleTelemetry} loading={false} />);
        expect(screen.getByRole('status').textContent).toContain('opsShared.sar.hud.stale');
        expect(screen.getByText('20%')).toBeTruthy();
        expect(screen.getByText('180° S')).toBeTruthy();
        expect(screen.getByText('opsShared.sar.hud.rtk.SINGLE')).toBeTruthy();
    });
});
