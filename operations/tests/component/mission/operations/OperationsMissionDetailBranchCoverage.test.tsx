// @vitest-environment jsdom
import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {Mission} from '@/types/mission.types';

const push = vi.fn();
const replace = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();
const invalidateQueries = vi.fn();

vi.mock('@/api/marketplace.api', () => ({
    marketplaceApi: {listPilots: vi.fn().mockResolvedValue([])},
}));

const authState = {
    user: {id: 1, fullName: 'Pilot One'} as {id: number; fullName: string} | null,
    isAuthenticated: true,
    isLoading: false,
    permissionsReady: true,
    perms: new Set<string>([
        'MISSION_VIEW', 'MISSION_VIEW_ALL', 'MISSION_CONFIRM', 'MISSION_STATUS_UPDATE',
        'MISSION_ASSIGN_STATION', 'MISSION_ASSIGN_UAV', 'MISSION_ASSIGN_OPERATOR',
        'MISSION_RESERVE_EQUIPMENT', 'MISSION_TIMELINE_VIEW', 'MISSION_MEDIA_VIEW',
        'MISSION_MEDIA_UPLOAD', 'MEDIA_VIEW', 'STATION_VIEW', 'UAV_VIEW', 'UAV_UPDATE',
        'INVENTORY_VIEW', 'USER_VIEW',
    ]),
};

const missionsMock = {
    dispatchResources: vi.fn(),
    timeline: vi.fn(),
    media: vi.fn(),
    requestMediaUpload: vi.fn(),
    uploadFile: vi.fn(),
    confirmMedia: vi.fn(),
    attachMedia: vi.fn(),
    autoAssign: vi.fn(),
    upsertPermit: vi.fn(),
    verifyPermit: vi.fn(),
    confirm: vi.fn(),
    start: vi.fn(),
    complete: vi.fn(),
    cancel: vi.fn(),
    fail: vi.fn(),
};

const sourcesMock = {
    listStations: vi.fn(),
    listUavs: vi.fn(),
    listEquipment: vi.fn(),
    listOperators: vi.fn(),
    mediaDownloadUrl: vi.fn(),
};

const rehearseMutate = vi.fn();

vi.mock('next/navigation', () => ({
    useParams: () => ({id: 'mission-42'}),
    useRouter: () => ({push, replace}),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        isAuthenticated: authState.isAuthenticated,
        isLoading: authState.isLoading,
        permissionsReady: authState.permissionsReady,
        can: (c: string) => authState.perms.has(c),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
        formatDate: (d: string) => d,
    }),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastSuccess(...a),
        error: (...a: unknown[]) => toastError(...a),
    },
}));

vi.mock('@/hooks/useMissionWorkflow', () => ({
    useMissionWorkflow: () => missionsMock,
    useMissionDispatchSources: () => sourcesMock,
}));

vi.mock('@/hooks/useOperationsMissions', () => ({
    useInvalidateOperationsMissionQueries: () => invalidateQueries,
    useOperationsMissionReview: () => ({data: {id: 1, rating: 5}}),
}));

vi.mock('@/hooks/useSimulation', () => ({
    useSimulationMutations: () => ({rehearseMission: {mutate: rehearseMutate, isPending: false}}),
}));

vi.mock('@/hooks/useWeather', () => ({
    useMissionWeather: () => ({data: null, isPending: false, isError: false}),
}));

vi.mock('@/components/layout/OperationsPage', () => ({
    OperationsPage: ({children}: {children: React.ReactNode}) => <div>{children}</div>,
}));

vi.mock('@/components/weather/PreflightWeatherCard', () => ({
    PreflightWeatherCard: () => <div data-testid="weather-slot" />,
}));

vi.mock('@/components/mission/customer/MissionHandoverReviewCard', () => ({
    MissionHandoverReviewCard: () => <div data-testid="handover-review" />,
}));

vi.mock('@/components/mission/operations/OperationsMissionConfirmSection', () => ({
    OperationsMissionConfirmSection: ({onCancel, onAction}: {
        onCancel: () => void;
        onAction: (run: () => Promise<Mission>) => Promise<void>;
    }) => (
        <div data-testid="confirm-slot">
            <button type="button" onClick={onCancel}>confirm-cancel</button>
            <button type="button" onClick={() => void onAction(() => missionsMock.complete(42))}>confirm-run</button>
        </div>
    ),
}));

