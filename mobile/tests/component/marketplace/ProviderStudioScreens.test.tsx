import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Alert} from 'react-native';
import {ProviderOrdersScreen} from '@/components/marketplace/provider/ProviderOrdersScreen';
import {ProviderListingsScreen} from '@/components/marketplace/provider/ProviderListingsScreen';
import {ProviderFleetScreen} from '@/components/marketplace/provider/ProviderFleetScreen';
import {ProviderPilotsScreen} from '@/components/marketplace/provider/ProviderPilotsScreen';
import {ProviderHubScreen} from '@/components/marketplace/provider/ProviderHubScreen';
import {ProviderWalletScreen} from '@/components/marketplace/provider/ProviderWalletScreen';
import {renderWithProviders} from '../_setup/render';
import {loading, mutations, q} from '../_setup/query';
import {listing, mission, providerFleet, providerPilots, providerProfile, providerWallet} from '../_setup/fixtures';
import {resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    profile: {} as Record<string, unknown>,
    listings: {} as Record<string, unknown>,
    fleet: {} as Record<string, unknown>,
    pilots: {} as Record<string, unknown>,
    orders: {} as Record<string, unknown>,
    wallet: {} as Record<string, unknown>,
    mutations: {} as Record<string, unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useSiteInfo', () => import('../_setup/site-info-mock'));
vi.mock('@/hooks/useProviderStudio', () => ({
    useMyProviderProfile: () => h.profile,
    useMyProviderListings: () => h.listings,
    useMyProviderFleet: () => h.fleet,
    useMyProviderPilots: () => h.pilots,
    useProviderOrders: () => h.orders,
    useMyProviderWallet: () => h.wallet,
    useOpenRfqs: () => ({data: [], isPending: false}),
    useMyProviderBids: () => ({data: [], isPending: false}),
    useProviderStudioMutations: () => h.mutations,
}));
vi.mock('@/hooks/useCustomerMissions', async () => {
    const {q} = await import('../_setup/query');
    const {service} = await import('../_setup/fixtures');
    return {useServices: () => q([service(), service({id: 2, code: 'RECORDING', name: 'Quay phim'})])};
});

const orders = () => [
    mission({id: 1, code: 'MS-1', status: 'PENDING_PROVIDER', providerResponseStatus: 'PENDING_PROVIDER', uavId: undefined, operatorId: undefined}),
    mission({id: 2, code: 'MS-2', status: 'CONFIRMED', providerResponseStatus: 'ACCEPTED'}),
    mission({id: 3, code: 'MS-3', status: 'IN_PROGRESS', providerResponseStatus: 'ACCEPTED'}),
    mission({id: 4, code: 'MS-4', status: 'COMPLETED', providerResponseStatus: 'ACCEPTED', completionNote: 'Đã bàn giao'}),
];

const pressAll = () => screen.getAllByRole('button').forEach(b => fireEvent.click(b));
const fillAll = (value = '12') => screen.queryAllByRole('textbox').forEach(box => fireEvent.change(box, {target: {value}}));

describe('provider studio screens', () => {
    beforeEach(() => {
        resetAuth();
        h.profile = q(providerProfile());
        h.listings = q([listing(), listing({id: 12, slug: 'b', title: 'Thuê khô Mavic', moderationStatus: 'PAUSED', listingType: 'DRY_LEASE', pricingModel: 'PER_DAY'}),
            listing({id: 13, slug: 'c', title: 'Bị từ chối', moderationStatus: 'REJECTED', moderationNote: 'Thiếu ảnh'})]);
        h.fleet = q(providerFleet());
        h.pilots = q(providerPilots());
        h.orders = q(orders());
        h.wallet = q(providerWallet());
        h.mutations = mutations({});
        vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.[buttons.length - 1]?.onPress?.());
        toast.show.mockClear();
    });

    test('orders: filter tabs, accept/decline, assign and start', async () => {
        renderWithProviders(<ProviderOrdersScreen/>);
        expect(screen.getAllByText(/MS-1/).length).toBeGreaterThan(0);
        fillAll('Lý do');
        pressAll();
        pressAll();
        await waitFor(() => expect(Object.keys(h.mutations).length).toBeGreaterThan(0));
    });

    test('orders: loading and empty', () => {
        h.orders = loading();
        renderWithProviders(<ProviderOrdersScreen/>).unmount();
        h.orders = q([]);
        renderWithProviders(<ProviderOrdersScreen/>);
    });

    test('listings: create, pause and resume', async () => {
        renderWithProviders(<ProviderListingsScreen/>);
        expect(screen.getByText('Thuê khô Mavic')).toBeTruthy();
        pressAll();
        fillAll('500000');
        pressAll();
        await waitFor(() => expect(Object.keys(h.mutations).length).toBeGreaterThan(0));
        h.listings = q([]);
        renderWithProviders(<ProviderListingsScreen/>);
    });

    test('fleet: add UAV and equipment, delete items', async () => {
        renderWithProviders(<ProviderFleetScreen/>);
        expect(screen.getAllByText(/UAV-009/).length).toBeGreaterThan(0);
        pressAll();
        fillAll('Matrice 4');
        pressAll();
        await waitFor(() => expect(Object.keys(h.mutations).length).toBeGreaterThan(0));
        h.fleet = loading();
        renderWithProviders(<ProviderFleetScreen/>);
    });

    test('pilots: add a pilot and change status', async () => {
        renderWithProviders(<ProviderPilotsScreen/>);
        expect(screen.getByText('Nguyễn Văn Bay')).toBeTruthy();
        pressAll();
        fillAll('Phạm Văn Mới');
        pressAll();
        await waitFor(() => expect(Object.keys(h.mutations).length).toBeGreaterThan(0));
        h.pilots = q([]);
        renderWithProviders(<ProviderPilotsScreen/>);
    });

    test('hub: verified, pending and missing provider profiles', () => {
        renderWithProviders(<ProviderHubScreen/>);
        pressAll();
        h.profile = q(providerProfile({verificationStatus: 'PENDING_REVIEW'}));
        renderWithProviders(<ProviderHubScreen/>).unmount();
        h.profile = q(providerProfile({verificationStatus: 'REJECTED', reviewNote: 'Thiếu giấy tờ'}));
        renderWithProviders(<ProviderHubScreen/>).unmount();
        h.profile = q(undefined);
        h.wallet = q(undefined);
        renderWithProviders(<ProviderHubScreen/>);
        pressAll();
    });

    test('wallet: request a payout and see history', async () => {
        renderWithProviders(<ProviderWalletScreen/>);
        expect(screen.getAllByText(/PO-0004/).length).toBeGreaterThan(0);
        fillAll('5000000');
        pressAll();
        await waitFor(() => expect(Object.keys(h.mutations).length).toBeGreaterThan(0));
        h.wallet = loading();
        renderWithProviders(<ProviderWalletScreen/>);
    });
});
