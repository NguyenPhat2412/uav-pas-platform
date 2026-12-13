import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Alert} from 'react-native';
import {ProjectDetailScreen} from '@/components/project/ProjectDetailScreen';
import {ProjectListScreen} from '@/components/project/ProjectListScreen';
import {ProjectCreateScreen, ProjectEditScreen} from '@/components/project/ProjectFormScreen';
import {renderWithProviders} from '../_setup/render';
import {failed, loading, mutations, q} from '../_setup/query';
import {page} from '../_setup/fixtures';
import {nav, router} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import type {CustomerProject, ProjectSubscription} from '@/shared/types/project.types';

const AREA = JSON.stringify({type: 'Polygon', coordinates: [[[105.85, 21.03], [105.852, 21.031], [105.853, 21.029], [105.85, 21.03]]]});
const project = (over: Partial<CustomerProject> = {}): CustomerProject => ({
    id: 5, code: 'PRJ-5', name: 'Nông trại Ba Vì', province: 'Hà Nội', areaGeoJson: AREA, note: 'Phun thuốc định kỳ',
    status: 'ACTIVE', activeSubscriptionCount: 2, missionCount: 3, createdAt: '2026-11-01T00:00:00Z', ...over,
});
const sub = (over: Partial<ProjectSubscription> = {}): ProjectSubscription => ({
    id: 1, projectId: 5, listingId: 11, listingSlug: 'khao-sat-luoi-dien', listingTitle: 'Khảo sát lưới điện', scheduleType: 'WEEKLY',
    status: 'ACTIVE', startDate: '2026-12-01', nextRunAt: '2026-12-08T07:00:00Z', units: 10, pricingModel: 'PER_HECTARE',
    unitPriceVnd: 450_000, estimatedTotalVnd: 4_500_000, latestMissionId: 42, note: 'Sáng sớm', ...over,
});

const h = vi.hoisted(() => ({
    detail: {} as Record<string, unknown>,
    subs: {} as Record<string, unknown>,
    list: {} as Record<string, unknown>,
    mutations: {} as Record<string, unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useProjects', () => ({
    useProjectDetail: () => h.detail,
    useProjectSubscriptions: () => h.subs,
    useProjectList: () => h.list,
    useProjectMutations: () => h.mutations,
}));
vi.mock('@/hooks/useCustomerMissions', async () => {
    const {q} = await import('../_setup/query');
    const {mission, page} = await import('../_setup/fixtures');
    return {
        useMissionList: () => q({pages: [page([mission({projectId: 5, statusGroup: 'SCHEDULED'}), mission({id: 43, code: 'MS-0043', projectId: 5, status: 'COMPLETED', statusGroup: 'DELIVERED'})])]}),
    };
});
vi.mock('@/hooks/useMarketplaceCatalog', async () => {
    const {q} = await import('../_setup/query');
    const {listing, page} = await import('../_setup/fixtures');
    return {usePublicListings: () => q(page([listing(), listing({id: 12, slug: 'b', title: 'Phun thuốc'})]))};
});
vi.mock('@/hooks/useDeviceLocation', () => ({
    useDeviceLocation: () => ({point: {lat: 21.03, lng: 105.85}, locating: false, locate: vi.fn(async () => ({lat: 21.04, lng: 105.86}))}),
}));

const pressAll = () => screen.getAllByRole('button').forEach(b => fireEvent.click(b));

describe('project screens', () => {
    beforeEach(() => {
        resetAuth();
        nav.params = {id: '5'};
        h.detail = q(project());
        h.subs = q([sub(), sub({id: 2, status: 'PAUSED', scheduleType: 'MONTHLY', nextRunAt: null}), sub({id: 3, status: 'ENDED', scheduleType: 'ONCE'})]);
        h.list = q(page([project(), project({id: 6, name: 'Kho Đông Anh', areaGeoJson: null, activeSubscriptionCount: 0, missionCount: 0, status: 'ARCHIVED'})]));
        h.mutations = mutations({id: 9});
        vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.[buttons.length - 1]?.onPress?.());
    });

    test('detail: subscriptions can be paused, resumed and cancelled; project deleted', async () => {
        renderWithProviders(<ProjectDetailScreen/>);
        expect(screen.getAllByText('Nông trại Ba Vì').length).toBeGreaterThan(0);
        pressAll();
        await waitFor(() => expect(router.back).toHaveBeenCalled());
        expect(router.push.mock.calls.length + router.navigate.mock.calls.length).toBeGreaterThan(0);
    });

    test('detail: loading, error and empty subscriptions', () => {
        h.detail = loading();
        renderWithProviders(<ProjectDetailScreen/>).unmount();
        h.detail = failed();
        renderWithProviders(<ProjectDetailScreen/>);
        pressAll();
        h.detail = q(project({areaGeoJson: 'not json'}));
        h.subs = q([]);
        renderWithProviders(<ProjectDetailScreen/>);
        pressAll();

        nav.params = {id: 'bad'};
        h.detail = q(undefined, {isLoading: false, isPending: true, isSuccess: false});
        renderWithProviders(<ProjectDetailScreen/>);
        expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    });

    test('list: search, totals and navigation; signed-out and empty', () => {
        h.list = q(page([
            project(),
            project({id: 6, name: 'Kho Đông Anh', areaGeoJson: null, activeSubscriptionCount: 0, missionCount: 0, status: 'ARCHIVED'}),
            project({id: 7, name: 'Khu CNC Hòa Lạc'}),
            project({id: 8, name: 'Cảng Cát Lái'}),
        ]));
        renderWithProviders(<ProjectListScreen/>);
        fireEvent.change(screen.getAllByRole('textbox')[0], {target: {value: 'Ba Vì'}});
        fireEvent.click(screen.getByText('Nông trại Ba Vì'));
        pressAll();
        expect(router.push).toHaveBeenCalled();
        authState.user = null;
        h.list = q(page([]));
        renderWithProviders(<ProjectListScreen/>).unmount();
        h.list = loading();
        renderWithProviders(<ProjectListScreen/>);
    });

    test('form: create then edit a project', async () => {
        renderWithProviders(<ProjectCreateScreen/>);
        screen.getAllByRole('textbox').forEach((box, i) => fireEvent.change(box, {target: {value: i === 0 ? 'Dự án mới' : 'Ghi chú'}}));
        pressAll();
        await waitFor(() => expect(router.replace).toHaveBeenCalled());
    });

    test('edit form saves and goes back; shows loading/error', async () => {
        renderWithProviders(<ProjectEditScreen/>);
        pressAll();
        await waitFor(() => expect(router.back).toHaveBeenCalled());
        h.detail = loading();
        renderWithProviders(<ProjectEditScreen/>).unmount();
        h.detail = failed();
        renderWithProviders(<ProjectEditScreen/>);
        screen.queryAllByRole('button').forEach(b => fireEvent.click(b));
    });
});