vi.mock('@/components/mission/operations/OperationsMissionOverviewSection', () => ({
    OperationsMissionOverviewSection: (props: {
        backHref: string;
        errorText: string;
        stale: boolean;
        weatherSlot: React.ReactNode;
        confirmSlot: React.ReactNode;
        onAction: (run: () => Promise<Mission>) => Promise<void>;
        onOpenConfirmation: (v: 'complete' | 'cancel') => void;
        onRehearse: () => void;
        onReloadStale: () => void;
        onRetrySections: () => void;
    }) => (
        <div data-testid="overview-section" data-back={props.backHref} data-stale={String(props.stale)}>
            <span data-testid="error-text">{props.errorText}</span>
            {props.weatherSlot}
            {props.confirmSlot}
            <button type="button" onClick={() => props.onOpenConfirmation('complete')}>open-confirm</button>
            <button type="button" onClick={props.onRehearse}>run-rehearse</button>
            <button type="button" onClick={props.onReloadStale}>reload-stale</button>
            <button type="button" onClick={props.onRetrySections}>retry-sections</button>
            <button type="button" onClick={() => void props.onAction(() => missionsMock.start(42))}>run-start</button>
        </div>
    ),
}));

vi.mock('@/components/mission/operations/SmartDispatchCard', () => ({
    SmartDispatchCard: ({onAutoAssign}: {onAutoAssign: () => Promise<void>}) => (
        <button type="button" onClick={() => void onAutoAssign()}>auto-assign</button>
    ),
}));

vi.mock('@/components/mission/operations/MissionPreflightCard', () => ({
    MissionPreflightCard: ({onSigned}: {onSigned: () => void}) => (
        <button type="button" onClick={onSigned}>preflight-signed</button>
    ),
}));

vi.mock('@/components/mission/MissionInspectionReportCard', () => ({
    MissionInspectionReportCard: ({onDownloadMedia}: {onDownloadMedia: (id: number) => void}) => (
        <button type="button" onClick={() => onDownloadMedia(77)}>download-inspection</button>
    ),
}));

vi.mock('@/components/mission/operations/OperationsMissionDispatchSection', () => ({
    OperationsMissionDispatchSection: ({onOpenRedispatch}: {onOpenRedispatch: () => void}) => (
        <button type="button" onClick={onOpenRedispatch}>open-redispatch</button>
    ),
}));

vi.mock('@/components/mission/MissionPermitCard', () => ({
    MissionPermitCard: (props: {
        onUpsertPermit: (p: unknown) => Promise<void>;
        onVerifyPermit: (p: unknown) => Promise<void>;
        onUploadScan: (f: File) => Promise<unknown>;
        onDownloadMedia: (id: number) => void;
    }) => (
        <div>
            <button type="button" onClick={() => void props.onUpsertPermit({permitNumber: 'P-1'})}>upsert-permit</button>
            <button type="button" onClick={() => void props.onVerifyPermit({verified: true})}>verify-permit</button>
            <button type="button" onClick={() => void props.onUploadScan(new File(['x'], 'scan.pdf'))}>upload-scan</button>
            <button type="button" onClick={() => props.onDownloadMedia(88)}>download-permit</button>
        </div>
    ),
}));

vi.mock('@/components/mission/operations/OperationsMissionHandoverSection', () => ({
    OperationsMissionHandoverSection: ({mediaSlot}: {mediaSlot: React.ReactNode}) => <div>{mediaSlot}</div>,
}));

vi.mock('@/components/mission/operations/OperationsMissionMediaSection', () => ({
    OperationsMissionMediaSection: ({onUploadMedia, onDownloadMedia}: {
        onUploadMedia: (f: File, role: 'DELIVERABLE') => void;
        onDownloadMedia: (id: number) => void;
    }) => (
        <div>
            <button type="button" onClick={() => onUploadMedia(new File(['m'], 'photo.jpg'), 'DELIVERABLE')}>upload-media</button>
            <button type="button" onClick={() => onDownloadMedia(99)}>download-media</button>
        </div>
    ),
}));

import MissionDetailPage from '@/components/mission/operations/OperationsMissionDetail';

const baseMission: Mission = {
    id: 42,
    code: 'MS-042',
    title: 'Mission 42',
    missionType: 'AREA_INSPECTION',
    status: 'IN_PROGRESS',
    operatorId: 1,
    latitude: 16.05,
    longitude: 108.2,
    locationName: 'Đà Nẵng',
} as Mission;

function renderPage() {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    return render(
        <QueryClientProvider client={qc}>
            <MissionDetailPage />
        </QueryClientProvider>,
    );
}

