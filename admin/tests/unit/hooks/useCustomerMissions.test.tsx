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

const authState = vi.hoisted(() => ({
    user: {id: 50, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['MISSION_VIEW', 'MISSION_VIEW_ALL', 'MISSION_TIMELINE_VIEW', 'MISSION_MEDIA_VIEW']),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('useCustomerMissions hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        authState.user = {id: 50, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['MISSION_VIEW', 'MISSION_VIEW_ALL', 'MISSION_TIMELINE_VIEW', 'MISSION_MEDIA_VIEW']);
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-missions';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('loads mission detail, timeline, media, services, flight sites, review, and inspection report with permission gating', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const path = new URL(String(input)).pathname;
            if (path.endsWith('/missions/12')) return json({id: 12, customerId: 50, status: 'DRAFT'});
            if (path.endsWith('/timeline')) return json([{id: 1, event: 'CREATED'}]);
            if (path.endsWith('/media')) return json([{id: 2, type: 'IMAGE'}]);
            return json({content: [], id: 12});
        }));

        authState.allowed = new Set();
        const blocked = renderHook(() => useMissions(), {wrapper});
        expect(blocked.result.current.fetchStatus).toBe('idle');
        blocked.unmount();

        authState.allowed = new Set(['MISSION_VIEW', 'MISSION_VIEW_ALL', 'MISSION_TIMELINE_VIEW', 'MISSION_MEDIA_VIEW']);
        const services = renderHook(() => useServices(), {wrapper});
        const sites = renderHook(() => useSavedFlightSites(), {wrapper});
        const review = renderHook(() => useMissionReview(12), {wrapper});
        const report = renderHook(() => useMissionInspectionReport(12), {wrapper});
        const list = renderHook(() => useMissions('crop', 0, 'DRAFT'), {wrapper});
        const single = renderHook(() => useMission(0), {wrapper});
        const detail = renderHook(() => useMissionDetail(12), {wrapper});

        expect(single.result.current.fetchStatus).toBe('idle');
        await waitFor(() => {
            expect(services.result.current.isSuccess).toBe(true);
            expect(sites.result.current.isSuccess).toBe(true);
            expect(review.result.current.isSuccess).toBe(true);
            expect(report.result.current.isSuccess).toBe(true);
            expect(list.result.current.isSuccess).toBe(true);
            expect(detail.result.current.detail.isSuccess).toBe(true);
            expect(detail.result.current.timeline.isSuccess).toBe(true);
            expect(detail.result.current.media.isSuccess).toBe(true);
        });
    });

    it('runs mission lifecycle, permit, multi-step permit document upload, review, and flight site mutations', async () => {
        const urls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            urls.push(url);
            if (url.includes('presign') || url.includes('upload-url')) {
                return json({url: 'https://r2.example.com/upload-slot', mediaId: 777});
            }
            return json({id: 12, status: 'SUBMITTED'});
        }));

        const {result} = renderHook(() => useMissionActions(), {wrapper});

        await act(async () => {
            await result.current.create.mutateAsync({title: 'Survey', locationName: 'Field A'} as never);
            await result.current.update.mutateAsync({
                id: 12,
                data: {
                    title: 'Survey 2',
                    locationName: 'Field A',
                    requestedDate: '2026-05-01',
                    startTime: '08:00',
                    expectedEndTime: '09:00',
                    latitude: 10.7,
                    longitude: 106.7,
                } as never,
                expectedVersion: 1,
            });
            await result.current.submit.mutateAsync(12);
            await result.current.cancel.mutateAsync(12);
            await result.current.clone.mutateAsync(12);
            await result.current.upsertPermit.mutateAsync({id: 12, payload: {permitNumber: 'P-1'} as never});
            await result.current.verifyPermit.mutateAsync({id: 12, payload: {status: 'VERIFIED'} as never});
            await result.current.uploadPermitDocument.mutateAsync({
                id: 12,
                file: new File(['pdf'], 'permit.pdf', {type: 'application/pdf'}),
            });
            await result.current.upsertReview.mutateAsync({id: 12, payload: {rating: 5, comment: 'Great'} as never});
            await result.current.createSite.mutateAsync({name: 'Field A', latitude: 10.7, longitude: 106.7} as never);
            await result.current.deleteSite.mutateAsync(12);
        });

        expect(urls.some(u => u.includes('https://r2.example.com/upload-slot'))).toBe(true);
        await waitFor(() => expect(result.current.deleteSite.isSuccess).toBe(true));
    });
});
