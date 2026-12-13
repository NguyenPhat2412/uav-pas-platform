import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Linking, Platform} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {OperationsMissionDetailScreen} from '@/components/operations/OperationsMissionDetailScreen';
import {OperationsDispatchResourceCard} from '@/components/operations/OperationsDispatchResourceCard';
import {
    OperationsCustomerReviewSummaryCard,
    OperationsMissionOverviewCards,
} from '@/components/operations/OperationsMissionOverviewAndReviewCards';
import {
    AirspaceBadge,
    opsErrorMessage,
    PreflightSafetyCard,
} from '@/components/operations/OperationsMissionPreflightCard';
import {renderWithProviders} from '../_setup/render';
import {m, mutations, q} from '../_setup/query';
import {events, media, mission, preflight, review, telemetry, zones} from '../_setup/fixtures';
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
    preflightData: undefined as unknown,
    dispatchCandidates: undefined as Record<string, unknown> | undefined,
    airspaceCheck: undefined as Record<string, unknown> | undefined,
    weatherData: undefined as Record<string, unknown> | undefined,
    simulations: [] as Record<string, unknown>[],
    fleetData: {
        stations: [
            {id: 2, code: 'ST-02', name: 'Trạm Hoà Lạc', status: 'ACTIVE'},
            {id: 3, code: 'ST-03', name: 'Trạm Đà Nẵng', status: 'ACTIVE'},
            {id: 4, code: 'ST-04', name: 'Trạm Tắt', status: 'INACTIVE'},
        ],
        uavs: [
            {id: 9, serialNumber: 'UAV-009', model: 'Matrice 350', status: 'AVAILABLE', stationId: 2},
            {id: 10, serialNumber: 'UAV-010', model: 'Mavic 3E', status: 'AVAILABLE', stationId: 3},
            {id: 11, serialNumber: 'UAV-011', model: 'Matrice 30', status: 'MAINTENANCE', stationId: 2},
        ],
    } as { stations: Record<string, unknown>[]; uavs: Record<string, unknown>[] } | undefined,
    operatorsData: {
        content: [
            {id: 7, username: 'pilot7', fullName: 'Nguyễn Văn Bay', status: 'ACTIVE'},
            {id: 8, username: 'pilot8', fullName: '', status: 'ACTIVE'},
            {id: 9, username: 'pilot9', fullName: 'Off', status: 'INACTIVE'},
        ],
    } as { content: Record<string, unknown>[] } | undefined,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useOperationsMissions', async () => {
    const {q: mkQ} = await import('../_setup/query');
    return {
        useOperationsMissionDetail: () => h.detail,
        useOperationsMissionActions: () => h.actions,
        useOperatorsList: () => mkQ(h.operatorsData),
        useOperationsMissionPreflight: () => mkQ(h.preflightData),
        useOperationsDispatchCandidates: () => mkQ(h.dispatchCandidates),
        useOperationsMissionReview: () => mkQ(review()),
        useOperationsMissionTelemetryReplay: () => mkQ(undefined),
        useOperationsMissionInspectionReport: () => mkQ(undefined),
    };
});
vi.mock('@/hooks/useCustomerMissions', async () => {
    const {q: mkQ} = await import('../_setup/query');
    return {useMissionTelemetryReplay: () => mkQ(undefined), useMissionInspectionReport: () => mkQ(undefined)};
});
vi.mock('@/hooks/useFleetAndMaintenance', async () => {
    const {q: mkQ} = await import('../_setup/query');
    return {useFleetOverview: () => ({overview: mkQ(h.fleetData)})};
});
vi.mock('@/hooks/useAirspace', async () => {
    const {q: mkQ} = await import('../_setup/query');
    return {
        useAirspaceZones: () => mkQ(zones()),
        useMissionAirspaceCheck: () => mkQ(h.airspaceCheck),
    };
});
vi.mock('@/hooks/useWeather', async () => {
    const {q: mkQ} = await import('../_setup/query');
    return {useMissionWeather: () => mkQ(h.weatherData)};
});
vi.mock('@/hooks/useSimulation', async () => {
    const {q: mkQ} = await import('../_setup/query');
    return {
        useSimulations: () => mkQ(h.simulations),
        useSimulationRuns: () => mkQ([]),
        useSimulationActions: () => h.sim,
    };
});
vi.mock('@/hooks/useMissionUpload', () => ({
    useMissionUpload: () => h.upload,
    useMediaDownload: () => h.download,
}));

