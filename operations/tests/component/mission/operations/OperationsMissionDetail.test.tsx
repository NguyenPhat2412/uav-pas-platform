// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import MissionDetailPage from '@/components/mission/operations/OperationsMissionDetail';

const push = vi.fn();
const replace = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

const authState = {
    user: {id: 1, fullName: 'Dispatcher'} as { id: number; fullName: string } | null,
    isAuthenticated: true,
    isLoading: false,
    permissionsReady: true,
    perms: new Set<string>([
        'MISSION_VIEW',
        'MISSION_VIEW_ALL',
        'MISSION_CONFIRM',
        'MISSION_STATUS_UPDATE',
        'MISSION_ASSIGN_STATION',
        'MISSION_ASSIGN_UAV',
        'MISSION_ASSIGN_OPERATOR',
        'MISSION_RESERVE_EQUIPMENT',
        'MISSION_TIMELINE_VIEW',
        'MISSION_MEDIA_VIEW',
        'MISSION_MEDIA_UPLOAD',
        'MEDIA_VIEW',
        'STATION_VIEW',
        'UAV_VIEW',
        'UAV_UPDATE',
        'INVENTORY_VIEW',
        'USER_VIEW',
    ]),
};

vi.mock('next/navigation', () => ({
    useParams: () => ({id: 'bay-khao-sat-42'}),
    useRouter: () => ({push, replace}),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        isAuthenticated: authState.isAuthenticated,
        isLoading: authState.isLoading,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.perms.has(code),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
        formatDate: (iso: string) => iso,
        formatDateTime: (iso: string) => iso,
    }),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...args: unknown[]) => toastSuccess(...args),
        error: (...args: unknown[]) => toastError(...args),
    },
}));

vi.mock('@/components/layout/OperationsPage', () => ({
    OperationsPage: ({activeResource, children}: { activeResource: string; children: ReactNode }) => (
        <div data-testid="operations-page" data-active-resource={activeResource}>{children}</div>
    ),
}));

vi.mock('@/components/mission/MissionInspectionReportCard', () => ({
    MissionInspectionReportCard: () => <div data-testid="inspection-report" />,
}));

vi.mock('@/components/mission/customer/MissionHandoverReviewCard', () => ({
    MissionHandoverReviewCard: () => <div data-testid="handover-review" />,
}));

