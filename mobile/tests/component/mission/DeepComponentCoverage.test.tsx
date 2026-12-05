import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {act, fireEvent, screen} from '@testing-library/react';
import {Linking, Platform, Share} from 'react-native';
import {MobileMission3DReplayCard} from '@/components/mission/MobileMission3DReplayCard';
import {MobileMissionInspectionReportCard} from '@/components/mission/MobileMissionInspectionReportCard';
import {
    FleetStationCard,
    FleetUavCard,
    OrderStatusBadge,
    RepairOrderCard,
    UavStatusBadge,
} from '@/components/uav/FleetAssetCards';
import {MobileBillingProfileCard, MobileSellerDossierCard} from '@/components/profile/MobileBillingProfileCard';
import {OperationsLifecycleActionsCard} from '@/components/operations/OperationsMissionExecutionCard';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, q} from '../_setup/query';
import {providerProfile, telemetry} from '../_setup/fixtures';
import {router} from '../_setup/native-mocks';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    custReplay: {} as Record<string, unknown>,
    opsReplay: {} as Record<string, unknown>,
    custReport: {} as Record<string, unknown>,
    opsReport: {} as Record<string, unknown>,
    billingProfile: {} as Record<string, unknown>,
    updateBillingProfile: {} as Record<string, unknown>,
    provider: {} as Record<string, unknown>,
}));

vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useMissionTelemetryReplay: () => h.custReplay,
    useMissionInspectionReport: () => h.custReport,
}));
vi.mock('@/hooks/useOperationsMissions', () => ({
    useOperationsMissionTelemetryReplay: () => h.opsReplay,
    useOperationsMissionInspectionReport: () => h.opsReport,
}));
vi.mock('@/hooks/useProfile', () => ({
    useBillingProfile: () => h.billingProfile,
    useUpdateBillingProfile: () => h.updateBillingProfile,
}));
vi.mock('@/hooks/useProviderStudio', () => ({
    useMyProviderProfile: () => h.provider,
}));

const sampleReplay = (over: Record<string, unknown> = {}) => ({
    uavSerialNumber: 'UAV-009',
    uavModel: 'Matrice 350',
    airframeClass: 'MULTIROTOR',
    terrainClearanceSafe: true,
    minClearanceMeters: 35,
    totalDistanceMeters: 2450,
    maxAltitudeMeters: 90,
    samples: [
        {index: 0, terrainElevationMeters: 10, altitudeAglMeters: 40, pitchDeg: 2, rollDeg: -1, headingDeg: 90, groundSpeedMs: 8, batteryPct: 90, gimbalPitchDeg: -45},
        {index: 1, terrainElevationMeters: 15, altitudeAglMeters: 75, pitchDeg: 4, rollDeg: 1, headingDeg: 120, groundSpeedMs: 10, batteryPct: 84, gimbalPitchDeg: -60},
        {index: 2, terrainElevationMeters: 12, altitudeAglMeters: 50, pitchDeg: -2, rollDeg: 0, headingDeg: 180, groundSpeedMs: 6, batteryPct: 78, gimbalPitchDeg: -30},
    ],
    ...over,
});

const sampleReport = (over: Record<string, unknown> = {}) => ({
    certificateCode: 'CERT-2026-0042',
    missionCode: 'MS-0042',
    title: 'Khảo sát tuyến điện',
    uavSerialNumber: 'UAV-RTK-009',
    uavModel: 'Matrice 350 RTK',
    stationName: 'Trạm Hoà Lạc',
    operatorName: 'Nguyễn Văn Bay',
    preflightPassed: true,
    totalDistanceMeters: 3200,
    maxAltitudeMeters: 95,
    waypointCount: 12,
    mediaCount: 4,
    generatedAt: '2026-12-10T10:00:00Z',
    deliverablePins: [
        {mediaId: 77, fileName: 'rtk_ortho_01.tif', waypointIndex: 3, latitude: 21.031, longitude: 105.852, altitudeMeters: 80},
    ],
    ...over,
});

