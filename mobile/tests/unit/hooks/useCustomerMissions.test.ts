import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {customerMissionService} from '@/api/customer-missions.api';
import {
    useMissionActions,
    useMissionDetail,
    useMissionInspectionReport,
    useMissionList,
    useMissionReview,
    useMissionTelemetryReplay,
    useSavedFlightSites,
    useServices,
} from '@/hooks/useCustomerMissions';
import {useAuth} from '@/providers/AuthContext';
import {billingKeys} from '@/shared/hooks/billing-query-keys';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/customer-missions.api', () => ({
    customerMissionService: {
        flightSites: vi.fn(),
        getReview: vi.fn(),
        telemetryReplay: vi.fn(),
        inspectionReport: vi.fn(),
        services: vi.fn(),
        missions: vi.fn(),
        mission: vi.fn(),
        timeline: vi.fn(),
        media: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        submit: vi.fn(),
        cancel: vi.fn(),
        clone: vi.fn(),
        createFlightSite: vi.fn(),
        deleteFlightSite: vi.fn(),
        upsertReview: vi.fn(),
        upsertPermit: vi.fn(),
        availability: vi.fn(),
    },
}));

vi.mock('@/hooks/useOrders', () => ({
    useOrderRealtimeSync: vi.fn(),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useCustomerMissions hooks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 101},
            status: 'signed-in',
            permissionsReady: true,
            can: () => true,
        } as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('fetches flight sites, review, telemetry replay, inspection report, services, and paginated mission list', async () => {
        vi.mocked(customerMissionService.flightSites).mockResolvedValue([{id: 1}] as never);
        vi.mocked(customerMissionService.getReview).mockResolvedValue({rating: 5} as never);
        vi.mocked(customerMissionService.telemetryReplay).mockResolvedValue({points: []} as never);
        vi.mocked(customerMissionService.inspectionReport).mockResolvedValue({summary: 'ok'} as never);
        vi.mocked(customerMissionService.services).mockResolvedValue([{id: 2}] as never);
        vi.mocked(customerMissionService.missions)
            .mockResolvedValueOnce({content: [{id: 10}], page: 0, totalPages: 2} as never)
            .mockResolvedValueOnce({content: [{id: 11}], page: 1, totalPages: 2} as never);

        const sites = await renderHook(() => useSavedFlightSites());
        const review = await renderHook(() => useMissionReview(10));
        const replay = await renderHook(() => useMissionTelemetryReplay(10));
        const report = await renderHook(() => useMissionInspectionReport(10));
        const services = await renderHook(() => useServices());
        const list = await renderHook(() => useMissionList('CONFIRMED', 'rice', {projectId: 3}));

        await waitFor(() => {
            expect(sites.result.current.isSuccess).toBe(true);
            expect(review.result.current.isSuccess).toBe(true);
            expect(replay.result.current.isSuccess).toBe(true);
            expect(report.result.current.isSuccess).toBe(true);
            expect(services.result.current.isSuccess).toBe(true);
            expect(list.result.current.hasNextPage).toBe(true);
        });

        await act(async () => {
            await list.result.current.fetchNextPage();
        });
        await waitFor(() => {
            expect(list.result.current.data?.pages).toHaveLength(2);
            expect(list.result.current.hasNextPage).toBe(false);
        });
    });

    test('useMissionDetail fetches timeline & media for accessible missions (owned or provider-assigned) when permitted', async () => {
        vi.mocked(customerMissionService.mission).mockResolvedValueOnce({id: 10, customerId: 999, providerId: 7} as never);
        vi.mocked(customerMissionService.timeline).mockResolvedValue([{id: 1}] as never);
        vi.mocked(customerMissionService.media).mockResolvedValue([{id: 2}] as never);
        const providerAssigned = await renderHook(() => useMissionDetail(10));
        await waitFor(() => {
            expect(providerAssigned.result.current.timeline.data).toEqual([{id: 1}]);
            expect(providerAssigned.result.current.media.data).toEqual([{id: 2}]);
        });

        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 101},
            status: 'signed-in',
            permissionsReady: true,
            can: (perm: string) => perm === 'MISSION_VIEW',
        } as unknown as ReturnType<typeof useAuth>);
        vi.mocked(customerMissionService.mission).mockResolvedValueOnce({id: 11, customerId: 101} as never);
        const noMediaPerm = await renderHook(() => useMissionDetail(11));
        await waitFor(() => expect(noMediaPerm.result.current.detail.isSuccess).toBe(true));
        expect(customerMissionService.timeline).not.toHaveBeenCalled();
        expect(customerMissionService.media).not.toHaveBeenCalled();
    });

    test('useMissionActions runs all mutations and refreshes on 409 update conflict', async () => {
        vi.mocked(customerMissionService.create).mockResolvedValue({id: 20} as never);
        vi.mocked(customerMissionService.update)
            .mockResolvedValueOnce({id: 20} as never)
            .mockRejectedValueOnce({status: 409});
        vi.mocked(customerMissionService.submit).mockResolvedValue({id: 20} as never);
        vi.mocked(customerMissionService.cancel).mockResolvedValue({id: 20} as never);
        vi.mocked(customerMissionService.clone).mockResolvedValue({id: 21} as never);
        vi.mocked(customerMissionService.createFlightSite).mockResolvedValue({id: 5} as never);
        vi.mocked(customerMissionService.deleteFlightSite).mockResolvedValue(undefined as never);
        vi.mocked(customerMissionService.upsertReview).mockResolvedValue({rating: 5} as never);
        vi.mocked(customerMissionService.upsertPermit).mockResolvedValue({permitCode: 'VN-1'} as never);
        vi.mocked(customerMissionService.availability).mockResolvedValue({available: true} as never);

        const {result, queryClient} = await renderHook(() => useMissionActions());
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        await act(async () => {
            await result.current.create.mutateAsync({title: 'Spray'} as never);
            await result.current.update.mutateAsync({id: 20, data: {title: 'Spray 2'} as never, expectedVersion: 1});
            await result.current.submit.mutateAsync(20);
            await result.current.cancel.mutateAsync(20);
            await result.current.clone.mutateAsync(20);
            await result.current.createFlightSite.mutateAsync({name: 'Field A'} as never);
            await result.current.deleteFlightSite.mutateAsync(5);
            await result.current.upsertReview.mutateAsync({id: 20, data: {rating: 5} as never});
            await result.current.upsertPermit.mutateAsync({id: 20, data: {permitNumber: 'P-1'} as never});
            await result.current.availability.mutateAsync({startTime: '2026-12-05T08:00:00Z', endTime: '2026-12-05T09:00:00Z'});
        });

        invalidateSpy.mockClear();
        await act(async () => {
            await expect(
                result.current.update.mutateAsync({id: 20, data: {title: 'Stale'} as never, expectedVersion: 1}),
            ).rejects.toEqual({status: 409});
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: [...queryKeys.feature(101, 'customer'), 'mission', 20]});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: billingKeys.customer(101)});
    });
});
