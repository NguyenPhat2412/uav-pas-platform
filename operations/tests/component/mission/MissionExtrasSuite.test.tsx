// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {Mission, MissionResourceSnapshot} from '@/types/mission.types';
import type {Equipment, Operator, Station, Uav} from '@/types/resources';

vi.mock('next/link', () => ({
    default: ({
        href,
        children,
        ...rest
    }: {
        href: string;
        children: React.ReactNode;
        scroll?: boolean;
        [key: string]: unknown;
    }) => {
        const safe = {...rest};
        delete safe.scroll;
        return (
            <a href={href} {...safe}>
                {children}
            </a>
        );
    },
}));

let mockLocale: 'vi' | 'en' = 'vi';
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: mockLocale,
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
        formatDate: (d: string) => d,
    }),
}));

vi.mock('@/components/visuals/UavModelViewer', () => ({
    UavModelViewer: ({serial, airframeClass}: {serial?: string; airframeClass?: string}) => (
        <div data-testid="uav-model-viewer-stub">
            {serial}:{airframeClass}
        </div>
    ),
}));

const mockReviewQuery = {data: undefined as unknown, isLoading: false};
const mockUpsertReview = {mutateAsync: vi.fn(), isPending: false};
const mockInspectionReportQuery = {data: undefined as unknown, isLoading: false, isError: false};

vi.mock('@/hooks/useCustomerMissions', () => ({
    useMissionReview: () => mockReviewQuery,
    useMissionActions: () => ({upsertReview: mockUpsertReview}),
    useMissionInspectionReport: () => mockInspectionReportQuery,
}));

const mockReplayQuery = {data: undefined as unknown, isLoading: false, isError: false};
vi.mock('@/hooks/useTelemetry', () => ({
    useMissionTelemetryReplay: () => mockReplayQuery,
}));

const mockPreflightQuery = {
    data: undefined as unknown,
    isLoading: false,
    refetch: vi.fn().mockResolvedValue(undefined),
};
const mockUpsertPreflight = {mutateAsync: vi.fn(), isPending: false};

vi.mock('@/hooks/useOperationsMissions', () => ({
    useMissionPreflight: () => mockPreflightQuery,
    useMissionMutations: () => ({upsertPreflight: mockUpsertPreflight}),
}));

const mockMissionWorkflow = {
    operatorAvailability: vi.fn(),
    redispatchEquipment: vi.fn().mockResolvedValue({}),
    redispatchResource: vi.fn().mockResolvedValue({}),
    reject: vi.fn().mockResolvedValue({}),
    reportConflict: vi.fn().mockResolvedValue({}),
    complete: vi.fn().mockResolvedValue({}),
    cancel: vi.fn().mockResolvedValue({}),
    fail: vi.fn().mockResolvedValue({}),
    forceFail: vi.fn().mockResolvedValue({}),
    replaceUav: vi.fn().mockResolvedValue({}),
    unassignUav: vi.fn().mockResolvedValue({}),
};

vi.mock('@/hooks/useMissionWorkflow', () => ({
    useMissionWorkflow: () => mockMissionWorkflow,
}));

import {MissionHandoverReviewCard} from '@/components/mission/customer/MissionHandoverReviewCard';
import {MissionInspectionReportCard} from '@/components/mission/MissionInspectionReportCard';
import {MissionList} from '@/components/mission/MissionList';
import {ResourceRedispatch} from '@/components/mission/ResourceRedispatch';
import {Mission3DReplayAndTerrainCard} from '@/components/mission/Mission3DReplayAndTerrainCard';
import {OperationsMissionConfirmSection} from '@/components/mission/operations/OperationsMissionConfirmSection';
import {OperationsMissionUavRedispatchSection} from '@/components/mission/operations/OperationsMissionUavRedispatchSection';
import {MissionPreflightCard} from '@/components/mission/operations/MissionPreflightCard';