describe('MobileMission3DReplayCard & MobileMissionInspectionReportCard', () => {
    beforeEach(() => {
        h.custReplay = q(sampleReplay());
        h.opsReplay = q(sampleReplay({terrainClearanceSafe: false, minClearanceMeters: 8}));
        h.custReport = q(sampleReport());
        h.opsReport = q(sampleReport({preflightPassed: false}));
        vi.spyOn(Share, 'share').mockResolvedValue({action: 'sharedAction', activityType: undefined});
    });

    test('3D replay: loading, empty, play timer loop, scrub dots, reset & speed switch', () => {
        h.custReplay = loading();
        renderWithProviders(<MobileMission3DReplayCard missionId={42} portal="customer"/>).unmount();

        h.custReplay = q(null);
        renderWithProviders(<MobileMission3DReplayCard missionId={42} portal="customer"/>).unmount();

        vi.useFakeTimers();
        h.custReplay = q(sampleReplay());
        const r1 = renderWithProviders(<MobileMission3DReplayCard missionId={42} portal="customer"/>);
        // Play -> advance timers past all 3 frames so it loops back to 0 and stops
        fireEvent.click(screen.getByRole('button', {name: /xem đường bay/i}));
        act(() => {
            vi.advanceTimersByTime(2500);
        });
        // Switch speed, click scrub dots and reset
        fireEvent.click(screen.getByText('4x'));
        fireEvent.click(screen.getByRole('button', {name: /đặt lại/i}));
        const allBtns = screen.getAllByRole('button');
        fireEvent.click(allBtns[0]);
        r1.unmount();
        vi.useRealTimers();

        // Operations portal with unsafe terrain clearance
        renderWithProviders(<MobileMission3DReplayCard missionId={42} portal="operations"/>);
        expect(screen.getByText(/Bay quá thấp/)).toBeTruthy();
    });

    test('InspectionReportCard: loading, empty, customer/operations share & pin press', () => {
        h.custReport = loading();
        renderWithProviders(<MobileMissionInspectionReportCard missionId={42} portal="customer"/>).unmount();

        h.custReport = q(null);
        renderWithProviders(<MobileMissionInspectionReportCard missionId={42} portal="customer"/>).unmount();

        const onOpenMedia = vi.fn();
        h.custReport = q(sampleReport());
        const rCust = renderWithProviders(
            <MobileMissionInspectionReportCard missionId={42} portal="customer" onOpenMedia={onOpenMedia}/>,
        );
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        expect(onOpenMedia).toHaveBeenCalledWith(77);
        expect(Share.share).toHaveBeenCalled();
        rCust.unmount();

        renderWithProviders(
            <MobileMissionInspectionReportCard missionId={42} portal="operations" onOpenMedia={onOpenMedia}/>,
        );
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        expect(Share.share).toHaveBeenCalledTimes(2);
    });
});

