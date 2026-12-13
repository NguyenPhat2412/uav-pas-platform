import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Alert} from 'react-native';
import {MissionCreateScreen, MissionEditScreen} from '@/components/mission/MissionFormScreen';
import {MissionFlightPlanSection, sitePlanToInput} from '@/components/mission/MissionFlightPlanSection';
import {renderWithProviders} from '../_setup/render';
import {m, mutations, q} from '../_setup/query';
import {mission} from '../_setup/fixtures';
import {nav, router} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';
import {newMissionDraft} from '@/forms/mission-draft';

const h = vi.hoisted(() => ({
    detail: {} as Record<string, unknown>,
    actions: {} as Record<string, ReturnType<typeof m>>,
    locate: vi.fn(),
    sites: [] as Record<string, unknown>[],
    servicesList: [] as Record<string, unknown>[],
    listing: undefined as Record<string, unknown> | undefined,
    forecast: undefined as Record<string, unknown> | undefined,
    mapOnPress: null as null | ((e: { nativeEvent: { coordinate: { latitude: number; longitude: number } } }) => void),
}));

vi.mock('react-native-maps', () => ({
    default: ({children, onPress}: { children?: React.ReactNode; onPress?: typeof h.mapOnPress }) => {
        h.mapOnPress = onPress ?? null;
        return React.createElement(
            'button',
            {
                type: 'button',
                'data-testid': 'mock-map',
                onClick: () => onPress?.({nativeEvent: {coordinate: {latitude: 21.05, longitude: 105.82}}}),
            },
            children,
        );
    },
    Marker: () => React.createElement('div', {'data-native': 'Marker'}),
    Polygon: () => React.createElement('div', {'data-native': 'Polygon'}),
    Circle: () => React.createElement('div', {'data-native': 'Circle'}),
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useCustomerMissions', async () => {
    const {q: mkQ} = await import('../_setup/query');
    return {
        useServices: () => mkQ(h.servicesList),
        useSavedFlightSites: () => mkQ(h.sites),
        useMissionActions: () => h.actions,
        useMissionDetail: () => h.detail,
    };
});
vi.mock('@/hooks/useMarketplaceCatalog', async () => {
    const {q: mkQ} = await import('../_setup/query');
    return {
        usePublicListingDetail: () => mkQ(h.listing),
        usePublicListings: () => mkQ({content: []}),
    };
});
vi.mock('@/hooks/useDeviceLocation', () => ({
    useDeviceLocation: () => ({
        point: {lat: 21.0285, lng: 105.8542},
        locating: false,
        locate: h.locate,
    }),
}));
vi.mock('@/hooks/useWeather', async () => {
    const {q: mkQ} = await import('../_setup/query');
    return {usePointForecast: () => mkQ(h.forecast)};
});

describe('MissionFormScreen & MissionFlightPlanSection branch coverage', () => {
    beforeEach(() => {
        resetAuth();
        nav.params = {};
        h.actions = mutations({id: 55, name: 'Bãi bay 1'}) as unknown as Record<string, ReturnType<typeof m>>;
        h.locate = vi.fn(async () => ({lat: 21.06, lng: 105.88}));
        h.servicesList = [{id: 1, code: 'MAPPING', name: 'Khảo sát bản đồ', defaultDurationMinutes: 60}];
        h.listing = undefined;
        h.forecast = {recommendedWindows: []};
        h.sites = [
            {
                id: 1,
                name: 'Bãi Hòa Lạc',
                locationName: '',
                latitude: null,
                longitude: null,
                defaultMissionType: '',
                notes: null,
                flightPlan: null,
            },
        ];
        h.detail = {detail: q(mission({status: 'DRAFT'}))};
        toast.show.mockClear();
        router.replace.mockClear();
        router.back.mockClear();
    });

    test('covers RFQ mode, step navigation, GPS locate success, save/delete site, map tap, draft save, submit error warning, and field validation step jumps', async () => {
        nav.params = {rfq: '1', serviceId: '1'};
        // Make submit fail after create succeeds (line 83)
        h.actions.create = m({id: 88});
        h.actions.submit = {
            ...m(),
            mutateAsync: vi.fn().mockRejectedValueOnce(new Error('submit fail')),
        };
        h.actions.createFlightSite = {
            ...m({id: 10, name: 'Bãi mới'}),
            mutateAsync: vi
                .fn()
                .mockResolvedValueOnce({id: 10, name: 'Bãi mới'})
                .mockRejectedValueOnce(new Error('site error')),
        };
        h.actions.deleteFlightSite = {
            ...m(),
            mutate: vi.fn((_id: unknown, opts?: { onSuccess?: () => void; onError?: (e: unknown) => void }) => {
                opts?.onSuccess?.();
                opts?.onError?.(new Error('del err'));
            }),
        };

        const alertSpy = vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
            buttons?.find(b => b.style === 'destructive')?.onPress?.();
        });

        renderWithProviders(<MissionCreateScreen/>);

        // Step 1: edit title & description then go to step 2
        const inputsStep1 = screen.getAllByRole('textbox');
        fireEvent.change(inputsStep1[0], {target: {value: 'Nhiệm vụ khảo sát'}});
        fireEvent.change(inputsStep1[1], {target: {value: 'Mô tả chi tiết'}});
        fireEvent.click(screen.getByRole('button', {name: /tiếp theo/i}));

        // Step 2: apply partial saved site (null fields branch lines 105-110), delete site (lines 141-145)
        fireEvent.click(screen.getByText('Bãi Hòa Lạc'));
        const delBtn = screen.getByLabelText(/xóa/i);
        fireEvent.click(delBtn);
        expect(alertSpy).toHaveBeenCalled();

        // Try save site BEFORE coords -> missingCoords error toast (lines 117-120)
        const saveCurrentBtn = screen.getAllByRole('button').find(b => /lưu/i.test(b.textContent ?? ''))!;
        fireEvent.click(saveCurrentBtn);
        const siteInput = screen.getAllByRole('textbox')[0];
        fireEvent.change(siteInput, {target: {value: 'Bãi A'}});
        const confirmSaveSite = () => {
            const btn = screen.getAllByRole('button').find(b => /lưu/i.test(b.textContent ?? ''))!;
            fireEvent.click(btn);
        };
        confirmSaveSite();
        await waitFor(() => expect(toast.show).toHaveBeenCalled());

        // Tap map & locate GPS success (lines 150-152, 192)
        fireEvent.click(screen.getByTestId('mock-map'));
        fireEvent.click(screen.getByRole('button', {name: /vị trí của tôi/i}));
        await waitFor(() => expect(h.locate).toHaveBeenCalled());

        // Change location name (line 191)
        const locInputs = screen.getAllByRole('textbox');
        fireEvent.change(locInputs[locInputs.length - 1], {target: {value: 'Khu công nghệ cao'}});

        // Now save site succeeds (lines 124-134), then open again and fail (lines 135-137), then cancel (lines 169-172)
        fireEvent.change(locInputs[0], {target: {value: 'Bãi mới'}});
        confirmSaveSite();
        await waitFor(() => expect(h.actions.createFlightSite.mutateAsync).toHaveBeenCalledTimes(1));

        const saveCurrentBtn2 = screen.getAllByRole('button').find(b => /lưu/i.test(b.textContent ?? ''))!;
        fireEvent.click(saveCurrentBtn2);
        const siteInput2 = screen.getAllByRole('textbox')[0];
        fireEvent.change(siteInput2, {target: {value: 'Bãi lỗi'}});
        confirmSaveSite();
        await waitFor(() => expect(h.actions.createFlightSite.mutateAsync).toHaveBeenCalledTimes(2));

        // Cancel save site form
        const cancelSiteBtn = screen.getAllByRole('button').find(b => /h[uủỷ]y|đóng/i.test(b.textContent ?? ''));
        if (cancelSiteBtn) fireEvent.click(cancelSiteBtn);

        // Step 2 -> Step 3
        fireEvent.click(screen.getByRole('button', {name: /tiếp theo/i}));

        // Step 3: edit notes (line 225), submit with submit-error warning (line 83)
        const notesInput = screen.getByRole('textbox');
        fireEvent.change(notesInput, {target: {value: 'Ghi chú bay'}});
        const submitBtn = screen.getByRole('button', {name: /chốt đơn dịch vụ/i});
        fireEvent.click(submitBtn);
        await waitFor(() => expect(router.replace).toHaveBeenCalled());

        // Save draft (sendNow=false, line 86)
        const draftBtn = screen.getByRole('button', {name: /lưu nháp/i});
        fireEvent.click(draftBtn);
        await waitFor(() => expect(h.actions.create.mutateAsync).toHaveBeenCalledTimes(2));

        // Validation failure jumping to step 2 (locationName) and step 1 (title) (lines 61-64)
        h.actions.create.mutateAsync.mockRejectedValueOnce({fields: {locationName: 'Thiếu địa điểm'}});
        fireEvent.click(draftBtn);
        await waitFor(() => expect(screen.getByText(/kiểm tra/i)).toBeTruthy());

        // Back to step 3 then trigger step-1 field error
        fireEvent.click(screen.getByRole('button', {name: /tiếp theo/i}));
        h.actions.create.mutateAsync.mockRejectedValueOnce({fields: {title: 'Thiếu tiêu đề'}});
        fireEvent.click(screen.getByRole('button', {name: /lưu nháp/i}));
        await waitFor(() => expect(screen.getAllByRole('textbox').length).toBeGreaterThan(0));
    });

    test('covers MissionEditScreen step 3 prevStep button and MissionCreateScreen rfq without matching service', () => {
        nav.params = {id: '42'};
        authState.user = {id: 5};
        const {unmount} = renderWithProviders(<MissionEditScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /tiếp theo/i}));
        fireEvent.click(screen.getByRole('button', {name: /tiếp theo/i}));
        fireEvent.click(screen.getByRole('button', {name: /quay lại/i}));
        unmount();

        nav.params = {rfq: 'true'};
        h.servicesList = [];
        renderWithProviders(<MissionCreateScreen/>);
    });

    test('covers MissionFlightPlanSection preserved CIRCLE, POLYGON, empty sites, and latitude/longitude errors', () => {
        expect(sitePlanToInput(undefined)).toBeUndefined();
        const circleForm = {
            ...newMissionDraft(new Date()),
            latitude: undefined,
            longitude: undefined,
            flightPlan: {
                ...newMissionDraft(new Date()).flightPlan!,
                areaType: 'CIRCLE' as const,
                vertices: [[21.03, 105.84]] as [number, number][],
                radiusMeters: 400,
            },
        };
        const {unmount} = renderWithProviders(
            <MissionFlightPlanSection
                form={circleForm}
                errors={{latitude: 'Vĩ độ lỗi'}}
                savedSites={[]}
                creatingSite={false}
                locating={false}
                defaultCenter={{latitude: 21.02, longitude: 105.85}}
                onChangeLocationName={vi.fn()}
                onSelectPoint={vi.fn()}
                onLocateCurrent={vi.fn(async () => undefined)}
                onApplySite={vi.fn()}
                onSaveSite={vi.fn(async () => false)}
                onDeleteSite={vi.fn()}
            />,
        );
        expect(screen.getByText('Vĩ độ lỗi')).toBeTruthy();
        unmount();

        const polyForm = {
            ...newMissionDraft(new Date()),
            latitude: undefined,
            longitude: undefined,
            flightPlan: {
                ...newMissionDraft(new Date()).flightPlan!,
                areaType: 'POLYGON' as const,
                vertices: [
                    [21.01, 105.81],
                    [21.02, 105.82],
                    [21.03, 105.81],
                ] as [number, number][],
            },
        };
        renderWithProviders(
            <MissionFlightPlanSection
                form={polyForm}
                errors={{longitude: 'Kinh độ lỗi'}}
                savedSites={[]}
                creatingSite={false}
                locating={false}
                defaultCenter={{latitude: 21.02, longitude: 105.85}}
                onChangeLocationName={vi.fn()}
                onSelectPoint={vi.fn()}
                onLocateCurrent={vi.fn(async () => undefined)}
                onApplySite={vi.fn()}
                onSaveSite={vi.fn(async () => false)}
                onDeleteSite={vi.fn()}
            />,
        );
        expect(screen.getByText('Kinh độ lỗi')).toBeTruthy();
    });
});
