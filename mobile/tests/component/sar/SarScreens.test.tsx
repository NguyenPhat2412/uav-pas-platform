import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen} from '@testing-library/react';
import {Alert, Linking} from 'react-native';
import {SarCockpitScreen} from '@/components/sar/SarCockpitScreen';
import {SarMissionsScreen, SarStatusBadge} from '@/components/sar/SarMissionsScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, q} from '../_setup/query';
import {telemetry} from '../_setup/fixtures';
import {nav, router} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    sarList: {} as Record<string, unknown>,
    cockpit: {} as Record<string, unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useNotifications', () => ({useNotifications: () => ({unreadCount: 2})}));
vi.mock('@/hooks/useSarCockpit', () => ({
    useSarMissions: () => h.sarList,
    useSarCockpit: () => h.cockpit,
}));

const sarMission = (over: Record<string, unknown> = {}) => ({
    sarId: 10,
    missionId: 42,
    missionCode: 'SAR-0042',
    missionTitle: 'Tìm kiếm ngư dân mất tích',
    priority: 'URGENT',
    sarStatus: 'SEARCHING',
    lkpLatitude: 20.85,
    lkpLongitude: 106.75,
    driftRadiusMeters: 600,
    searchAreaPolygon: JSON.stringify({type: 'Polygon', coordinates: [[[106.7, 20.8], [106.8, 20.8], [106.8, 20.9], [106.7, 20.8]]]}),
    victimCountEstimated: 2,
    uavId: 9,
    uavSerialNumber: 'UAV-009',
    uavModel: 'Matrice 350',
    stationName: 'Trạm Hải Phòng',
    stationLatitude: 20.84,
    stationLongitude: 106.72,
    ...over,
});

describe('SAR screens', () => {
    beforeEach(() => {
        resetAuth();
        nav.params = {missionId: '42'};
        h.sarList = q([
            sarMission(),
            sarMission({sarId: 11, missionId: 43, missionCode: 'SAR-0043', priority: 'NORMAL', sarStatus: 'TARGET_LOCATED', lkpLatitude: null, lkpLongitude: null, uavModel: null}),
            sarMission({sarId: 12, missionId: 44, missionCode: 'SAR-0044', sarStatus: 'RESCUED'}),
            sarMission({sarId: 13, missionId: 45, missionCode: 'SAR-0045', sarStatus: 'SUSPENDED'}),
        ]);
        h.cockpit = {
            mission: sarMission(),
            missionsQuery: q([sarMission()]),
            detections: q([
                {id: 1, label: 'PERSON', confidence: 0.92, latitude: 20.851, longitude: 106.751, verified: false, detectedAt: '2026-12-10T08:10:00Z'},
                {id: 2, label: 'BOAT', confidence: 0.78, latitude: 20.852, longitude: 106.752, verified: true, detectedAt: '2026-12-10T08:12:00Z'},
            ]),
            tasks: q([{id: 1, taskType: 'DISPATCH_RESCUE', status: 'IN_PROGRESS', createdAt: '2026-12-10T08:15:00Z', message: 'Đã điều đội'}]),
            telemetry: q(telemetry({latitude: 20.851, longitude: 106.751})),
            verifyDetection: m({}),
            dispatchRescue: m({message: 'Đã điều đội cứu hộ'}),
            returnToHome: m({}),
            refresh: vi.fn(async () => undefined),
        };
        vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.[buttons.length - 1]?.onPress?.());
        vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
        toast.show.mockClear();
    });

    test('SarMissionsScreen: loading, error, empty, list & filter switch', () => {
        h.sarList = loading();
        renderWithProviders(<SarMissionsScreen/>).unmount();

        h.sarList = failed();
        const rErr = renderWithProviders(<SarMissionsScreen/>);
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        rErr.unmount();

        h.sarList = q([]);
        renderWithProviders(<SarMissionsScreen/>).unmount();

        h.sarList = q([
            sarMission(),
            sarMission({sarId: 11, missionId: 43, missionCode: 'SAR-0043', priority: 'NORMAL', sarStatus: 'TARGET_LOCATED', lkpLatitude: undefined, lkpLongitude: undefined, uavModel: undefined}),
        ]);
        renderWithProviders(<SarMissionsScreen/>);
        expect(screen.getByText('SAR-0042')).toBeTruthy();
        screen.queryAllByRole('button').forEach(b => fireEvent.click(b));
        expect(router.push).toHaveBeenCalled();

        renderWithProviders(
            <>
                <SarStatusBadge status="SEARCHING"/>
                <SarStatusBadge status="TARGET_LOCATED"/>
                <SarStatusBadge status="RESCUED"/>
                <SarStatusBadge status="SUSPENDED"/>
            </>,
        );
    });

    test('SarCockpitScreen: loading, error, full cockpit actions (verify, dismiss, dispatch, RTH, open maps)', () => {
        h.cockpit = {...h.cockpit, missionsQuery: loading(), mission: null};
        renderWithProviders(<SarCockpitScreen/>).unmount();

        h.cockpit = {...h.cockpit, missionsQuery: failed(), mission: null};
        const rErr = renderWithProviders(<SarCockpitScreen/>);
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        rErr.unmount();

        // Full populated cockpit
        h.cockpit = {
            mission: sarMission(),
            missionsQuery: q([sarMission()]),
            detections: q([
                {id: 1, label: 'PERSON', confidence: 0.92, latitude: 20.851, longitude: 106.751, verified: false, detectedAt: '2026-12-10T08:10:00Z'},
                {id: 2, label: 'BOAT', confidence: 0.78, latitude: 20.852, longitude: 106.752, verified: true, detectedAt: '2026-12-10T08:12:00Z'},
            ]),
            tasks: q([{id: 1, taskType: 'DISPATCH_RESCUE', status: 'IN_PROGRESS', createdAt: '2026-12-10T08:15:00Z', message: 'Đã điều đội'}]),
            telemetry: q(telemetry({latitude: 20.851, longitude: 106.751})),
            verifyDetection: m({}),
            dispatchRescue: m({message: 'Đã điều đội cứu hộ'}),
            returnToHome: m({}),
            refresh: vi.fn(async () => undefined),
        };
        const r = renderWithProviders(<SarCockpitScreen/>);
        screen.queryAllByRole('textbox').forEach(b => fireEvent.change(b, {target: {value: 'Tiếp cận mạn trái'}}));
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        expect(toast.show).toHaveBeenCalled();
        expect(Linking.openURL).toHaveBeenCalled();
        r.unmount();

        // No detections & read-only user branch
        authState.denied = new Set(['MISSION_STATUS_UPDATE', 'MISSION_VIEW_ALL']);
        h.cockpit = {
            ...h.cockpit,
            mission: sarMission({lkpLatitude: null, lkpLongitude: null, searchAreaPolygon: null, uavId: null}),
            detections: q([]),
            tasks: q([]),
            telemetry: q(undefined),
        };
        renderWithProviders(<SarCockpitScreen/>);

        nav.params = {missionId: '0'};
        h.cockpit = {...h.cockpit, missionsQuery: q(undefined, {isLoading: false, isPending: true, isSuccess: false}), mission: null};
        renderWithProviders(<SarCockpitScreen/>);
        expect(screen.getByRole('alert')).toBeTruthy();
    });
});