describe('OperationsMissionDetail branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authState.isAuthenticated = true;
        authState.isLoading = false;
        authState.permissionsReady = true;
        authState.user = {id: 1, fullName: 'Pilot One'};
        authState.perms = new Set([
            'MISSION_VIEW', 'MISSION_VIEW_ALL', 'MISSION_CONFIRM', 'MISSION_COMPLETE', 'MISSION_START', 'MISSION_STATUS_UPDATE',
            'MISSION_ASSIGN_STATION', 'MISSION_ASSIGN_UAV', 'MISSION_ASSIGN_OPERATOR',
            'MISSION_RESERVE_EQUIPMENT', 'MISSION_TIMELINE_VIEW', 'MISSION_MEDIA_VIEW',
            'MISSION_MEDIA_UPLOAD', 'MEDIA_VIEW', 'STATION_VIEW', 'UAV_VIEW', 'UAV_UPDATE',
            'INVENTORY_VIEW', 'USER_VIEW',
        ]);
        missionsMock.dispatchResources.mockResolvedValue({mission: baseMission});
        missionsMock.timeline.mockResolvedValue([]);
        missionsMock.media.mockResolvedValue([]);
        missionsMock.requestMediaUpload.mockResolvedValue({url: 'https://r2/put', mediaId: 501});
        missionsMock.uploadFile.mockResolvedValue(undefined);
        missionsMock.confirmMedia.mockResolvedValue(undefined);
        missionsMock.attachMedia.mockResolvedValue({id: 501});
        missionsMock.autoAssign.mockResolvedValue(baseMission);
        missionsMock.upsertPermit.mockResolvedValue(baseMission);
        missionsMock.verifyPermit.mockResolvedValue(baseMission);
        missionsMock.start.mockResolvedValue(baseMission);
        missionsMock.complete.mockResolvedValue({...baseMission, status: 'COMPLETED'});
        sourcesMock.listStations.mockResolvedValue({content: [], totalPages: 1});
        sourcesMock.listUavs.mockResolvedValue({content: [], totalPages: 1});
        sourcesMock.listEquipment.mockResolvedValue({content: [], totalPages: 1});
        sourcesMock.listOperators.mockResolvedValue({content: [], totalPages: 1});
        sourcesMock.mediaDownloadUrl.mockResolvedValue({url: 'https://r2/get'});
        vi.spyOn(window, 'open').mockImplementation(() => null);
    });

    afterEach(() => cleanup());

    it('covers uploadMedia success & error, download success & error, permit actions, confirm open/cancel, rehearse callbacks, stale reload, and retry sections', async () => {
        renderPage();
        await waitFor(() => expect(screen.getByTestId('overview-section')).toBeTruthy());

        // Open confirmation, then cancel via confirmSlot, then switch to Step 2 for redispatch & preflight
        fireEvent.click(screen.getByText('open-confirm'));
        expect(screen.getByTestId('confirm-slot')).toBeTruthy();
        fireEvent.click(screen.getByText('confirm-cancel'));
        expect(screen.queryByTestId('confirm-slot')).toBeNull();
        fireEvent.click(screen.getByRole('button', {name: /opsMissions\.detail\.steps\.dispatch/}));
        fireEvent.click(screen.getByText('open-confirm'));
        fireEvent.click(screen.getByText('open-redispatch'));
        expect(screen.queryByTestId('confirm-slot')).toBeNull();

        // Preflight signed updates timeline (Step 2)
        fireEvent.click(screen.getByText('preflight-signed'));
        await waitFor(() => expect(missionsMock.timeline).toHaveBeenCalled());
        missionsMock.timeline.mockRejectedValueOnce(new Error('tl err'));
        fireEvent.click(screen.getByText('preflight-signed'));

        // Switch to Step 3 (Execution & Handover) for uploadMedia & download-inspection/media
        fireEvent.click(screen.getByRole('button', {name: /opsMissions\.detail\.steps\.execution/}));

        // uploadMedia success (wait for post-upload load to complete so actionLock is released)
        const callsBeforeUpload = missionsMock.dispatchResources.mock.calls.length;
        fireEvent.click(screen.getByText('upload-media'));
        await waitFor(() => expect(missionsMock.dispatchResources.mock.calls.length).toBeGreaterThan(callsBeforeUpload));
        await waitFor(() => expect(missionsMock.attachMedia).toHaveBeenCalledWith(42, 501, 'DELIVERABLE'));
        await new Promise(r => setTimeout(r, 20));

        // uploadMedia failure + reload failure setting stale
        missionsMock.requestMediaUpload.mockRejectedValueOnce(new Error('Upload fail'));
        missionsMock.dispatchResources.mockRejectedValueOnce(new Error('Stale reload fail'));
        fireEvent.click(screen.getByText('upload-media'));
        await waitFor(() => expect(screen.getByTestId('overview-section').getAttribute('data-stale')).toBe('true'));

        // Reload stale failure then success
        missionsMock.dispatchResources.mockRejectedValueOnce(new Error('Still down'));
        fireEvent.click(screen.getByText('reload-stale'));
        await waitFor(() => expect(screen.getByTestId('error-text').textContent).toBe('opsMissions.detail.errors.reloadFailed'));

        missionsMock.dispatchResources.mockResolvedValue({mission: baseMission});
        fireEvent.click(screen.getByText('reload-stale'));
        await waitFor(() => expect(screen.getByTestId('overview-section').getAttribute('data-stale')).toBe('false'));

        // Download success & failure across inspection and media slots (Step 3)
        fireEvent.click(screen.getByText('download-inspection'));
        await waitFor(() => expect(window.open).toHaveBeenCalledWith('https://r2/get', '_blank', 'noopener,noreferrer'));

        fireEvent.click(screen.getByText('download-media'));
        await waitFor(() => expect(sourcesMock.mediaDownloadUrl).toHaveBeenCalledWith(99));

        // Switch to Step 1 (Overview & Permit) for permit actions & download-permit error
        fireEvent.click(screen.getByRole('button', {name: /opsMissions\.detail\.steps\.overview/}));
        sourcesMock.mediaDownloadUrl.mockRejectedValueOnce(new Error('Download fail'));
        fireEvent.click(screen.getByText('download-permit'));
        await waitFor(() => expect(screen.getByTestId('error-text').textContent).toBe('opsMissions.detail.errors.downloadFailed'));

        // Permit upsert, verify, uploadScan (with reload failure swallowed into stale)
        fireEvent.click(screen.getByText('upsert-permit'));
        await waitFor(() => expect(missionsMock.upsertPermit).toHaveBeenCalled());
        fireEvent.click(screen.getByText('verify-permit'));
        await waitFor(() => expect(missionsMock.verifyPermit).toHaveBeenCalled());
        missionsMock.dispatchResources.mockRejectedValueOnce(new Error('reload err'));
        fireEvent.click(screen.getByText('upload-scan'));
        await waitFor(() => expect(missionsMock.attachMedia).toHaveBeenCalledWith(42, 501, 'DOCUMENT'));

        // Clear stale back to false
        missionsMock.dispatchResources.mockResolvedValue({mission: baseMission});
        fireEvent.click(screen.getByText('reload-stale'));
        await waitFor(() => expect(screen.getByTestId('overview-section').getAttribute('data-stale')).toBe('false'));

        // Rehearse onSuccess (with & without missionCode) and onError (Error with message & non-Error)
        fireEvent.click(screen.getByText('run-rehearse'));
        const [, opts] = rehearseMutate.mock.calls[0];
        opts.onSuccess({uavId: 9, missionCode: 'SIM-9'});
        expect(toastSuccess).toHaveBeenCalledWith('simulation.rehearseStarted:{"code":"SIM-9"}');
        expect(push).toHaveBeenCalledWith('/operations/simulation?missionId=42&uavId=9');
        opts.onSuccess({uavId: 9});
        expect(toastSuccess).toHaveBeenCalledWith('simulation.rehearseStarted:{"code":"MS-042"}');
        opts.onError(new Error('Sim failed msg'));
        expect(toastError).toHaveBeenCalledWith('Sim failed msg');
        opts.onError('non-error');
        expect(toastError).toHaveBeenCalledWith('simulation.failed');

        // Retry sections error
        missionsMock.dispatchResources.mockRejectedValueOnce(new Error('retry fail'));
        fireEvent.click(screen.getByText('retry-sections'));
        await waitFor(() => expect(screen.getByTestId('error-text').textContent).toBe('opsMissions.detail.errors.reloadMissionFailed'));

        // Action where post-action reload fails -> reloadStale
        missionsMock.dispatchResources.mockRejectedValueOnce(new Error('post-action reload fail'));
        fireEvent.click(screen.getByText('run-start'));
        await waitFor(() => expect(screen.getByTestId('error-text').textContent).toBe('opsMissions.detail.errors.reloadStale'));
    });

    it('renders COMPLETED mission with MissionHandoverReviewCard, restricted permissions (assigned-missions backHref), and skips optional sections', async () => {
        authState.perms = new Set(['MISSION_VIEW', 'MISSION_STATUS_UPDATE']);
        missionsMock.dispatchResources.mockResolvedValue({mission: {...baseMission, status: 'COMPLETED'}});
        renderPage();
        await waitFor(() => expect(screen.getByTestId('handover-review')).toBeTruthy());
        expect(screen.getByTestId('overview-section').getAttribute('data-back')).toBe('/operations/assigned-missions');
        expect(screen.queryByTestId('weather-slot')).toBeNull();
        // Switch to Step 2 and click preflight-signed when readTimeline is false -> does not call timeline
        fireEvent.click(screen.getByRole('button', {name: /opsMissions\.detail\.steps\.dispatch/}));
        fireEvent.click(screen.getByText('preflight-signed'));
        expect(missionsMock.timeline).not.toHaveBeenCalled();
    });
});
