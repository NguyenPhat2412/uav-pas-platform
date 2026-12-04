// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {SmartDispatchCard} from '@/components/mission/operations/SmartDispatchCard';
import type {Mission} from '@/types/mission.types';

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1},
        permissionsReady: true,
        can: () => true,
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
    }),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function renderCard(mission: Mission, canWriteDispatch: boolean, onAutoAssign = vi.fn().mockResolvedValue(undefined)) {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
    return render(
        <QueryClientProvider client={qc}>
            <SmartDispatchCard
                mission={mission}
                canWriteDispatch={canWriteDispatch}
                onAutoAssign={onAutoAssign}
            />
        </QueryClientProvider>,
    );
}

describe('components/mission/operations/SmartDispatchCard', () => {
    beforeEach(() => {
        vi.stubGlobal('fetch', vi.fn(async () => json({
            canAutoAssign: true,
            recommendedStationId: 10,
            recommendedUavId: 20,
            recommendedOperatorId: 30,
            recommendedEquipmentId: null,
            stations: [{id: 10, name: 'Trạm Sơn Trà', code: 'ST-DN', distanceKm: 4.5, score: 95, eligible: true}],
            uavs: [{id: 20, serialNumber: 'M350-01', model: 'Matrice 350', batteryPct: 92, daysSinceMaintenance: 3, score: 91, eligible: true}],
            operators: [{id: 30, fullName: 'Nguyễn Phi Công', sameDayMissionCount: 1, completedMissionCount: 18, averageRating: 4.9, score: 89, eligible: true}],
            equipment: [],
        })));
    });

    afterEach(cleanup);

    it('renders nothing outside CONFIRMED or RESOURCE_RESERVED phases', () => {
        const {container} = renderCard({id: 5, status: 'COMPLETED'} as Mission, true);
        expect(container.innerHTML).toBe('');
    });

    it('displays recommended station, UAV, operator, empty equipment fallback, and runs autoAssign when permitted', async () => {
        const onAutoAssign = vi.fn().mockResolvedValue(undefined);
        renderCard({id: 5, status: 'CONFIRMED'} as Mission, true, onAutoAssign);

        await waitFor(() => expect(screen.getByText('Trạm Sơn Trà')).toBeTruthy());
        expect(screen.getByText('M350-01 · Matrice 350')).toBeTruthy();
        expect(screen.getByText('Nguyễn Phi Công')).toBeTruthy();
        expect(screen.getByText('capabilities.smartDispatch.noCandidate')).toBeTruthy();

        const btn = screen.getByRole('button', {name: /capabilities\.smartDispatch\.autoAssign/});
        fireEvent.click(btn);
        await waitFor(() => expect(onAutoAssign).toHaveBeenCalledTimes(1));
    });

    it('hides auto-assign button when user lacks dispatch write permission', async () => {
        renderCard({id: 5, status: 'RESOURCE_RESERVED'} as Mission, false);
        await waitFor(() => expect(screen.getByText('Trạm Sơn Trà')).toBeTruthy());
        expect(screen.queryByRole('button', {name: /capabilities\.smartDispatch\.autoAssign/})).toBeNull();
    });
});