describe('FleetAssetCards', () => {
    beforeEach(() => {
        vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    });

    test('badges, FleetUavCard, FleetStationCard (iOS/Android), RepairOrderCard start & complete form', () => {
        const onOpenMission = vi.fn();
        const onStart = vi.fn();
        const onComplete = vi.fn((_notes: string, _passed: boolean, onDone: () => void) => onDone());
        const origOs = Platform.OS;
        Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});

        renderWithProviders(
            <>
                <UavStatusBadge status="AVAILABLE"/>
                <UavStatusBadge status="ASSIGNED"/>
                <UavStatusBadge status="IN_USE"/>
                <UavStatusBadge status="MAINTENANCE"/>
                <UavStatusBadge status="INACTIVE"/>
                <OrderStatusBadge status="OPEN"/>
                <OrderStatusBadge status="IN_PROGRESS"/>
                <OrderStatusBadge status="COMPLETED"/>
                <OrderStatusBadge status="CANCELLED"/>
                <FleetUavCard
                    uav={{
                        id: 9, serialNumber: 'UAV-009', model: 'Matrice 350', manufacturer: 'DJI',
                        status: 'IN_USE', stationName: 'Hoà Lạc',
                        activeMission: {id: 42, code: 'MS-0042', title: 'Bay khảo sát', status: 'IN_PROGRESS'},
                    } as never}
                    sample={telemetry()}
                    onOpenMission={onOpenMission}
                />
                <FleetStationCard
                    station={{id: 1, code: 'ST-01', name: 'Trạm Hoà Lạc', status: 'ACTIVE', uavCount: 4, latitude: 21.03, longitude: 105.85} as never}
                />
                <RepairOrderCard
                    order={{
                        id: 1, uavId: 9, uavSerialNumber: 'UAV-009', title: 'Thay cánh quạt', description: 'Kiểm tra cân bằng',
                        status: 'OPEN', technicianName: 'Kỹ thuật A', plannedDate: '2026-12-12', totalMaterialCost: '1500000',
                    } as never}
                    canUpdate
                    startLoading={false}
                    completeLoading={false}
                    onStart={onStart}
                    onComplete={onComplete}
                />
                <RepairOrderCard
                    order={{
                        id: 2, uavId: 10, uavSerialNumber: 'UAV-010', title: 'Bảo dưỡng pin',
                        status: 'IN_PROGRESS', technicianName: '', plannedDate: null, totalMaterialCost: 'TBD',
                        inspectionNotes: 'Đang đo nội trở',
                    } as never}
                    canUpdate
                    startLoading={false}
                    completeLoading={false}
                    onStart={onStart}
                    onComplete={onComplete}
                />
            </>,
        );

        // Click active mission, station maps link, start repair, and open complete form
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        expect(onOpenMission).toHaveBeenCalledWith(42);
        expect(Linking.openURL).toHaveBeenCalled();
        expect(onStart).toHaveBeenCalled();

        // Fill inspection notes, toggle checkbox, and submit
        const box = screen.getByRole('textbox');
        fireEvent.change(box, {target: {value: 'Đã kiểm tra đạt chuẩn bay'}});
        const cb = screen.getByRole('checkbox');
        fireEvent.click(cb);
        fireEvent.click(cb);
        // Submit inspection
        const btns = screen.getAllByRole('button');
        btns.forEach(b => {
            if (!/huỷ|hủy/i.test(b.textContent || '')) fireEvent.click(b);
        });
        expect(onComplete).toHaveBeenCalled();

        Object.defineProperty(Platform, 'OS', {value: origOs, configurable: true});
    });
});

describe('MobileBillingProfileCard & MobileSellerDossierCard', () => {
    beforeEach(() => {
        h.billingProfile = q({
            companyName: 'Công ty Điện lực',
            taxCode: '0101234567',
            billingEmail: 'ketoan@evn.vn',
            billingAddress: 'Hà Nội',
            emergencyContactName: 'Nguyễn A',
            emergencyContactPhone: '0900000000',
            version: 1,
        });
        h.updateBillingProfile = m({});
        h.provider = q(providerProfile());
        toast.show.mockClear();
    });

    test('billing profile: pending, error + retry, summary, edit, cancel, save success/conflict/fieldError', () => {
        h.billingProfile = loading();
        renderWithProviders(<MobileBillingProfileCard/>).unmount();

        h.billingProfile = failed();
        const rErr = renderWithProviders(<MobileBillingProfileCard/>);
        fireEvent.click(screen.getByRole('button'));
        rErr.unmount();

        h.billingProfile = q({
            companyName: 'Công ty Điện lực', taxCode: '0101234567', billingEmail: '',
            billingAddress: '', emergencyContactName: '', emergencyContactPhone: '', version: 2,
        });
        const r = renderWithProviders(<MobileBillingProfileCard/>);
        // Enter edit mode, modify inputs, cancel
        fireEvent.click(screen.getByRole('button'));
        screen.getAllByRole('textbox').forEach(b => fireEvent.change(b, {target: {value: 'Updated'}}));
        fireEvent.click(screen.getByRole('button', {name: /huỷ|hủy/i}));

        // Enter edit mode again and save -> success
        fireEvent.click(screen.getByRole('button'));
        fireEvent.click(screen.getByRole('button', {name: /lưu/i}));
        expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'success');

        // 409 conflict error branch
        h.updateBillingProfile = {
            ...m({}),
            mutate: vi.fn((_p: unknown, opts?: {onError?: (e: unknown) => void}) => opts?.onError?.({status: 409})),
        };
        r.rerender(<MobileBillingProfileCard/>);
        fireEvent.click(screen.getByRole('button'));
        fireEvent.click(screen.getByRole('button', {name: /lưu/i}));
        expect(toast.show).toHaveBeenCalledWith(expect.any(String), 'error');

        // Field error branch
        h.updateBillingProfile = {
            ...m({}),
            mutate: vi.fn((_p: unknown, opts?: {onError?: (e: unknown) => void}) =>
                opts?.onError?.({status: 400, fieldErrors: {taxCode: 'Sai MST'}})),
        };
        r.rerender(<MobileBillingProfileCard/>);
        fireEvent.click(screen.getByRole('button', {name: /lưu/i}));
    });

    test('seller dossier card: none, pending, draft, verified + navigation', () => {
        h.provider = q(null);
        renderWithProviders(<MobileSellerDossierCard/>).unmount();

        h.provider = q(providerProfile({verificationStatus: 'PENDING_REVIEW', bankName: ''}));
        renderWithProviders(<MobileSellerDossierCard/>).unmount();

        h.provider = q(providerProfile({verificationStatus: 'DRAFT'}));
        renderWithProviders(<MobileSellerDossierCard/>).unmount();

        h.provider = q(providerProfile({verificationStatus: 'VERIFIED'}));
        renderWithProviders(<MobileSellerDossierCard/>);
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        expect(router.push).toHaveBeenCalledWith('/customer/provider/onboarding');
        expect(router.push).toHaveBeenCalledWith('/customer/provider/listings');
        expect(router.push).toHaveBeenCalledWith('/customer/provider/wallet');
    });
});

