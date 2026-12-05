// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {PilotTodayWorkspace} from '@/components/mission/operations/PilotTodayWorkspace';
import type {Mission} from '@/types/mission.types';

const push = vi.fn();

vi.mock('next/navigation', () => ({
    useRouter: () => ({push}),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 7},
        permissionsReady: true,
        can: () => true,
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
    }),
}));

vi.mock('@/components/mission/operations/MissionPreflightCard', () => ({
    MissionPreflightCard: ({mission}: { mission: Mission }) => (
        <div data-testid={`preflight-${mission.id}`}>Preflight #{mission.id}</div>
    ),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

const sampleMissions: Mission[] = [
    {
        id: 101,
        code: 'M-101',
        title: 'Khảo sát điện mặt trời',
        locationName: 'Ninh Thuận',
        requestedDate: '2026-06-15',
        status: 'READY',
        operatorId: 7,
        uavId: 12,
        providerId: null,
    } as unknown as Mission,
    {
        id: 102,
        code: 'M-102',
        title: 'Bay giao hàng thử nghiệm',
        locationName: 'Đà Nẵng',
        requestedDate: '2026-06-15',
        status: 'IN_PROGRESS',
        operatorId: 7,
        uavId: 15,
        providerId: 88,
    } as unknown as Mission,
    {
        id: 103,
        code: 'M-103',
        title: 'Nhiệm vụ của người khác',
        locationName: 'Huế',
        requestedDate: '2026-06-15',
        status: 'READY',
        operatorId: 99,
    } as unknown as Mission,
];

function renderWorkspace(props: Partial<Parameters<typeof PilotTodayWorkspace>[0]> = {}) {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    const onRefresh = props.onRefresh ?? vi.fn();
    return {
        onRefresh,
        ...render(
            <QueryClientProvider client={qc}>
                <PilotTodayWorkspace
                    missions={props.missions ?? sampleMissions}
                    loading={props.loading ?? false}
                    error={props.error ?? null}
                    onRefresh={onRefresh}
                />
            </QueryClientProvider>,
        ),
    };
}

describe('components/mission/operations/PilotTodayWorkspace', () => {
    beforeEach(() => {
        push.mockReset();
    });

    afterEach(cleanup);

    it('renders loading skeleton and empty state cleanly', () => {
        renderWorkspace({missions: [], loading: true});
        expect(screen.getByRole('status')).toBeTruthy();

        cleanup();
        renderWorkspace({missions: [], loading: false});
        expect(screen.getByText('opsMarketplace.pilotToday.empty')).toBeTruthy();
    });

    it('filters to own missions, toggles preflight, starts simulation, and navigates on success', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({id: 101, status: 'IN_PROGRESS'})));
        const {onRefresh} = renderWorkspace();

        // Should only show operator 7's ACTIVE mission (101), not operator 99's (103)
        expect(screen.getByText('Khảo sát điện mặt trời')).toBeTruthy();
        expect(screen.queryByText('Nhiệm vụ của người khác')).toBeNull();

        // Toggle preflight card
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.pilotToday\.preflightToggle/}));
        expect(screen.getByTestId('preflight-101')).toBeTruthy();

        // Start simulation
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.pilotToday\.startSimulation/}));
        await waitFor(() => {
            expect(onRefresh).toHaveBeenCalledTimes(1);
            expect(push).toHaveBeenCalledWith('/operations/simulation?missionId=101&uavId=12');
        });
    });

    it('validates completion note, uploads deliverable, completes in-flight marketplace mission, and reports errors', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/upload-url')) return json({mediaId: 55, url: 'https://r2.test/out/55'});
            if (url === 'https://r2.test/out/55') return new Response(null, {status: 200});
            return json({id: 102, status: 'COMPLETED'});
        }));

        const {onRefresh, container} = renderWorkspace();

        // Switch to IN_FLIGHT tab
        fireEvent.click(screen.getByRole('tab', {name: /opsMarketplace\.pilotToday\.tabs\.IN_FLIGHT/}));
        expect(screen.getByText('Bay giao hàng thử nghiệm')).toBeTruthy();

        // Submit without handover note -> inline validation error
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.pilotToday\.submitComplete/}));
        expect(screen.getByRole('alert').textContent).toContain('opsMissions.errors.completionRequired');

        // Upload deliverable
        const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
        fireEvent.change(fileInput, {
            target: {files: [new File(['img'], 'map.tif', {type: 'image/tiff'})]},
        });
        await waitFor(() => expect(screen.getByText(/map\.tif/)).toBeTruthy());

        // Enter handover note and complete
        const noteInput = screen.getByPlaceholderText('opsMarketplace.pilotToday.handoverPlaceholder');
        fireEvent.change(noteInput, {target: {value: 'Hoàn thành bàn giao đủ dữ liệu'}});
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.pilotToday\.submitComplete/}));

        await waitFor(() => expect(onRefresh).toHaveBeenCalledTimes(1));
    });
});