vi.mock('@/components/weather/PreflightWeatherCard', () => ({
    PreflightWeatherCard: () => <div data-testid="weather-card" />,
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

const sampleMission = {
    id: 42,
    code: 'MS-042',
    title: 'Khảo sát khu công nghiệp',
    missionType: 'AREA_INSPECTION',
    status: 'CONFIRMED',
    customerId: 99,
    operatorId: 1,
    latitude: 16.05,
    longitude: 108.2,
    locationName: 'Đà Nẵng',
    requestedDate: '2026-06-15',
    startTime: '2026-06-15T08:00:00Z',
    expectedEndTime: '2026-06-15T10:00:00Z',
    permit: {status: 'VERIFIED', permitRequired: true, permitNumber: 'GP-1'},
};

function renderPage() {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    return render(
        <QueryClientProvider client={qc}>
            <MissionDetailPage />
        </QueryClientProvider>,
    );
}

describe('components/mission/operations/OperationsMissionDetail', () => {
    beforeEach(() => {
        push.mockReset();
        replace.mockReset();
        toastSuccess.mockReset();
        toastError.mockReset();
        authState.isAuthenticated = true;
        authState.isLoading = false;
        authState.permissionsReady = true;
        Element.prototype.scrollIntoView = vi.fn();
    });

    afterEach(cleanup);

    it('shows loader while unauthenticated (auth redirect handled by OperationsPortalFrame)', () => {
        authState.isAuthenticated = false;
        renderPage();
        expect(screen.getByText('opsMissions.detail.loading')).toBeTruthy();
        expect(replace).not.toHaveBeenCalled();
    });

    it('shows load error alert when dispatch-resources fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Not found'}, 404)));
        renderPage();
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('opsMissions.detail.errors.loadFailed'));
    });

    it('loads mission detail, executes autoAssign, handles action failure, and rehearses mission', async () => {
        let failAutoAssign = false;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            if (url.includes('/dispatch-resources')) {
                return json({
                    mission: sampleMission,
                    station: null,
                    uav: null,
                    operator: null,
                    reservations: [],
                });
            }
            if (url.includes('/dispatch-candidates')) {
                return json({
                    canAutoAssign: true,
                    recommendedStationId: 1,
                    recommendedUavId: 2,
                    recommendedOperatorId: 3,
                    recommendedEquipmentId: null,
                    stations: [{id: 1, name: 'Trạm A', code: 'ST-A', score: 95, eligible: true}],
                    uavs: [{id: 2, serialNumber: 'U-2', model: 'M350', score: 90, eligible: true}],
                    operators: [{id: 3, fullName: 'Pilot A', sameDayMissionCount: 0, completedMissionCount: 5, score: 88, eligible: true}],
                    equipment: [],
                });
            }
            if (url.includes('/auto-assign') && init.method === 'POST') {
                if (failAutoAssign) return json({code: 'MISSION_WEATHER_UNSAFE', message: 'Wind too strong'}, 409);
                return json({...sampleMission, status: 'RESOURCE_RESERVED'});
            }
            if (url.includes('/rehearse-mission')) {
                return json({uavId: 2, missionCode: 'MS-042'});
            }
            if (url.includes('/preflight')) return json({completed: false});
            if (url.includes('/timeline')) return json([{id: 1, eventType: 'CONFIRMED', createdAt: '2026-06-15T07:00:00Z'}]);
            if (url.includes('/media')) return json([]);
            if (url.includes('/airspace')) return json([]);
            if (url.includes('/weather')) return json({verdict: 'GO'});
            if (url.includes('/stations')) return json({content: [{id: 1, name: 'Trạm A', status: 'ACTIVE'}], last: true});
            if (url.includes('/uavs')) return json({content: [{id: 2, serialNumber: 'U-2', model: 'M350', status: 'AVAILABLE'}], last: true});
            if (url.includes('/equipment')) return json({content: [], last: true});
            if (url.includes('/operators')) return json({content: [{id: 3, fullName: 'Pilot A'}], last: true});
            return json({});
        }));

        renderPage();

        await waitFor(() => expect(screen.getByText('Khảo sát khu công nghiệp')).toBeTruthy());
        expect(screen.getByTestId('operations-page').getAttribute('data-active-resource')).toBe('assigned-missions');
        expect(screen.getByTestId('weather-card')).toBeTruthy();

        // Trigger autoAssign failure -> inline error banner with mapped apiErrors key
        failAutoAssign = true;
        const autoBtn = await screen.findByRole('button', {name: /capabilities\.smartDispatch\.autoAssign/});
        fireEvent.click(autoBtn);
        await waitFor(() => expect(screen.getByText('opsMissions.apiErrors.MISSION_WEATHER_UNSAFE')).toBeTruthy());

        // Trigger autoAssign success -> clears error banner
        failAutoAssign = false;
        fireEvent.click(autoBtn);
        await waitFor(() => expect(screen.queryByText('opsMissions.apiErrors.MISSION_WEATHER_UNSAFE')).toBeNull());

        // Trigger rehearse mission -> navigates to simulation
        const rehearseBtn = screen.getByRole('button', {name: /simulation\.rehearse/i}) as HTMLButtonElement;
        await waitFor(() => expect(rehearseBtn.disabled).toBe(false));
        fireEvent.click(rehearseBtn);
        await waitFor(() => {
            expect(toastSuccess).toHaveBeenCalled();
            expect(push).toHaveBeenCalledWith('/operations/simulation?missionId=42&uavId=2');
        });
    });
});
