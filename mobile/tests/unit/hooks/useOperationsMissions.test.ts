import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {operationsMissionService} from '@/api/operations-missions.api';
import {
    useOperationsDispatchCandidates,
    useOperationsMissionActions,
    useOperationsMissionDetail,
    useOperationsMissionInspectionReport,
    useOperationsMissionList,
    useOperationsMissionPreflight,
    useOperationsMissionReview,
    useOperationsMissionTelemetryReplay,
    useOperatorLogbook,
    useOperatorsList,
} from '@/hooks/useOperationsMissions';
import {useAuth} from '@/providers/AuthContext';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/operations-missions.api', () => ({
    operationsMissionService: {
        operatorLogbook: vi.fn(),
        getPreflight: vi.fn(),
        dispatchCandidates: vi.fn(),
        getReview: vi.fn(),
        telemetryReplay: vi.fn(),
        inspectionReport: vi.fn(),
        list: vi.fn(),
        operators: vi.fn(),
        detail: vi.fn(),
        timeline: vi.fn(),
        media: vi.fn(),
        latestTelemetry: vi.fn(),
        accept: vi.fn(),
        confirm: vi.fn(),
        reject: vi.fn(),
        ready: vi.fn(),
        start: vi.fn(),
        complete: vi.fn(),
        fail: vi.fn(),
        forceFail: vi.fn(),
        reportConflict: vi.fn(),
        upsertPermit: vi.fn(),
        verifyPermit: vi.fn(),
        assignStation: vi.fn(),
        assignUav: vi.fn(),
        assignOperator: vi.fn(),
        upsertPreflight: vi.fn(),
        autoAssign: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useOperationsMissions hooks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 77},
            permissionsReady: true,
            can: () => true,
        } as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('fetches operator logbook, preflight, dispatch candidates, review, replay, inspection, list, and operators', async () => {
        vi.mocked(operationsMissionService.operatorLogbook).mockResolvedValue([{id: 1}] as never);
        vi.mocked(operationsMissionService.getPreflight).mockResolvedValue({ready: true} as never);
        vi.mocked(operationsMissionService.dispatchCandidates).mockResolvedValue({uavs: []} as never);
        vi.mocked(operationsMissionService.getReview).mockResolvedValue({rating: 4} as never);
        vi.mocked(operationsMissionService.telemetryReplay).mockResolvedValue({points: []} as never);
        vi.mocked(operationsMissionService.inspectionReport).mockResolvedValue({ok: true} as never);
        vi.mocked(operationsMissionService.list).mockResolvedValue({content: [{id: 50}]} as never);
        vi.mocked(operationsMissionService.operators).mockResolvedValue([{id: 3}] as never);

        const logbook = await renderHook(() => useOperatorLogbook());
        const preflight = await renderHook(() => useOperationsMissionPreflight(50));
        const dispatch = await renderHook(() => useOperationsDispatchCandidates(50));
        const review = await renderHook(() => useOperationsMissionReview(50));
        const replay = await renderHook(() => useOperationsMissionTelemetryReplay(50));
        const report = await renderHook(() => useOperationsMissionInspectionReport(50));
        const list = await renderHook(() => useOperationsMissionList({status: 'CONFIRMED'}));
        const operators = await renderHook(() => useOperatorsList());

        await waitFor(() => {
            expect(logbook.result.current.isSuccess).toBe(true);
            expect(preflight.result.current.isSuccess).toBe(true);
            expect(dispatch.result.current.isSuccess).toBe(true);
            expect(review.result.current.isSuccess).toBe(true);
            expect(replay.result.current.isSuccess).toBe(true);
            expect(report.result.current.isSuccess).toBe(true);
            expect(list.result.current.isSuccess).toBe(true);
            expect(operators.result.current.isSuccess).toBe(true);
        });
        expect(operationsMissionService.list).toHaveBeenCalledWith({status: 'CONFIRMED', size: 50}, expect.any(AbortSignal));
    });

    test('useOperationsMissionDetail enables live telemetry only when status is IN_PROGRESS', async () => {
        vi.mocked(operationsMissionService.detail).mockResolvedValueOnce({id: 50, status: 'CONFIRMED'} as never);
        vi.mocked(operationsMissionService.timeline).mockResolvedValue([{id: 1}] as never);
        vi.mocked(operationsMissionService.media).mockResolvedValue([{id: 2}] as never);

        const confirmed = await renderHook(() => useOperationsMissionDetail(50));
        await waitFor(() => expect(confirmed.result.current.timeline.isSuccess).toBe(true));
        expect(operationsMissionService.latestTelemetry).not.toHaveBeenCalled();

        vi.mocked(operationsMissionService.detail).mockResolvedValueOnce({id: 51, status: 'IN_PROGRESS'} as never);
        vi.mocked(operationsMissionService.latestTelemetry).mockResolvedValue({altitudeM: 35} as never);
        const live = await renderHook(() => useOperationsMissionDetail(51));
        await waitFor(() => {
            expect(live.result.current.telemetry.data).toEqual({altitudeM: 35});
        });
    });

    test('useOperationsMissionActions dispatches all 16 operations mutations and refreshes on 409 accept conflict', async () => {
        const ok = {id: 50} as never;
        vi.mocked(operationsMissionService.accept).mockResolvedValueOnce(ok).mockRejectedValueOnce({status: 409});
        vi.mocked(operationsMissionService.confirm).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.reject).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.ready).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.start).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.complete).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.fail).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.forceFail).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.reportConflict).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.upsertPermit).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.verifyPermit).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.assignStation).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.assignUav).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.assignOperator).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.upsertPreflight).mockResolvedValue(ok);
        vi.mocked(operationsMissionService.autoAssign).mockResolvedValue(ok);

        const {result, queryClient} = await renderHook(() => useOperationsMissionActions());
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        await act(async () => {
            await result.current.accept.mutateAsync({id: 50, expectedVersion: 1});
            await result.current.confirm.mutateAsync(50);
            await result.current.reject.mutateAsync({id: 50, reason: 'Weather'});
            await result.current.ready.mutateAsync(50);
            await result.current.start.mutateAsync(50);
            await result.current.complete.mutateAsync({id: 50, completionNote: 'Done', equipmentCondition: 'GOOD'});
            await result.current.fail.mutateAsync({id: 50, failureReason: 'Wind', notes: 'Gusts'});
            await result.current.forceFail.mutateAsync({id: 50, reason: 'Emergency', notes: 'RTB'});
            await result.current.reportConflict.mutateAsync({id: 50, note: 'Airspace overlap'});
            await result.current.upsertPermit.mutateAsync({id: 50, data: {permitNumber: 'P-1'} as never});
            await result.current.verifyPermit.mutateAsync({id: 50, data: {approved: true} as never});
            await result.current.assignStation.mutateAsync({id: 50, resourceId: 1});
            await result.current.assignUav.mutateAsync({id: 50, resourceId: 2});
            await result.current.assignOperator.mutateAsync({id: 50, resourceId: 3});
            await result.current.upsertPreflight.mutateAsync({id: 50, data: {batteryChecked: true} as never});
            await result.current.autoAssign.mutateAsync(50);
        });

        invalidateSpy.mockClear();
        await act(async () => {
            await expect(result.current.accept.mutateAsync({id: 50, expectedVersion: 1})).rejects.toEqual({status: 409});
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: [...queryKeys.feature(77, 'operations'), 'mission', 50]});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(77, 'customer')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(77, 'fleet')});
    });
});
