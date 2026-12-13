// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, render, screen} from '@testing-library/react';

const replaceMock = vi.fn();
vi.mock('next/navigation', () => ({
    useRouter: () => ({replace: replaceMock}),
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode; [k: string]: unknown}) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string) => k,
        formatNumber: (n: number) => String(n),
    }),
}));

vi.mock('@/components/layout/AppShell', () => ({
    AppShell: ({children}: {children: React.ReactNode}) => <div data-testid="app-shell">{children}</div>,
}));

const state = {
    auth: {user: {id: 1} as unknown, isAuthenticated: true, isLoading: false, can: () => true},
    overview: {summary: undefined as {availableUavs?: number} | undefined, missions: undefined as {totalMissions?: number; inProgressMissions?: number; pendingMissions?: number} | undefined, error: false},
    fleet: {data: undefined as {uavs: Array<{status: string}>} | undefined},
    orders: {data: undefined as Array<{status: string; requestedDate?: string | null}> | undefined},
    uavs: {data: undefined as Array<{status: string}> | undefined},
    telemetry: {data: undefined as Array<{stale: boolean; batteryPct?: number | null}> | undefined},
};

vi.mock('@/providers/AuthContext', () => ({useAuth: () => state.auth}));
vi.mock('@/hooks/useOperationsOverview', () => ({useOperationsOverview: () => state.overview}));
vi.mock('@/hooks/useMarketplace', () => ({
    useMyProviderFleet: () => state.fleet,
    useProviderOrders: () => state.orders,
}));
vi.mock('@/hooks/useCollection', () => ({useCollection: () => state.uavs}));
vi.mock('@/hooks/useTelemetry', () => ({useFleetTelemetry: () => state.telemetry}));

import HomePage from '@/components/dashboard/OperationsOverviewPanel';

describe('OperationsOverviewPanel branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.auth = {user: {id: 1}, isAuthenticated: true, isLoading: false, can: () => true};
        state.overview = {summary: undefined, missions: undefined, error: false};
        state.fleet = {data: undefined};
        state.orders = {data: undefined};
        state.uavs = {data: undefined};
        state.telemetry = {data: undefined};
    });

    afterEach(() => cleanup());

    it('covers internal UAV/mission fallbacks when provider lists are empty and stale telemetry fix with null battery', () => {
        state.uavs = {data: [{status: 'AVAILABLE'}, {status: 'IN_USE'}, {status: 'IN_USE'}]};
        state.telemetry = {data: [{stale: true, batteryPct: null}]};
        state.overview = {summary: undefined, missions: undefined, error: true};

        render(<HomePage />);
        expect(screen.getByText('opsMissions.overview.partialError')).toBeTruthy();
        expect(screen.getByText(/opsMarketplace\.home\.signalChecking/)).toBeTruthy();
        expect(screen.getByText(/—%/)).toBeTruthy();
    });

    it('covers populated provider orders (today & non-today), provider fleet UAVs, and fresh telemetry fix', () => {
        const today = new Date().toISOString().slice(0, 10);
        state.orders = {
            data: [
                {status: 'PENDING_CONFIRMATION', requestedDate: `${today}T08:00:00Z`},
                {status: 'IN_PROGRESS', requestedDate: null},
            ],
        };
        state.fleet = {data: {uavs: [{status: 'AVAILABLE'}, {status: 'MAINTENANCE'}]}};
        state.telemetry = {data: [{stale: false, batteryPct: 88}]};

        const {rerender} = render(<HomePage />);
        expect(screen.getByText(/88%/)).toBeTruthy();
        expect(screen.getByText(/opsMarketplace\.home\.signalStable/)).toBeTruthy();

        // Provider orders none matching today -> falls back to providerOrders.length
        state.orders = {data: [{status: 'COMPLETED', requestedDate: '2020-01-01'}]};
        state.telemetry = {data: []};
        rerender(<HomePage />);
        expect(screen.getByText('opsMarketplace.home.noActiveFlight')).toBeTruthy();
    });
});
