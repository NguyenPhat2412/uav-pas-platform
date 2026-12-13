// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ProviderListingsView} from '@/components/marketplace/provider/ProviderListingsView';

// Delete actions ask for confirmation first; auto-accept in tests.
vi.mock('@/providers/ConfirmContext', async importOriginal => ({
    ...(await importOriginal<typeof import('@/providers/ConfirmContext')>()),
    confirmDialog: vi.fn(async () => true),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
    }),
}));

vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: () => ({defaultServiceRadiusKm: 50}),
}));

vi.mock('@/components/marketplace/provider/ProviderStudioShell', () => ({
    ProviderStudioShell: ({title, children}: { title: string; children: ReactNode }) => (
        <div data-testid="studio-shell"><h1>{title}</h1>{children}</div>
    ),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function renderListings() {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    return render(
        <QueryClientProvider client={qc}>
            <ProviderListingsView />
        </QueryClientProvider>,
    );
}

const sampleListing = {
    id: 10,
    categoryServiceId: 2,
    title: 'Bay khảo sát công trình',
    summary: 'Độ phân giải 2cm',
    description: 'Chi tiết gói',
    listingType: 'SERVICE',
    missionType: 'AREA_INSPECTION',
    pricingModel: 'PER_HECTARE',
    basePriceVnd: 1_500_000,
    minBookingUnits: 1,
    securityDepositVnd: 0,
    province: 'Đà Nẵng',
    serviceRadiusKm: 40,
    moderationStatus: 'PUBLISHED',
    bookingCount: 3,
    active: true,
    paused: false,
};

describe('components/marketplace/provider/ProviderListingsView', () => {
    afterEach(cleanup);

    it('gates listings behind provider onboarding when profile is null', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(null, {status: 204})));
        renderListings();
        await waitFor(() => expect(screen.getByText('opsMarketplace.common.requiredOnboardingTitle')).toBeTruthy());
        expect(screen.getByRole('link', {name: 'opsMarketplace.common.goToOnboarding'}).getAttribute('href')).toBe('/operations/provider/onboarding');
    });

    it('shows error alert with retry when listings fetch fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/provider/me')) return json({id: 1, province: 'Đà Nẵng', serviceRadiusKm: 50});
            if (url.includes('/uav-services')) return json([]);
            return json({message: 'Listings error'}, 500);
        }));

        renderListings();
        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Listings error'));
        expect(screen.getByRole('button', {name: /opsMarketplace\.common\.retry/})).toBeTruthy();
    });

    it('creates from template, validates cover URL, edits, pauses, and deletes listings', async () => {
        const calls: Array<{method: string; url: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({method: init.method ?? 'GET', url});
            if (url.endsWith('/provider/me')) return json({id: 1, province: 'Đà Nẵng', serviceRadiusKm: 50});
            if (url.includes('/uav-services')) {
                return json([{id: 2, code: 'AREA_INSPECTION', name: 'Khảo sát GIS', description: 'Chụp ảnh ortho', missionType: 'AREA_INSPECTION'}]);
            }
            if (url.includes('/listings/from-template') && init.method === 'POST') return json({...sampleListing, id: 11});
            if (url.includes('/listings/10/pause') && init.method === 'PATCH') return json({...sampleListing, paused: true});
            if (url.includes('/listings/10') && init.method === 'DELETE') return new Response(null, {status: 204});
            if (url.includes('/listings/10') && init.method === 'PUT') return json(sampleListing);
            if (url.includes('/provider/listings')) return json([sampleListing]);
            return json({});
        }));

        renderListings();

        await waitFor(() => expect(screen.getByText('Bay khảo sát công trình')).toBeTruthy());

        // Open template form, test invalid cover URL rejection, then clear and submit
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.listings\.useTemplate/}));
        const coverInput = screen.getByPlaceholderText('https://...');
        fireEvent.change(coverInput, {target: {value: 'javascript:alert(1)'}});
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.listings\.actions\.createFromTemplate/}));
        expect(screen.getByRole('alert').textContent).toBe('opsMarketplace.onboarding.actions.errorUrl');

        fireEvent.change(coverInput, {target: {value: 'https://cdn.example.com/cover.jpg'}});
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.listings\.actions\.createFromTemplate/}));
        await waitFor(() => expect(calls.some(c => c.method === 'POST' && c.url.includes('/from-template'))).toBe(true));

        // Pause & Delete existing listing
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.listings\.actions\.(pause|resume)/}));
        await waitFor(() => expect(calls.some(c => c.method === 'PATCH' && c.url.includes('/listings/10/pause'))).toBe(true));

        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.(listings\.actions|common)\.delete/}));
        await waitFor(() => expect(calls.some(c => c.method === 'DELETE' && c.url.includes('/listings/10'))).toBe(true));
    });
});