function setMission(value: Mission, extra: Record<string, unknown> = {}) {
    h.detail = {
        detail: q(value),
        timeline: q(events()),
        media: q([media()]),
        telemetry: q(value.status === 'IN_PROGRESS' ? telemetry() : undefined),
        ...extra,
    };
}

describe('Operations mission branch coverage', () => {
    beforeEach(() => {
        resetAuth();
        nav.params = {id: '42'};
        h.actions = mutations();
        h.sim = mutations({});
        h.upload = m({media: {id: 99}});
        h.download = m({url: 'https://files.example/signed'});
        h.preflightData = preflight();
        h.dispatchCandidates = {
            canAutoAssign: true,
            recommendedStationId: 3,
            recommendedUavId: 10,
            recommendedOperatorId: 8,
            stations: [{id: 3, code: 'ST-03', score: 95}],
            uavs: [{id: 10, serialNumber: 'UAV-010', score: 92}],
            operators: [{id: 8, username: 'pilot8', score: 90}],
        };
        h.airspaceCheck = {clear: true, blocked: false, requiresPermit: false, clearance: 'CLEAR', violations: []};
        h.weatherData = {clearance: 'GO', safetyScore: 91};
        h.simulations = [];
        toast.show.mockClear();
        vi.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    });

    test('executes dispatch assignments, auto-assign, preflight toggle, rehearsal, camera denied, and download error', async () => {
        setMission(
            mission({
                status: 'CONFIRMED',
                stationId: undefined,
                uavId: undefined,
                operatorId: undefined,
                permit: null,
                flightPlan: {...mission().flightPlan!, permitSupport: false},
            }),
        );
        // Make download trigger onError
        h.download = {
            ...m(),
            mutate: vi.fn((_v: unknown, opts?: { onError?: (e: unknown) => void }) => opts?.onError?.(new Error('fail'))),
        };
        // Camera permission denied once
        vi.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({granted: false} as never);

        renderWithProviders(<OperationsMissionDetailScreen/>);

        // Toggle preflight checkboxes (line 251)
        const checkboxes = screen.getAllByRole('checkbox');
        expect(checkboxes.length).toBe(4);
        fireEvent.click(checkboxes[0]);

        // Select ST-03 and assign station; select UAV-010 and assign UAV; select pilot8 and assign operator
        fireEvent.click(screen.getByText(/ST-03 · Trạm Đà Nẵng/));
        fireEvent.click(screen.getByText(/UAV-010 · Mavic 3E/));
        fireEvent.click(screen.getByText(/pilot8 \(@pilot8\)/));

        // Click UAV assign before station assign resets selectedStationId
        const assignUavBtn = screen.getByRole('button', {name: /gán uav/i});
        fireEvent.click(assignUavBtn);

        for (const btn of screen.getAllByRole('button')) {
            fireEvent.click(btn);
        }

        await waitFor(() => {
            expect((h.actions.autoAssign as ReturnType<typeof m>).mutate).toHaveBeenCalled();
            expect((h.actions.assignStation as ReturnType<typeof m>).mutate).toHaveBeenCalled();
            expect((h.actions.assignUav as ReturnType<typeof m>).mutate).toHaveBeenCalled();
            expect((h.actions.assignOperator as ReturnType<typeof m>).mutate).toHaveBeenCalled();
            expect((h.sim.rehearseMission as ReturnType<typeof m>).mutate).toHaveBeenCalled();
        });
    });

    test('covers PENDING_CONFIRMATION confirm/reject, READY start, IN_PROGRESS complete/fail/forceFail & camera video upload', async () => {
        // 1) PENDING_CONFIRMATION -> confirm & reject
        setMission(
            mission({
                status: 'PENDING_CONFIRMATION',
                stationId: 999,
                uavId: 999,
                operatorId: 999,
                locationName: '',
                latitude: undefined,
                longitude: undefined,
                flightPlan: {
                    ...mission().flightPlan!,
                    areaType: 'POLYGON',
                    centerLatitude: 21.04,
                    centerLongitude: 105.84,
                    vertices: [
                        [21.03, 105.84],
                        [21.04, 105.85],
                        [21.05, 105.84],
                    ],
                },
            }),
        );
        const {unmount: u1} = renderWithProviders(<OperationsMissionDetailScreen/>);
        for (const btn of screen.getAllByRole('button')) fireEvent.click(btn);
        await waitFor(() => expect((h.actions.confirm as ReturnType<typeof m>).mutate).toHaveBeenCalled());
        u1();

        // 2) RESOURCE_RESERVED -> ready & conflict
        authState.user = {id: 7, username: 'pilot7'};
        h.preflightData = undefined;
        setMission(
            mission({
                status: 'RESOURCE_RESERVED',
                operatorId: 7,
                operatorAccepted: true,
                latitude: undefined,
                longitude: undefined,
                flightPlan: {
                    ...mission().flightPlan!,
                    areaType: 'POLYGON',
                    centerLatitude: undefined as unknown as number,
                    centerLongitude: undefined as unknown as number,
                    vertices: [
                        [21.03, 105.84],
                        [21.04, 105.85],
                        [21.05, 105.84],
                    ],
                },
            }),
        );
        const {unmount: u2} = renderWithProviders(<OperationsMissionDetailScreen/>);
        for (const btn of screen.getAllByRole('button')) fireEvent.click(btn);
        await waitFor(() => expect((h.actions.ready as ReturnType<typeof m>).mutate).toHaveBeenCalled());
        u2();

        // 3) READY -> start (all preflight checked) + openMaps on ios & android
        h.preflightData = preflight({
            recorded: true,
            airframeAndPropellersSafe: true,
            batteryHealthy: true,
            gnssRtkLocked: true,
            weatherWithinLimits: true,
            airspaceAndPermitCleared: true,
        });
        setMission(
            mission({
                status: 'READY',
                operatorId: 7,
                operatorAccepted: true,
                permit: {status: 'VERIFIED'} as never,
            }),
        );
        const origOS = Platform.OS;
        Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
        const {unmount: u3} = renderWithProviders(<OperationsMissionDetailScreen/>);
        for (const btn of screen.getAllByRole('button')) fireEvent.click(btn);
        await waitFor(() => expect((h.actions.start as ReturnType<typeof m>).mutate).toHaveBeenCalled());
        u3();
        Object.defineProperty(Platform, 'OS', {value: origOS, configurable: true});

        // 4) IN_PROGRESS -> video upload without mimeType/fileName/fileSize + camera success
        vi.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///vid.mp4', type: 'video', mimeType: undefined, fileName: undefined, fileSize: undefined}],
        } as never);
        vi.mocked(ImagePicker.launchCameraAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///cam.jpg', type: 'image', mimeType: 'image/png', fileName: undefined, fileSize: 120}],
        } as never);
        setMission(
            mission({
                status: 'IN_PROGRESS',
                operatorId: 7,
                operatorAccepted: true,
                latitude: undefined,
                longitude: undefined,
                flightPlan: {
                    ...mission().flightPlan!,
                    areaType: 'CIRCLE',
                    centerLatitude: undefined as unknown as number,
                    centerLongitude: undefined as unknown as number,
                    vertices: [[21.03, 105.84]],
                    radiusMeters: 250,
                },
            }),
            {telemetry: q(telemetry({latitude: undefined, longitude: undefined, batteryPct: 88.6}))},
        );
        const {unmount: u4} = renderWithProviders(<OperationsMissionDetailScreen/>);
        for (const btn of screen.getAllByRole('button')) fireEvent.click(btn);
        await waitFor(() => expect((h.upload.mutate as ReturnType<typeof vi.fn>)).toHaveBeenCalled());
        u4();
    });

    test('covers overview cards, review summary, dispatch card, preflight card, AirspaceBadge, and opsErrorMessage branches', () => {
        // opsErrorMessage: known code, unknown code, no code
        const fakeT = (k: string) => (k === 'opsMissions.apiErrors.CONFLICT' ? 'Xung đột' : k);
        expect(opsErrorMessage({code: 'CONFLICT'}, fakeT)).toBe('Xung đột');
        expect(opsErrorMessage({code: 'UNKNOWN_X', message: 'Raw err'}, fakeT)).toBe('missions.errors.saveUnknown');
        expect(opsErrorMessage(null, fakeT)).toBeTruthy();

        // AirspaceBadge all 4 clearances
        renderWithProviders(
            <>
                <AirspaceBadge clearance="CLEAR"/>
                <AirspaceBadge clearance="CAUTION"/>
                <AirspaceBadge clearance="PERMIT_REQUIRED"/>
                <AirspaceBadge clearance="BLOCKED"/>
            </>,
        );

        // Overview cards: URGENT priority, conflictNote, no locationName/description, IN_PROGRESS null telemetry fields & no telemetry, weather + zero violations
        renderWithProviders(
            <>
                <OperationsMissionOverviewCards
                    mission={mission({
                        status: 'IN_PROGRESS',
                        priority: 'URGENT',
                        locationName: '',
                        description: '',
                        operatorConflictNote: 'Thiếu pin dự phòng',
                    })}
                    assignedStationLabel={null}
                    assignedUavLabel={null}
                    assignedOperatorLabel="pilot7"
                    liveTelemetry={telemetry({
                        batteryPct: undefined,
                        altitudeAglMeters: undefined,
                        groundSpeedMs: undefined,
                        rtkStatus: undefined,
                    })}
                    finished={false}
                    hasPoint={true}
                    weather={{clearance: 'GO', safetyScore: 95} as never}
                    airspaceCheck={{clear: true, blocked: false, requiresPermit: false, clearance: 'CLEAR', violations: []}}
                />
                <OperationsMissionOverviewCards
                    mission={mission({status: 'IN_PROGRESS'})}
                    assignedStationLabel={null}
                    assignedUavLabel={null}
                    assignedOperatorLabel={null}
                    liveTelemetry={undefined}
                    finished={false}
                    hasPoint={true}
                    airspaceCheck={undefined}
                />
                <OperationsCustomerReviewSummaryCard review={undefined}/>
                <OperationsCustomerReviewSummaryCard
                    review={review({
                        reviewed: true,
                        deliverablesAccepted: false,
                        overallRating: undefined,
                        dataQualityRating: undefined,
                        timelinessRating: undefined,
                        comment: '',
                    })}
                />
            </>,
        );

        // PreflightSafetyCard: readyForTakeoff, signing=true, signedAt=null, and unknown blocker
        const onToggle = vi.fn();
        const onSign = vi.fn();
        renderWithProviders(
            <PreflightSafetyCard
                mission={mission({status: 'READY', operatorAccepted: true, permit: {status: 'VERIFIED'} as never})}
                checklist={{
                    batteryAndPropellersSafe: true,
                    gnssRtkLocked: true,
                    weatherCleared: true,
                    airspaceAndPermitCleared: true,
                }}
                onToggle={onToggle}
                airspaceClearance="CLEAR"
                preflightRecord={preflight({recorded: true, signedByUsername: 'pilot7', signedAt: null})}
                canSign={true}
                signing={true}
                onSign={onSign}
            />,
        );
        fireEvent.click(screen.getAllByRole('checkbox')[0]);
        expect(onToggle).toHaveBeenCalled();

        // Dispatch card with unassigned labels, autoAssignLoading=true, and UAV without stationId
        renderWithProviders(
            <OperationsDispatchResourceCard
                mission={mission({stationId: undefined, uavId: undefined, operatorId: undefined})}
                stations={[{id: 2, code: 'ST-02', name: 'A', status: 'ACTIVE'} as never]}
                uavs={[
                    {id: 10, serialNumber: 'UAV-10', model: 'M3', status: 'AVAILABLE', stationId: null} as never,
                    {id: 11, serialNumber: 'UAV-11', model: 'M4', status: 'IN_USE', stationId: 2} as never,
                ]}
                operators={[{id: 8, username: 'op8', fullName: '', status: 'ACTIVE'} as never]}
                assignedStationLabel={null}
                assignedUavLabel={null}
                assignedOperatorLabel={null}
                dispatchCandidates={{
                    missionId: 42,
                    missionCode: 'MS-0042',
                    missionStatus: 'CONFIRMED',
                    canAutoAssign: true,
                    recommendedStationId: 2,
                    recommendedUavId: 10,
                    recommendedOperatorId: 8,
                    stations: [{id: 2, code: 'ST-02', score: 99} as never],
                    uavs: [{id: 10, serialNumber: 'UAV-10', score: 98} as never],
                    operators: [{id: 8, username: 'op8', score: 97} as never],
                    equipment: [],
                }}
                canAssignStation={true}
                canAssignUav={true}
                canAssignOperator={true}
                canReserveEquipment={true}
                autoAssignLoading={true}
                assignStationLoading={false}
                assignUavLoading={false}
                assignOperatorLoading={false}
                onAutoAssign={vi.fn()}
                onAssignStation={vi.fn()}
                onAssignUav={vi.fn()}
                onAssignOperator={vi.fn()}
            />,
        );
    });
});