beforeEach(() => {
    vi.clearAllMocks();
    mockLocale = 'vi';
    mockReviewQuery.data = undefined;
    mockUpsertReview.mutateAsync.mockResolvedValue({});
    mockInspectionReportQuery.data = undefined;
    mockInspectionReportQuery.isLoading = false;
    mockInspectionReportQuery.isError = false;
    mockReplayQuery.data = undefined;
    mockReplayQuery.isLoading = false;
    mockReplayQuery.isError = false;
    mockPreflightQuery.data = undefined;
    mockUpsertPreflight.mutateAsync.mockResolvedValue({});
    mockMissionWorkflow.operatorAvailability.mockResolvedValue({operatorAvailable: true});
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('MissionHandoverReviewCard', () => {
    it('renders readOnly empty & reviewed states, plus editable form submission and error handling', async () => {
        const {rerender} = render(
            <MissionHandoverReviewCard missionId={1} readOnly externalReview={{reviewed: false, deliverablesAccepted: false}}/>,
        );
        expect(screen.getByText('capabilities.review.emptyOps')).toBeTruthy();

        rerender(
            <MissionHandoverReviewCard
                missionId={1}
                readOnly
                externalReview={{
                    reviewed: true,
                    overallRating: 5,
                    dataQualityRating: 4,
                    timelinessRating: 5,
                    deliverablesAccepted: true,
                    comment: 'Rất chuyên nghiệp',
                }}
            />,
        );
        expect(screen.getByText('“Rất chuyên nghiệp”')).toBeTruthy();
        expect(screen.getByText('capabilities.review.acceptedBadge')).toBeTruthy();

        // Editable mode
        mockReviewQuery.data = {reviewed: false, deliverablesAccepted: false};
        rerender(<MissionHandoverReviewCard missionId={2}/>);
        fireEvent.click(screen.getByRole('radio', {name: 'capabilities.review.overallRating: 4/5'}));
        fireEvent.click(screen.getByRole('radio', {name: 'capabilities.review.dataQuality: 3/5'}));
        fireEvent.click(screen.getByRole('radio', {name: 'capabilities.review.timeliness: 5/5'}));
        fireEvent.click(screen.getByRole('switch'));
        fireEvent.change(screen.getByPlaceholderText('capabilities.review.commentPlaceholder'), {
            target: {value: 'Cần thêm ảnh nhiệt'},
        });
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.review.submit'}));
        await waitFor(() => {
            expect(mockUpsertReview.mutateAsync).toHaveBeenCalledWith({
                id: 2,
                payload: expect.objectContaining({
                    overallRating: 4,
                    dataQualityRating: 3,
                    timelinessRating: 5,
                    deliverablesAccepted: false,
                    comment: 'Cần thêm ảnh nhiệt',
                }),
            });
            expect(screen.getByRole('status').textContent).toContain('capabilities.review.savedToast');
        });

        // Error path
        mockUpsertReview.mutateAsync.mockRejectedValueOnce(new Error('Save review error'));
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.review.submit'}));
        await waitFor(() => {
            expect(screen.getByRole('alert').textContent).toContain('Save review error');
        });
    });
});

describe('MissionInspectionReportCard', () => {
    it('renders loading, error/null, populated vi & en reports, slider, pins selection, download, and print', () => {
        const printSpy = vi.spyOn(window, 'print').mockImplementation(() => undefined);
        const onDownload = vi.fn();

        mockInspectionReportQuery.isLoading = true;
        const {rerender} = render(<MissionInspectionReportCard missionId={5} onDownloadMedia={onDownload}/>);
        expect(document.querySelector('.animate-pulse')).toBeTruthy();

        mockInspectionReportQuery.isLoading = false;
        mockInspectionReportQuery.isError = true;
        rerender(<MissionInspectionReportCard missionId={5} onDownloadMedia={onDownload}/>);
        expect(screen.queryByRole('heading')).toBeNull();

        mockInspectionReportQuery.isError = false;
        mockInspectionReportQuery.data = {
            missionId: 5,
            missionCode: 'MSN-005',
            missionType: 'INSPECTION',
            title: 'Khảo sát điện mặt trời',
            locationName: 'Ninh Thuận',
            status: 'COMPLETED',
            preflightPassed: true,
            certificateCode: 'CERT-2026-005',
            uavModel: 'DJI M350 RTK',
            uavSerialNumber: 'SN-350',
            airframeClass: 'QUADCOPTER_RTK',
            permitStatus: 'APPROVED',
            permitReference: 'CAAV-55',
            operatorName: 'Kỹ sư Hùng',
            stationName: 'Trạm Nam Trung Bộ',
            totalDistanceMeters: 3200,
            maxAltitudeMeters: 95,
            waypointCount: 12,
            mediaCount: 2,
            customerRating: 5,
            deliverablePins: [
                {
                    mediaId: 11,
                    fileName: 'ortho-01.tif',
                    latitude: 11.564,
                    longitude: 108.988,
                    altitudeMeters: 90,
                    phaseLabel: 'POST_FLIGHT',
                    waypointIndex: 1,
                    uploadedAt: '2026-05-01T10:00:00Z',
                },
                {
                    mediaId: 12,
                    fileName: 'thermal-02.jpg',
                    latitude: 11.565,
                    longitude: 108.989,
                    altitudeMeters: 85,
                    phaseLabel: 'POST_FLIGHT',
                    waypointIndex: 2,
                    uploadedAt: '2026-05-01T10:05:00Z',
                },
            ],
        };

        rerender(<MissionInspectionReportCard missionId={5} onDownloadMedia={onDownload}/>);
        expect(screen.getByText('CERT-2026-005')).toBeTruthy();

        // Slider interaction
        fireEvent.change(screen.getByRole('slider'), {target: {value: '75'}});
        expect(screen.getByText('75%')).toBeTruthy();

        // Select second pin & download
        fireEvent.click(screen.getByText('thermal-02.jpg'));
        const downloadBtns = screen.getAllByRole('button', {name: 'Tải'});
        fireEvent.click(downloadBtns[1]);
        expect(onDownload).toHaveBeenCalledWith(12);

        // Print button
        fireEvent.click(screen.getByRole('button', {name: /In \/ Xuất PDF/}));
        expect(printSpy).toHaveBeenCalledTimes(1);

        // English locale + partial/pending status & empty pins
        mockLocale = 'en';
        mockInspectionReportQuery.data = {
            ...(mockInspectionReportQuery.data as Record<string, unknown>),
            status: 'IN_PROGRESS',
            preflightPassed: false,
            deliverablePins: [],
        };
        rerender(<MissionInspectionReportCard missionId={5}/>);
        expect(screen.getByText('IN FLIGHT / PARTIAL')).toBeTruthy();
        expect(screen.getByText(/No geotagged media deliverables/)).toBeTruthy();
    });
});

describe('MissionList', () => {
    it('renders loading, error with retry, and populated table with all source badges & customer column', () => {
        const onRefresh = vi.fn();
        const {rerender} = render(
            <MissionList missions={[]} loading error={null} onRefresh={onRefresh} label="Missions"/>,
        );
        expect(screen.getByRole('status')).toBeTruthy();

        rerender(<MissionList missions={[]} loading={false} error="Load failed" onRefresh={onRefresh} label="Missions"/>);
        expect(screen.getByRole('alert').textContent).toContain('Load failed');
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.list.refresh'}));
        expect(onRefresh).toHaveBeenCalledTimes(1);

        const missions: Mission[] = [
            {
                id: 1,
                code: 'MSN-101',
                title: 'Bay khảo sát nội bộ',
                customerName: 'Công ty A',
                startTime: '2026-05-01T08:00:00Z',
                locationName: 'Hà Nội',
                missionType: 'SURVEY',
                status: 'READY',
            },
            {
                id: 2,
                code: 'MSN-102',
                title: 'Bay đối tác đã duyệt',
                customerName: null,
                startTime: '2026-05-02T09:00:00Z',
                locationName: 'Đà Nẵng',
                missionType: 'MAPPING',
                status: 'IN_PROGRESS',
                providerDisplayName: 'Đội bay Miền Trung',
            },
            {
                id: 3,
                code: 'MSN-103',
                title: 'Bay chờ đối tác',
                startTime: '2026-05-03T10:00:00Z',
                locationName: 'TP.HCM',
                missionType: 'DELIVERY',
                status: 'CONFIRMED',
                providerResponseStatus: 'PENDING',
            },
        ] as unknown as Mission[];

        rerender(
            <MissionList missions={missions} loading={false} error={null} onRefresh={onRefresh} label="Missions" showCustomer/>,
        );
        expect(screen.getByText('MSN-101')).toBeTruthy();
        expect(screen.getByText('MSN-102')).toBeTruthy();
        expect(screen.getByText('MSN-103')).toBeTruthy();
        expect(screen.getByText('Công ty A')).toBeTruthy();
    });
});

describe('ResourceRedispatch', () => {
    it('opens operator, station, and equipment redispatch forms, checks availability (available/conflict/error/retry), and submits', async () => {
        const action = vi.fn(async (run: () => Promise<unknown>) => {
            await run();
        });
        const snapshot: MissionResourceSnapshot = {
            version: 3,
            stationId: 1,
            operatorId: 10,
            mission: {
                id: 42,
                stationId: 1,
                startTime: '2026-05-01T08:00:00Z',
                expectedEndTime: '2026-05-01T10:00:00Z',
            } as Mission,
            reservations: [
                {id: 101, equipmentId: 201, equipmentName: 'Pin TB65', quantity: 2, released: false},
                {id: 102, equipmentId: 202, equipmentName: 'Cảm biến LiDAR', quantity: 1, released: true},
            ],
        } as unknown as MissionResourceSnapshot;

        const stations: Station[] = [
            {id: 1, code: 'ST-HN', name: 'Trạm Hà Nội', status: 'ACTIVE'},
            {id: 2, code: 'ST-HP', name: 'Trạm Hải Phòng', status: 'ACTIVE'},
        ] as Station[];
        const operators: Operator[] = [
            {id: 10, username: 'op1', fullName: 'Kỹ sư A', status: 'ACTIVE'},
            {id: 11, username: 'op2', fullName: 'Kỹ sư B', status: 'ACTIVE'},
        ] as Operator[];
        const equipment: Equipment[] = [
            {id: 201, name: 'Pin TB65', status: 'ACTIVE', stationId: 1, availableQuantity: 3},
            {id: 203, name: 'Camera Zenmuse H20T', status: 'ACTIVE', stationId: 1, availableQuantity: 2},
        ] as Equipment[];

        render(
            <ResourceRedispatch
                snapshot={snapshot}
                stations={stations}
                operators={operators}
                equipment={equipment}
                allowed={{operator: true, station: true, equipment: true}}
                disabled={false}
                action={action}
            />,
        );

        // 1. Operator redispatch: error -> retry -> available -> submit
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.redispatch.changeOperator'}));
        mockMissionWorkflow.operatorAvailability.mockRejectedValueOnce(new Error('Check failed'));
        const select = screen.getByRole('combobox');
        fireEvent.change(select, {target: {value: '11'}});
        await waitFor(() => {
            expect(screen.getByText('opsMissions.redispatch.schedule.error')).toBeTruthy();
        });

        mockMissionWorkflow.operatorAvailability.mockResolvedValueOnce({operatorAvailable: true});
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.redispatch.schedule.retry'}));
        await waitFor(() => {
            expect(screen.getByText('opsMissions.redispatch.schedule.available')).toBeTruthy();
        });

        fireEvent.change(screen.getByRole('textbox'), {target: {value: 'Đổi ca trực vận hành'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.redispatch.confirmChange'}));
        await waitFor(() => {
            expect(mockMissionWorkflow.redispatchResource).toHaveBeenCalledWith(42, 'operator', 3, 11, 'Đổi ca trực vận hành');
        });

        // 2. Station redispatch
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.redispatch.changeStation'}));
        fireEvent.change(screen.getByRole('combobox'), {target: {value: '2'}});
        fireEvent.change(screen.getByRole('textbox'), {target: {value: 'Chuyển trạm gần hơn'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.redispatch.confirmChange'}));
        await waitFor(() => {
            expect(mockMissionWorkflow.redispatchResource).toHaveBeenCalledWith(42, 'station', 3, 2, 'Chuyển trạm gần hơn');
        });

        // 3. Equipment redispatch
        fireEvent.click(screen.getByRole('button', {name: /opsMissions\.redispatch\.changeReservationLabel/}));
        fireEvent.change(screen.getByRole('combobox'), {target: {value: '203'}});
        fireEvent.change(screen.getByRole('spinbutton'), {target: {value: '2'}});
        fireEvent.change(screen.getByRole('textbox'), {target: {value: 'Đổi camera nhiệt'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.redispatch.confirmChange'}));
        await waitFor(() => {
            expect(mockMissionWorkflow.redispatchEquipment).toHaveBeenCalledWith(42, 3, 101, 203, 2, 'Đổi camera nhiệt');
        });
    });
});

describe('Mission3DReplayAndTerrainCard', () => {
    it('renders loading, null on error, replay controls (play/pause/2x/reset/scrubber) & terrain SVG chart', () => {
        vi.useFakeTimers();

        mockReplayQuery.isLoading = true;
        const {rerender} = render(<Mission3DReplayAndTerrainCard missionId={7} missionCode="MSN-007"/>);
        expect(document.querySelector('.animate-pulse')).toBeTruthy();

        mockReplayQuery.isLoading = false;
        mockReplayQuery.isError = true;
        rerender(<Mission3DReplayAndTerrainCard missionId={7} missionCode="MSN-007"/>);
        expect(screen.queryByTestId('uav-model-viewer-stub')).toBeNull();

        mockReplayQuery.isError = false;
        mockReplayQuery.data = {
            airframeClass: 'HEXACOPTER_SAR',
            uavSerialNumber: 'SAR-HEX-01',
            uavModel: 'Matrice 600',
            totalDistanceMeters: 1200,
            maxAltitudeMeters: 110,
            minClearanceMeters: 42,
            terrainClearanceSafe: true,
            samples: [
                {
                    distanceFromStartMeters: 0,
                    terrainElevationMeters: 20,
                    altitudeAglMeters: 50,
                    clearanceMeters: 50,
                    groundSpeedMs: 8,
                    batteryPct: 95,
                    pitchDeg: -3,
                    rollDeg: 1,
                    headingDeg: 90,
                    gimbalPitchDeg: -45,
                },
                {
                    distanceFromStartMeters: 600,
                    terrainElevationMeters: 35,
                    altitudeAglMeters: 65,
                    clearanceMeters: 65,
                    groundSpeedMs: 12,
                    batteryPct: 82,
                    pitchDeg: -5,
                    rollDeg: -2,
                    headingDeg: 110,
                    gimbalPitchDeg: -60,
                },
                {
                    distanceFromStartMeters: 1200,
                    terrainElevationMeters: 25,
                    altitudeAglMeters: 42,
                    clearanceMeters: 42,
                    groundSpeedMs: 10,
                    batteryPct: 74,
                    pitchDeg: -1,
                    rollDeg: 0,
                    headingDeg: 120,
                    gimbalPitchDeg: -30,
                },
            ],
        };

        rerender(<Mission3DReplayAndTerrainCard missionId={7} missionCode="MSN-007"/>);
        expect(screen.getByTestId('uav-model-viewer-stub').textContent).toContain('SAR-HEX-01:HEXACOPTER_SAR');

        // Toggle speed 1x -> 2x and play through frames
        fireEvent.click(screen.getByRole('button', {name: '1x'}));
        expect(screen.getByRole('button', {name: '2x'})).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /Phát lại 3D/}));
        act(() => {
            vi.advanceTimersByTime(1100);
        });

        // Scrubber + reset
        fireEvent.change(screen.getByRole('slider'), {target: {value: '1'}});
        fireEvent.click(screen.getByRole('button', {name: /Đặt lại/}));

        // English locale + unsafe clearance + single sample fallback
        mockLocale = 'en';
        mockReplayQuery.data = {
            ...(mockReplayQuery.data as Record<string, unknown>),
            terrainClearanceSafe: false,
            samples: [(mockReplayQuery.data as {samples: unknown[]}).samples[0]],
        };
        rerender(<Mission3DReplayAndTerrainCard missionId={7} missionCode="MSN-007"/>);
        expect(screen.getByText(/Insufficient telemetry samples/)).toBeTruthy();
    });
});

describe('OperationsMissionConfirmSection, OperationsMissionUavRedispatchSection & MissionPreflightCard', () => {
    it('submits all OperationsMissionConfirmSection confirmation variants', async () => {
        const onAction = vi.fn(async (run: () => Promise<Mission>) => {
            await run();
        });
        const onCancel = vi.fn();

        // cancel
        const {rerender} = render(
            <OperationsMissionConfirmSection
                missionId={9}
                missions={mockMissionWorkflow as never}
                confirmation="cancel"
                disabled={false}
                evidence={{required: false, count: 0, satisfied: true}}
                evidenceKnown
                canFinish
                onCancel={onCancel}
                onAction={onAction}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.detail.confirm.cancel.submit'}));
        await waitFor(() => expect(mockMissionWorkflow.cancel).toHaveBeenCalledWith(9));

        // complete (with evidence warning + both notes)
        rerender(
            <OperationsMissionConfirmSection
                missionId={9}
                missions={mockMissionWorkflow as never}
                confirmation="complete"
                disabled={false}
                evidence={{required: true, count: 2, satisfied: true}}
                evidenceKnown
                canFinish
                onCancel={onCancel}
                onAction={onAction}
            />,
        );
        fireEvent.change(document.getElementById('mission-confirm-note')!, {target: {value: 'Hoàn tất khảo sát'}});
        fireEvent.change(document.getElementById('mission-confirm-equipment-condition')!, {target: {value: 'Pin và cánh quạt tốt'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.detail.confirm.complete.submit'}));
        await waitFor(() => expect(mockMissionWorkflow.complete).toHaveBeenCalledWith(9, 'Hoàn tất khảo sát', 'Pin và cánh quạt tốt'));

        // forceFail
        rerender(
            <OperationsMissionConfirmSection
                missionId={9}
                missions={mockMissionWorkflow as never}
                confirmation="forceFail"
                disabled={false}
                evidence={{required: true, count: 0, satisfied: false}}
                evidenceKnown={false}
                canFinish={false}
                onCancel={onCancel}
                onAction={onAction}
            />,
        );
        fireEvent.change(document.getElementById('mission-confirm-note')!, {target: {value: 'Mất kết nối C2'}});
        fireEvent.change(document.getElementById('mission-confirm-incident')!, {target: {value: 'Hạ cánh khẩn cấp'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.detail.confirm.forceFail.submit'}));
        await waitFor(() => expect(mockMissionWorkflow.forceFail).toHaveBeenCalledWith(9, 'Mất kết nối C2', 'Hạ cánh khẩn cấp'));

        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.detail.backAction'}));
        expect(onCancel).toHaveBeenCalled();
    });

    it('replaces and unassigns UAV in OperationsMissionUavRedispatchSection', async () => {
        const onOpenRedispatch = vi.fn();
        const onAction = vi.fn(async (run: () => Promise<Mission>) => {
            await run();
        });
        const mission = {id: 15, uavId: 1, stationId: 1} as Mission;
        const uavs: Uav[] = [
            {id: 1, serialNumber: 'UAV-OLD', model: 'M300', status: 'IN_USE', stationId: 1},
            {id: 2, serialNumber: 'UAV-NEW', model: 'M350', status: 'AVAILABLE', stationId: 1},
        ] as Uav[];
        const controls = {replaceUav: true, unassignUav: true} as never;

        render(
            <OperationsMissionUavRedispatchSection
                mission={mission}
                uavs={uavs}
                controls={controls}
                missions={mockMissionWorkflow as never}
                disabled={false}
                activeConfirmation={false}
                onOpenRedispatch={onOpenRedispatch}
                onAction={onAction}
            />,
        );

        // Replace UAV
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.detail.uav.replace'}));
        expect(onOpenRedispatch).toHaveBeenCalled();
        fireEvent.change(document.getElementById('redispatch-replacement-uav')!, {target: {value: '2'}});
        fireEvent.change(document.getElementById('redispatch-uav-reason')!, {target: {value: 'Bảo trì cảm biến'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.detail.uav.confirmReplace'}));
        await waitFor(() => {
            expect(mockMissionWorkflow.replaceUav).toHaveBeenCalledWith(15, 1, 2, 'Bảo trì cảm biến');
        });

        // Unassign UAV
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.detail.uav.unassign'}));
        fireEvent.change(document.getElementById('redispatch-uav-reason')!, {target: {value: 'Hoãn bay do gió mạnh'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsMissions.detail.uav.confirmUnassign'}));
        await waitFor(() => {
            expect(mockMissionWorkflow.unassignUav).toHaveBeenCalledWith(15, 1, 'Hoãn bay do gió mạnh');
        });
    });

    it('renders MissionPreflightCard, toggles all 5 checks + telemetry inputs, signs, and handles errors', async () => {
        const onSigned = vi.fn();
        // Hidden when DRAFT
        const {rerender} = render(
            <MissionPreflightCard mission={{id: 20, status: 'DRAFT'} as Mission} canSign onSigned={onSigned}/>,
        );
        expect(screen.queryByRole('region')).toBeNull();

        // Visible & editable when READY
        mockPreflightQuery.data = {
            recorded: true,
            clearedForTakeoff: true,
            signedByUsername: 'pilot01',
            signedAt: '2026-05-01T07:00:00Z',
            airframeAndPropellersSafe: false,
            batteryHealthy: false,
            gnssRtkLocked: false,
            weatherWithinLimits: false,
            airspaceAndPermitCleared: false,
            measuredBatteryPct: 90,
            satelliteCount: 16,
            measuredWindMs: 4.5,
            notes: 'Ổn định',
        };
        rerender(<MissionPreflightCard mission={{id: 20, status: 'READY'} as Mission} canSign onSigned={onSigned}/>);

        const checkboxes = screen.getAllByRole('checkbox');
        checkboxes.forEach(cb => fireEvent.click(cb));

        fireEvent.change(document.getElementById('preflight-battery-20')!, {target: {value: '96'}});
        fireEvent.change(document.getElementById('preflight-sats-20')!, {target: {value: '22'}});
        fireEvent.change(document.getElementById('preflight-wind-20')!, {target: {value: '3.2'}});
        fireEvent.change(document.getElementById('preflight-notes-20')!, {target: {value: 'Sẵn sàng cất cánh'}});

        fireEvent.click(screen.getByRole('button', {name: 'capabilities.preflight.signButton'}));
        await waitFor(() => {
            expect(mockUpsertPreflight.mutateAsync).toHaveBeenCalledWith({
                id: 20,
                payload: expect.objectContaining({
                    airframeAndPropellersSafe: true,
                    batteryHealthy: true,
                    gnssRtkLocked: true,
                    weatherWithinLimits: true,
                    airspaceAndPermitCleared: true,
                    measuredBatteryPct: 96,
                    satelliteCount: 22,
                    measuredWindMs: 3.2,
                    notes: 'Sẵn sàng cất cánh',
                }),
            });
            expect(onSigned).toHaveBeenCalled();
            expect(screen.getByRole('status').textContent).toContain('capabilities.preflight.savedToast');
        });

        // Error path
        mockUpsertPreflight.mutateAsync.mockRejectedValueOnce(new Error('Preflight API error'));
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.preflight.signButton'}));
        await waitFor(() => {
            expect(screen.getByRole('alert').textContent).toContain('Preflight API error');
        });
    });
});
