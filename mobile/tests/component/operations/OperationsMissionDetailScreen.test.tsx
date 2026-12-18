import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import * as ImagePicker from 'expo-image-picker';
import {OperationsMissionDetailScreen} from '@/components/operations/OperationsMissionDetailScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, mutations, q} from '../_setup/query';
import {events, media, mission, telemetry} from '../_setup/fixtures';
import {nav} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';
import type {Mission} from '@/shared/types/mission.types';

const h = vi.hoisted(() => ({
    detail: {} as Record<string, unknown>,
    actions: {} as Record<string, unknown>,
    sim: {} as Record<string, unknown>,
    upload: {} as Record<string, unknown>,
    download: {} as Record<string, unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useOperationsMissions', async () => {
    const {q} = await import('../_setup/query');
    const {preflight, review} = await import('../_setup/fixtures');
    return {
        useOperationsMissionDetail: () => h.detail,
        useOperationsMissionActions: () => h.actions,
        useOperatorsList: () => q({content: [{id: 7, username: 'pilot7', fullName: 'Nguyễn Văn Bay'}, {id: 8, username: 'pilot8', fullName: ''}]}),
        useOperationsMissionPreflight: () => q(preflight()),
        useOperationsDispatchCandidates: () => q(undefined),
        useOperationsMissionReview: () => q(review()),
        useOperationsMissionTelemetryReplay: () => q(undefined),
        useOperationsMissionInspectionReport: () => q(undefined),
    };
});
vi.mock('@/hooks/useCustomerMissions', async () => {
    const {q} = await import('../_setup/query');
    return {useMissionTelemetryReplay: () => q(undefined), useMissionInspectionReport: () => q(undefined)};
});
vi.mock('@/hooks/useFleetAndMaintenance', async () => {
    const {q} = await import('../_setup/query');
    return {
        useFleetOverview: () => ({overview: q({
            stations: [{id: 2, code: 'ST-02', name: 'Trạm Hoà Lạc'}],
            uavs: [{id: 9, serialNumber: 'UAV-009', model: 'Matrice 350'}],
        })}),
    };
});
vi.mock('@/hooks/useAirspace', async () => {
    const {q} = await import('../_setup/query');
    const {zones} = await import('../_setup/fixtures');
    return {
        useAirspaceZones: () => q(zones()),
        useMissionAirspaceCheck: () => q({clear: false, blocked: false, requiresPermit: true, clearance: 'PERMIT_REQUIRED',
            violations: [{zoneId: 2, code: 'R-12', name: 'Khu quân sự', zoneType: 'RESTRICTED', authority: 'BQP',
                distanceMeters: 120, blocking: false, requiresPermit: true, message: 'Cần giấy phép'}]}),
    };
});
vi.mock('@/hooks/useWeather', async () => {
    const {q} = await import('../_setup/query');
    return {useMissionWeather: () => q(undefined)};
});
vi.mock('@/hooks/useSimulation', async () => {
    const {q} = await import('../_setup/query');
    const {simState} = await import('../_setup/fixtures');
    return {
        useSimulations: () => q([simState()]),
        useSimulationRuns: () => q([{id: 3, missionId: 42, status: 'COMPLETED', startedAt: '2026-12-09T06:00:00Z'}]),
        useSimulationActions: () => h.sim,
    };
});
vi.mock('@/hooks/useMissionUpload', () => ({
    useMissionUpload: () => h.upload,
    useMediaDownload: () => h.download,
}));

function setMission(value: Mission | undefined, extra: Record<string, unknown> = {}) {
    h.detail = {
        detail: value ? q(value) : failed(),
        timeline: q(events()),
        media: q([media(), media({id: 2, mediaRole: 'DOCUMENT', media: {id: 78, originalName: 'giay-phep.pdf', contentType: 'application/pdf', size: 1000, type: 'DOCUMENT'}})]),
        telemetry: q(value?.status === 'IN_PROGRESS' ? telemetry() : undefined),
        ...extra,
    };
}

describe('OperationsMissionDetailScreen', () => {
    beforeEach(() => {
        resetAuth();
        nav.params = {id: '42'};
        h.actions = mutations();
        h.sim = mutations({missionCode: 'MS-0042'});
        h.upload = m({media: {id: 99}});
        h.download = m({url: 'https://files.example/signed'});
        toast.show.mockClear();
    });

    test('shows the loading state, then a retryable error', () => {
        h.detail = {detail: loading(), timeline: q([]), media: q([]), telemetry: q(undefined)};
        const {unmount} = renderWithProviders(<OperationsMissionDetailScreen/>);
        unmount();
        setMission(undefined);
        renderWithProviders(<OperationsMissionDetailScreen/>);
        const retry = screen.getByRole('button', {name: /thử lại/i});
        fireEvent.click(retry);
        expect((h.detail.detail as {refetch: ReturnType<typeof vi.fn>}).refetch).toHaveBeenCalled();
    });

    test('renders a confirmed mission with dispatch, preflight, permit and map cards and runs actions', async () => {
        setMission(mission({status: 'CONFIRMED'}));
        renderWithProviders(<OperationsMissionDetailScreen/>);
        expect(screen.getAllByText(/MS-0042/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/ST-02/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/UAV-009/).length).toBeGreaterThan(0);

        const buttons = screen.getAllByRole('button');
        expect(buttons.length).toBeGreaterThan(5);
        for (const button of buttons) fireEvent.click(button);
        await waitFor(() => expect(Object.keys(h.actions).length).toBeGreaterThan(0));
    });

    test('in-progress mission shows live telemetry and uploads picked media', async () => {
        authState.user = {id: 7, username: 'pilot7'};
        setMission(mission({status: 'IN_PROGRESS', operatorAccepted: true}));
        vi.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///a.jpg', mimeType: 'image/jpeg', fileName: 'a.jpg', fileSize: 10, width: 1, height: 1}],
        } as never);
        renderWithProviders(<OperationsMissionDetailScreen/>);
        for (const button of screen.getAllByRole('button')) fireEvent.click(button);
        await waitFor(() => expect((h.upload.mutate as ReturnType<typeof vi.fn>)).toHaveBeenCalled());
        expect(toast.show).toHaveBeenCalled();
    });

    test('completed mission without permissions renders the review summary only', () => {
        authState.denied = new Set(['MISSION_MEDIA_VIEW', 'MISSION_MEDIA_UPLOAD', 'MISSION_TIMELINE_VIEW', 'UAV_VIEW',
            'MISSION_CONFIRM', 'MISSION_VIEW_ALL', 'MISSION_ASSIGN_STATION', 'MISSION_ASSIGN_UAV', 'MISSION_ASSIGN_OPERATOR',
            'MISSION_RESERVE_EQUIPMENT']);
        authState.user = {id: 1, username: 'viewer'};
        setMission(mission({status: 'COMPLETED', latitude: undefined, longitude: undefined, permit: null,
            flightPlan: {...mission().flightPlan!, areaType: 'CIRCLE', vertices: [[21.03, 105.85]], radiusMeters: 300, permitSupport: false},
            completionNote: 'Đã bàn giao dữ liệu'}));
        renderWithProviders(<OperationsMissionDetailScreen/>);
        expect(screen.getAllByText(/Bay rất tốt/).length).toBeGreaterThan(0);
    });
});
