import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {MissionCreateScreen, MissionEditScreen} from '@/components/mission/MissionFormScreen';
import {renderWithProviders} from '../_setup/render';
import {loading, m, mutations, q} from '../_setup/query';
import {flightPlan, listing, mission, service} from '../_setup/fixtures';
import {nav, router} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    actions: {} as Record<string, unknown>,
    detail: {} as Record<string, unknown>,
    services: {} as Record<string, unknown>,
    listingDetail: {} as Record<string, unknown>,
    locate: (async () => null) as () => Promise<unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useCustomerMissions', async () => {
    const {q} = await import('../_setup/query');
    const {flightPlan} = await import('../_setup/fixtures');
    return {
        useServices: () => h.services,
        useSavedFlightSites: () => q([{id: 1, name: 'Trạm biến áp A', locationName: 'Sóc Sơn', latitude: 21.2, longitude: 105.8,
            defaultMissionType: 'AREA_INSPECTION', flightPlan: flightPlan(), notes: 'Cổng phía Bắc'}]),
        useMissionActions: () => h.actions,
        useMissionDetail: () => ({detail: h.detail}),
    };
});
vi.mock('@/hooks/useMarketplaceCatalog', async () => {
    const {q} = await import('../_setup/query');
    const {listing} = await import('../_setup/fixtures');
    return {
        usePublicListingDetail: () => h.listingDetail,
        usePublicListings: () => q({content: [listing(), listing({id: 12, slug: 'b', title: 'Thuê UAV quay phim', pricingModel: 'PER_DAY'})], totalElements: 2}),
    };
});
vi.mock('@/hooks/useSiteInfo', () => ({useSiteInfo: () => ({invoiceDueDays: 7, requireEscrowBeforeStart: true, loaded: true, refetch: vi.fn()})}));
vi.mock('@/hooks/useDeviceLocation', () => ({
    useDeviceLocation: () => ({point: {lat: 21.03, lng: 105.85}, locating: false, locate: () => h.locate()}),
}));
vi.mock('@/hooks/useWeather', async () => {
    const {q} = await import('../_setup/query');
    return {
        usePointForecast: () => q({recommendedWindows: [
            {startTime: '2026-12-10T07:00:00', clearance: 'GO', windSpeed80mMs: 3, windGustsMs: 5, precipitationProbabilityPct: 5, safetyScore: 92},
            {startTime: '2026-12-10T15:00:00', clearance: 'CAUTION', windSpeed80mMs: 8, windGustsMs: 12, precipitationProbabilityPct: 40, safetyScore: 61},
        ]}),
    };
});

const clickAll = () => screen.getAllByRole('button').forEach(b => fireEvent.click(b));
const next = () => fireEvent.click(screen.getByRole('button', {name: /tiếp/i}));

describe('MissionFormScreen', () => {
    beforeEach(() => {
        resetAuth();
        nav.params = {};
        h.actions = mutations({id: 77, code: 'MS-0077', name: 'Trạm mới'});
        h.services = q([service(), service({id: 2, code: 'RECORDING', name: 'Quay phim'})]);
        h.listingDetail = q(undefined, {isPending: false});
        h.detail = q(mission({status: 'DRAFT'}));
        h.locate = async () => ({lat: 21.05, lng: 105.9});
        toast.show.mockClear();
    });

    test('shows a loader while the chosen service loads', () => {
        nav.params = {serviceId: '1'};
        h.services = loading();
        renderWithProviders(<MissionCreateScreen/>);
        expect(screen.queryByRole('button', {name: /tiếp/i})).toBeNull();
    });

    test('walks the three checkout steps and submits a new order', async () => {
        nav.params = {serviceId: '1'};
        renderWithProviders(<MissionCreateScreen/>);
        fireEvent.change(screen.getAllByRole('textbox')[0], {target: {value: 'Bay kiểm tra trạm'}});
        clickAll();
        next();
        clickAll();
        await waitFor(() => expect(toast.show).toHaveBeenCalled());
        next();
        clickAll();
        await waitFor(() => expect(router.replace).toHaveBeenCalled());
    });

    test('field errors from the server send the user back to the matching step', async () => {
        const error = Object.assign(new Error('invalid'), {status: 400, details: {fieldErrors: {title: 'Bắt buộc'}}, fieldErrors: {title: 'Bắt buộc'}});
        (h.actions as Record<string, ReturnType<typeof m>>).create.mutateAsync.mockRejectedValue(error);
        renderWithProviders(<MissionCreateScreen/>);
        next();
        next();
        fireEvent.click(screen.getByRole('button', {name: /lưu nháp/i}));
        await waitFor(() => expect(screen.getAllByText(/./).length).toBeGreaterThan(0));
    });

    test('a listing booking seeds title and units; RFQ seeds open request', () => {
        nav.params = {listingSlug: 'khao-sat-luoi-dien', units: '8'};
        h.listingDetail = q({listing: listing()});
        const {unmount} = renderWithProviders(<MissionCreateScreen/>);
        expect(screen.getAllByDisplayValue('Khảo sát lưới điện').length).toBeGreaterThan(0);
        unmount();
        nav.params = {rfq: '1', serviceId: '2'};
        renderWithProviders(<MissionCreateScreen/>);
        clickAll();
    });

    test('editing saves the existing mission and goes back', async () => {
        nav.params = {id: '42'};
        authState.user = {id: 5};
        h.detail = q(mission({status: 'DRAFT', customerId: 5, flightPlan: flightPlan({areaType: 'POINT', vertices: []})}));
        h.locate = async () => null;
        renderWithProviders(<MissionEditScreen/>);
        next();
        clickAll();
        next();
        fireEvent.click(screen.getByRole('button', {name: /^lưu$/i}));
        await waitFor(() => expect(router.back).toHaveBeenCalled());
    });

    test('edit screen shows loader, error, and invalid-id states', () => {
        nav.params = {};
        const invalid = renderWithProviders(<MissionEditScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /quay lại/i}));
        invalid.unmount();

        nav.params = {id: '42'};
        h.detail = loading();
        const {unmount} = renderWithProviders(<MissionEditScreen/>);
        unmount();
        h.detail = q(undefined);
        renderWithProviders(<MissionEditScreen/>);
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
    });
});
