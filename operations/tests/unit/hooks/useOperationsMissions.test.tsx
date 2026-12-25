// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useDispatchCandidates,
    useInvalidateOperationsMissionQueries,
    useMissionMutations,
    useMissionPreflight,
    useOperationsMissionInspectionReport,
    useOperationsMissionReview,
    useOperationsMissions,
    useOperatorLogbook,
} from '@/hooks/useOperationsMissions';

const authState = {
    user: {id: 7} as { id: number } | null,
    permissionsReady: true,
    perms: new Set<string>(['MISSION_VIEW', 'MISSION_VIEW_ALL']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (perm: string) => authState.perms.has(perm),
    }),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function createWrapper(client?: QueryClient) {
    const qc = client ?? new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    function Wrapper({children}: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }
    return {qc, Wrapper};
}

describe('hooks/useOperationsMissions', () => {
    beforeEach(() => {
        authState.user = {id: 7};
        authState.permissionsReady = true;
        authState.perms = new Set(['MISSION_VIEW', 'MISSION_VIEW_ALL']);
    });

    afterEach(() => {
        cleanup();
    });

    it('loads mission list with filters and exposes error message on HTTP failure', async () => {
        const calls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            calls.push(String(input));
            return json({content: [{id: 11, title: 'Bay khảo sát'}]});
        }));

        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => useOperationsMissions({status: 'READY', search: 'khảo'}), {wrapper: Wrapper});

        await waitFor(() => expect(result.current.missions).toHaveLength(1));
        expect(result.current.missions[0].id).toBe(11);
        expect(result.current.error).toBeNull();
        expect(calls[0]).toContain('/api/v1/missions?size=50&status=READY&search=kh%E1%BA%A3o');

        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'Server down'}, 500)));
        const {Wrapper: ErrWrapper} = createWrapper();
        const {result: errResult} = renderHook(() => useOperationsMissions(), {wrapper: ErrWrapper});

        await waitFor(() => expect(errResult.current.error).toMatch(/^Hệ thống đang bận/));
        expect(errResult.current.missions).toEqual([]);
    });

    it('gates logbook, preflight, review, inspection report, and dispatch candidates on RBAC and valid ids', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('operator-logbook')) return json({totalHours: 12});
            if (url.includes('preflight')) return json({batteryChecked: true});
            if (url.includes('review')) return json({rating: 5});
            if (url.includes('inspection-report')) return json({summary: 'OK'});
            if (url.includes('dispatch-candidates')) return json({uavs: [], operators: []});
            return json({});
        });
        vi.stubGlobal('fetch', fetchMock);

        // Without MISSION_VIEW or dispatch permissions -> zero network calls
        authState.perms = new Set();
        const {Wrapper: DeniedWrapper} = createWrapper();
        renderHook(() => {
            useOperatorLogbook();
            useMissionPreflight(5);
            useOperationsMissionReview(5);
            useOperationsMissionInspectionReport(5);
            useDispatchCandidates(5);
        }, {wrapper: DeniedWrapper});
        expect(fetchMock).not.toHaveBeenCalled();

        // Invalid id (0) should also suppress calls even with permissions
        authState.perms = new Set(['MISSION_VIEW', 'MISSION_ASSIGN_UAV']);
        const {Wrapper: InvalidIdWrapper} = createWrapper();
        renderHook(() => {
            useMissionPreflight(0);
            useOperationsMissionReview(-1);
            useOperationsMissionInspectionReport(0);
            useDispatchCandidates(0);
        }, {wrapper: InvalidIdWrapper});
        expect(fetchMock).not.toHaveBeenCalled();

        // Valid id + permissions -> fetches all 5 queries
        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            logbook: useOperatorLogbook(9),
            preflight: useMissionPreflight(5),
            review: useOperationsMissionReview(5),
            report: useOperationsMissionInspectionReport(5),
            candidates: useDispatchCandidates(5),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.logbook.data).toEqual({totalHours: 12});
            expect(result.current.preflight.data).toEqual({batteryChecked: true});
            expect(result.current.review.data).toEqual({rating: 5});
            expect(result.current.report.data).toEqual({summary: 'OK'});
            expect(result.current.candidates.data).toEqual({uavs: [], operators: []});
        });
    });

    it('runs lifecycle, preflight, and autoAssign mutations and invalidates missions queries', async () => {
        const calls: Array<{url: string; method: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({url: String(input), method: init.method ?? 'GET'});
            return json({id: 10, status: 'OK'});
        }));

        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

        const {result} = renderHook(() => ({
            mutations: useMissionMutations(),
            invalidate: useInvalidateOperationsMissionQueries(),
        }), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutations.submit.mutateAsync(10);
            await result.current.mutations.cancel.mutateAsync(10);
            await result.current.mutations.confirm.mutateAsync(10);
            await result.current.mutations.reject.mutateAsync({id: 10, reason: 'Bad weather'});
            await result.current.mutations.ready.mutateAsync(10);
            await result.current.mutations.start.mutateAsync(10);
            await result.current.mutations.complete.mutateAsync({id: 10, note: 'Done', condition: 'GOOD'});
            await result.current.mutations.fail.mutateAsync({id: 10, reason: 'Wind', notes: 'Gusts'});
            await result.current.mutations.upsertPreflight.mutateAsync({id: 10, payload: {batteryChecked: true} as never});
            await result.current.mutations.autoAssign.mutateAsync(10);
            await result.current.invalidate();
        });

        expect(calls.map(c => `${c.method} ${c.url.replace('http://localhost:8080', '')}`)).toEqual([
            'POST /api/v1/missions/10/submit',
            'POST /api/v1/missions/10/cancel',
            'POST /api/v1/missions/10/confirm',
            'POST /api/v1/missions/10/reject?reason=Bad%20weather',
            'POST /api/v1/missions/10/ready',
            'POST /api/v1/missions/10/start',
            'POST /api/v1/missions/10/complete',
            'POST /api/v1/missions/10/fail',
            'PUT /api/v1/missions/10/preflight',
            'POST /api/v1/missions/10/auto-assign',
        ]);
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['missions']});
        expect(invalidateSpy).toHaveBeenCalledTimes(11);
    });
});
