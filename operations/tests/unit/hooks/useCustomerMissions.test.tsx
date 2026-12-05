// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useMission,
    useMissionActions,
    useMissionDetail,
    useMissionInspectionReport,
    useMissionReview,
    useMissions,
    useSavedFlightSites,
    useServices,
} from '@/hooks/useCustomerMissions';

const authState = {
    user: {id: 10} as { id: number } | null,
    permissionsReady: true,
    perms: new Set<string>(['MISSION_VIEW', 'MISSION_TIMELINE_VIEW', 'MISSION_MEDIA_VIEW']),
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

describe('hooks/useCustomerMissions', () => {
    beforeEach(() => {
        authState.user = {id: 10};
        authState.permissionsReady = true;
        authState.perms = new Set(['MISSION_VIEW', 'MISSION_TIMELINE_VIEW', 'MISSION_MEDIA_VIEW']);
    });

    afterEach(cleanup);

    it('loads customer mission detail, timeline, and media only when owned or MISSION_VIEW_ALL is granted', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/timeline')) return json([{id: 1, action: 'CREATED'}]);
            if (url.includes('/media')) return json([{id: 2, fileName: 'a.jpg'}]);
            if (url.includes('/uav-services')) return json([{id: 1, name: 'GIS'}]);
            if (url.includes('/flight-sites')) return json([{id: 1, name: 'Site A'}]);
            if (url.includes('/review')) return json({rating: 5});
            if (url.includes('/inspection-report')) return json({totalPhotos: 12});
            if (url.endsWith('/missions/50')) return json({id: 50, customerId: 999}); // another customer
            if (url.endsWith('/missions/51')) return json({id: 51, customerId: 10}); // owned
            return json({content: [{id: 51}]});
        });
        vi.stubGlobal('fetch', fetchMock);

        // Not owned and no MISSION_VIEW_ALL -> timeline and media stay idle
        const {Wrapper: OtherWrapper} = createWrapper();
        const {result: otherRes} = renderHook(() => useMissionDetail(50), {wrapper: OtherWrapper});
        await waitFor(() => expect(otherRes.current.detail.data?.id).toBe(50));
        expect(otherRes.current.timeline.fetchStatus).toBe('idle');
        expect(otherRes.current.media.fetchStatus).toBe('idle');

        // Owned mission -> loads detail, timeline, media, plus services/sites/review/report/list
        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            services: useServices(),
            sites: useSavedFlightSites(),
            review: useMissionReview(51),
            report: useMissionInspectionReport(51),
            list: useMissions('', 0),
            single: useMission(51),
            detail: useMissionDetail(51),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.services.data).toHaveLength(1);
            expect(result.current.sites.data).toHaveLength(1);
            expect(result.current.review.data).toEqual({rating: 5});
            expect(result.current.report.data).toEqual({totalPhotos: 12});
            expect(result.current.list.data?.content).toHaveLength(1);
            expect(result.current.single.data?.id).toBe(51);
            expect(result.current.detail.timeline.data).toHaveLength(1);
            expect(result.current.detail.media.data).toHaveLength(1);
        });
    });

    it('executes all mission actions including 4-step uploadPermitDocument and invalidates caches', async () => {
        const calls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push(`${init.method ?? 'GET'} ${url}`);
            if (url.includes('/upload-url')) return json({mediaId: 77, url: 'https://r2.test/permit/77'});
            if (url === 'https://r2.test/permit/77') return new Response(null, {status: 200});
            if (init.method === 'DELETE') return new Response(null, {status: 204});
            return json({id: 51});
        }));

        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
        const {result} = renderHook(() => useMissionActions(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.create.mutateAsync({title: 'M1'} as never);
            await result.current.update.mutateAsync({
                id: 51,
                data: {
                    title: 'M2',
                    startTime: '2026-06-01T08:00:00Z',
                    expectedEndTime: '2026-06-01T10:00:00Z',
                    locationName: 'Đà Nẵng',
                    latitude: 16.05,
                    longitude: 108.2,
                } as never,
                expectedVersion: 1,
            });
            await result.current.submit.mutateAsync(51);
            await result.current.cancel.mutateAsync(51);
            await result.current.clone.mutateAsync(51);
            await result.current.upsertPermit.mutateAsync({id: 51, payload: {permitNumber: 'GP-1'} as never});
            await result.current.verifyPermit.mutateAsync({id: 51, payload: {approved: true} as never});
            await result.current.uploadPermitDocument.mutateAsync({
                id: 51,
                file: new File(['pdf'], 'permit.pdf', {type: 'application/pdf'}),
            });
            await result.current.upsertReview.mutateAsync({id: 51, payload: {rating: 5, comment: 'Great'} as never});
            await result.current.createSite.mutateAsync({name: 'Site B'} as never);
            await result.current.deleteSite.mutateAsync(1);
        });

        expect(calls.some(c => c === 'PUT https://r2.test/permit/77')).toBe(true);
        expect(calls.some(c => c.includes('/media/77/confirm'))).toBe(true);
        expect(invalidateSpy).toHaveBeenCalled();
    });
});
