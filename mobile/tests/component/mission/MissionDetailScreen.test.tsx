import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Alert} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {MissionDetailScreen} from '@/components/mission/MissionDetailScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, m, mutations, q} from '../_setup/query';
import {events, media, mission, review} from '../_setup/fixtures';
import {nav, router} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';
import type {Mission} from '@/shared/types/mission.types';

const h = vi.hoisted(() => ({
    detail: {} as Record<string, unknown>,
    actions: {} as Record<string, unknown>,
    upload: {} as Record<string, unknown>,
    download: {} as Record<string, unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useCustomerMissions', async () => {
    const {q} = await import('../_setup/query');
    const {review} = await import('../_setup/fixtures');
    return {
        useMissionDetail: () => h.detail,
        useMissionActions: () => h.actions,
        useMissionReview: () => q(review()),
        useMissionTelemetryReplay: () => q(undefined),
        useMissionInspectionReport: () => q(undefined),
    };
});
vi.mock('@/hooks/useOperationsMissions', async () => {
    const {q} = await import('../_setup/query');
    return {useOperationsMissionTelemetryReplay: () => q(undefined), useOperationsMissionInspectionReport: () => q(undefined)};
});
vi.mock('@/hooks/useAirspace', async () => {
    const {q} = await import('../_setup/query');
    return {
        useMissionAirspaceCheck: () => q({clear: false, blocked: false, requiresPermit: true, clearance: 'PERMIT_REQUIRED',
            violations: [{zoneId: 2, code: 'R-12', name: 'Khu quân sự', zoneType: 'RESTRICTED', authority: 'BQP',
                distanceMeters: 120, blocking: false, requiresPermit: true, message: 'Cần giấy phép'}]}),
    };
});
vi.mock('@/hooks/useWeather', async () => {
    const {q} = await import('../_setup/query');
    return {useMissionWeather: () => q(undefined)};
});
vi.mock('@/hooks/useCustomerBilling', async () => {
    const {q, mutations} = await import('../_setup/query');
    return {useBilling: () => ({invoices: q({content: [], totalElements: 0}), subscriptions: q({content: []}), wallet: q(undefined)}), useBillingActions: () => mutations()};
});
vi.mock('@/hooks/useMarketplaceCatalog', async () => {
    const {q, m} = await import('../_setup/query');
    return {useMissionBids: () => q([]), useAcceptMissionBid: () => m()};
});
vi.mock('@/hooks/useMissionUpload', () => ({useMissionUpload: () => h.upload, useMediaDownload: () => h.download}));

function setMission(value: Mission | undefined) {
    h.detail = {detail: value ? q(value) : failed(), timeline: q(events()), media: q([media()])};
}

/** RN-web's Alert is a no-op; press the button with the given index instead. */
function pressAlertButton(index: number) {
    return vi.spyOn(Alert, 'alert').mockImplementation((_title, _msg, buttons) => buttons?.[index]?.onPress?.());
}

describe('MissionDetailScreen (customer)', () => {
    beforeEach(() => {
        resetAuth();
        authState.user = {id: 5, username: 'khach'};
        nav.params = {id: '42'};
        h.actions = mutations({id: 43, code: 'MS-0043'});
        h.upload = m({media: {id: 99}});
        h.download = m({url: 'https://files.example/signed'});
        toast.show.mockClear();
    });

    test('loading then retryable error', () => {
        h.detail = {detail: loading(), timeline: q([]), media: q([])};
        const {unmount} = renderWithProviders(<MissionDetailScreen/>);
        unmount();
        setMission(undefined);
        renderWithProviders(<MissionDetailScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        expect((h.detail.detail as {refetch: ReturnType<typeof vi.fn>}).refetch).toHaveBeenCalled();
    });

    test('draft owned mission: submit, edit, clone, cancel and upload', async () => {
        setMission(mission({status: 'DRAFT', customerId: 5, startTime: '2099-01-01T08:00:00', expectedEndTime: '2099-01-01T10:00:00'}));
        pressAlertButton(1);
        vi.mocked(ImagePicker.launchCameraAsync).mockResolvedValueOnce({
            canceled: false, assets: [{uri: 'file:///c.jpg', width: 1, height: 1}],
        } as never);
        renderWithProviders(<MissionDetailScreen/>);
        expect(screen.getByText('Khảo sát tuyến điện')).toBeTruthy();
        for (const button of screen.getAllByRole('button')) fireEvent.click(button);
        await waitFor(() => expect(h.upload.mutate as ReturnType<typeof vi.fn>).toHaveBeenCalled());
        expect(router.push).toHaveBeenCalled();
    });

    test('past-dated draft reschedules and submits from the alert', async () => {
        setMission(mission({status: 'DRAFT', customerId: 5, startTime: '2020-01-01T08:00:00', expectedEndTime: '2020-01-01T10:00:00'}));
        pressAlertButton(0);
        renderWithProviders(<MissionDetailScreen/>);
        fireEvent.click(screen.getAllByRole('button', {name: /gửi/i})[0]);
        await waitFor(() => expect(toast.show).toHaveBeenCalled());
    });

    test('delivered mission shows handover files, history and review', () => {
        setMission(mission({status: 'DELIVERED', customerId: 5, providerId: 3}));
        renderWithProviders(<MissionDetailScreen/>);
        expect(screen.getAllByText('orthomosaic.tif').length).toBeGreaterThan(0);
        expect(screen.getByText(review().comment!, {exact: false})).toBeTruthy();
    });

    test('a mission of someone else hides owner-only sections', () => {
        setMission(mission({status: 'IN_PROGRESS', customerId: 99, permit: null, flightPlan: null}));
        h.detail.media = q([]);
        renderWithProviders(<MissionDetailScreen/>);
        expect(screen.queryByText('orthomosaic.tif')).toBeNull();
    });
});