describe('OperationsLifecycleActionsCard', () => {
    test('exercises all 9 actions and 5 inline forms (reject, conflict, complete, fail, forceFail)', () => {
        const onConfirm = vi.fn();
        const onAccept = vi.fn();
        const onReady = vi.fn();
        const onStart = vi.fn();
        const onReject = vi.fn((_r: string, onDone: () => void) => onDone());
        const onConflict = vi.fn((_n: string, onDone: () => void) => onDone());
        const onComplete = vi.fn((_c: string, _e: string, onDone: () => void) => onDone());
        const onFail = vi.fn((_r: string, _n: string, onDone: () => void) => onDone());
        const onForceFail = vi.fn((_r: string, _n: string, onDone: () => void) => onDone());

        renderWithProviders(
            <OperationsLifecycleActionsCard
                controls={{confirm: true, reject: true, accept: true, ready: true, start: true, complete: true, fail: true, forceFail: true, conflict: true}}
                takeoffAllowed
                evidence={{required: true, count: 2, satisfied: true}}
                confirmLoading={false}
                acceptLoading={false}
                readyLoading={false}
                startLoading={false}
                rejectLoading={false}
                conflictLoading={false}
                completeLoading={false}
                failLoading={false}
                forceFailLoading={false}
                onConfirm={onConfirm}
                onAccept={onAccept}
                onReady={onReady}
                onStart={onStart}
                onReject={onReject}
                onConflict={onConflict}
                onComplete={onComplete}
                onFail={onFail}
                onForceFail={onForceFail}
            />,
        );

        const initialBtns = screen.getAllByRole('button');
        // Direct actions: confirm, accept, ready, start
        fireEvent.click(initialBtns[0]);
        fireEvent.click(initialBtns[1]);
        fireEvent.click(initialBtns[2]);
        fireEvent.click(initialBtns[3]);
        expect(onConfirm).toHaveBeenCalled();
        expect(onAccept).toHaveBeenCalled();
        expect(onReady).toHaveBeenCalled();
        expect(onStart).toHaveBeenCalled();

        // Inline forms: complete (idx 4), fail (idx 5), forceFail (idx 6), reject (idx 7), conflict (idx 8)
        for (const idx of [4, 5, 6, 7, 8]) {
            fireEvent.click(screen.getAllByRole('button')[idx]);
            screen.getAllByRole('textbox').forEach(b => fireEvent.change(b, {target: {value: 'Chi tiết vận hành hợp lệ'}}));
            const btnsNow = screen.getAllByRole('button');
            fireEvent.click(btnsNow[btnsNow.length - 1]);
        }
        expect(onComplete).toHaveBeenCalled();
        expect(onFail).toHaveBeenCalled();
        expect(onForceFail).toHaveBeenCalled();
        expect(onReject).toHaveBeenCalled();
        expect(onConflict).toHaveBeenCalled();
    });
});
