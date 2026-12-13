// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {SarCockpitPanel} from '@/components/sar/SarCockpitPanel';

const confirmDialog = vi.fn();
const toastSuccess = vi.fn();
const toastWarning = vi.fn();
const toastError = vi.fn();
const toastInfo = vi.fn();

const authState = {
    user: {id: 5} as { id: number } | null,
    perms: new Set<string>(['MISSION_VIEW_ALL', 'MISSION_STATUS_UPDATE']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        can: (code: string) => authState.perms.has(code),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatDate: (iso: string) => iso,
        formatNumber: (n: number) => String(n),
    }),
}));

vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (...args: unknown[]) => confirmDialog(...args),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...args: unknown[]) => toastSuccess(...args),
        warning: (...args: unknown[]) => toastWarning(...args),
        error: (...args: unknown[]) => toastError(...args),
        info: (...args: unknown[]) => toastInfo(...args),
    },
}));

vi.mock('@/components/sar/SarTacticalMap', () => ({
    SarTacticalMap: ({mission, selectedId}: { mission: { missionCode: string }; selectedId: number | null }) => (
        <div data-testid="sar-map">{`${mission.missionCode}|${selectedId ?? 'none'}`}</div>
    ),
}));

vi.mock('@/components/visuals/UavModelViewer', () => ({
    UavModelViewer: ({serial}: { serial: string }) => <div data-testid="uav-model">{serial}</div>,
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

const sampleMission = {
    missionId: 70,
    missionCode: 'SAR-070',
    missionTitle: 'Tìm kiếm tàu cá Sơn Trà',
    sarStatus: 'TARGET_LOCATED',
    priority: 'URGENT',
    stationName: 'Trạm Sơn Trà',
    stationLatitude: 16.05,
    stationLongitude: 108.2,
    operatorName: 'Kỹ sư An',
    uavId: 12,
    uavSerialNumber: 'M350-SAR',
    uavModel: 'Matrice 350 RTK',
    startTime: new Date(Date.now() - 120_000).toISOString(),
    updatedAt: '2026-06-15T08:30:00Z',
    victimCountEstimated: 2,
    lkpLatitude: 16.06,
    lkpLongitude: 108.21,
};

const sampleDetection = {
    id: 901,
    missionId: 70,
    aiTaskId: 301,
    label: 'Person',
    confidence: 0.91,
    latitude: 16.061,
    longitude: 108.215,
    boxTop: 10,
    boxLeft: 20,
    boxWidth: 15,
    boxHeight: 25,
    verified: false,
    trackingId: 'TRK-1',
    createdAt: '2026-06-15T08:29:00Z',
};

function renderCockpit() {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    return render(
        <QueryClientProvider client={qc}>
            <SarCockpitPanel />
        </QueryClientProvider>,
    );
}

describe('components/sar/SarCockpitPanel', () => {
    beforeEach(() => {
        confirmDialog.mockReset();
        toastSuccess.mockReset();
        toastWarning.mockReset();
        toastError.mockReset();
        toastInfo.mockReset();
        authState.user = {id: 5};
        authState.perms = new Set(['MISSION_VIEW_ALL', 'MISSION_STATUS_UPDATE']);
    });

    afterEach(cleanup);

    it('renders load error alert and empty state with role-aware link', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'SAR offline'}, 500)));
        renderCockpit();
        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('opsShared.sar.cockpit.loadError'));

        cleanup();
        authState.perms = new Set(['MISSION_VIEW']);
        vi.stubGlobal('fetch', vi.fn(async () => json([])));
        renderCockpit();
        await waitFor(() => expect(screen.getByText('opsShared.sar.cockpit.emptyTitle')).toBeTruthy());
        expect(screen.getByRole('link', {name: 'operationsNav.assignedMissions'}).getAttribute('href')).toBe('/operations/assigned-missions');
    });

    it('renders mission cockpit, guides target selection before dispatch, confirms rescue dispatch & RTH, and respects read-only permissions', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/detections')) return json([sampleDetection]);
            if (url.includes('/tasks')) {
                return json([{
                    id: 301,
                    taskType: 'THERMAL_PERSON',
                    processingNode: 'KV260_EDGE',
                    status: 'COMPLETED',
                    confidenceThreshold: 0.5,
                    mediaId: null,
                    createdAt: '2026-06-15T08:28:00Z',
                }]);
            }
            if (url.includes('/telemetry')) {
                return json({
                    latitude: 16.06,
                    longitude: 108.21,
                    altitudeAglMeters: 65,
                    groundSpeedMs: 10,
                    batteryPct: 78,
                    satellites: 18,
                    headingDeg: 90,
                    rtkStatus: 'FIXED',
                    stale: false,
                    ageSeconds: 2,
                });
            }
            if (url.includes('/dispatch-rescue')) return json({status: 'QUEUED', eventType: 'RESCUE_DISPATCH'});
            if (url.includes('/return-to-home')) return json({status: 'UNCONFIGURED', eventType: 'RTH'});
            return json([sampleMission]);
        }));

        renderCockpit();

        await waitFor(() => expect(screen.getByText('Tìm kiếm tàu cá Sơn Trà')).toBeTruthy());
        expect(await screen.findByText('78%')).toBeTruthy();

        // Clicking dispatch without selecting target shows info toast
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.sar.cockpit.dispatchButton'}));
        expect(toastInfo).toHaveBeenCalledWith('opsShared.sar.cockpit.selectTarget');

        // Select detection box in AiViewfinder and confirm rescue dispatch
        const detectionBox = await screen.findByRole('button', {name: /opsShared\.sar\.viewfinder\.boxAria/});
        fireEvent.click(detectionBox);
        expect(screen.getByTestId('sar-map').textContent).toBe('SAR-070|901');

        confirmDialog.mockResolvedValueOnce(true);
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.sar.cockpit.dispatchButton'}));
        await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith(expect.stringContaining('dispatchQueued')));

        // RTH confirmed -> unconfigured warning toast
        confirmDialog.mockResolvedValueOnce(true);
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.sar.cockpit.rthButton'}));
        await waitFor(() => expect(toastWarning).toHaveBeenCalledWith(expect.stringContaining('rthUnconfigured')));

        // Read-only operator sees cockpit without dispatch/RTH buttons
        cleanup();
        authState.perms = new Set(['MISSION_VIEW']);
        renderCockpit();
        await waitFor(() => expect(screen.getByText('Tìm kiếm tàu cá Sơn Trà')).toBeTruthy());
        expect(screen.queryByRole('button', {name: 'opsShared.sar.cockpit.dispatchButton'})).toBeNull();
        expect(screen.queryByRole('button', {name: 'opsShared.sar.cockpit.rthButton'})).toBeNull();
    });
});
