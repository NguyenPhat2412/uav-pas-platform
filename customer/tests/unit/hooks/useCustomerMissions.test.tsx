// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useMissionActions,
    useMissionDetail,
    useMissionInspectionReport,
    useMissionReview,
    useMissions,
    useSavedFlightSites,
    useServices,
} from '@/hooks/useCustomerMissions';

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 7, username: 'alice'}, can: () => true, permissionsReady: true}),
}));

const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200, headers: {'content-type': 'application/json'}});

describe('useCustomerMissions hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-cm';
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('loads mission catalog/detail/timeline/media/review/report and executes all mission & permit mutations', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/media/upload-url')) return json({mediaId: 88, url: 'https://r2.test/permit/88'});
            if (url === 'https://r2.test/permit/88') return new Response(null, {status: 200});
            if (url.endsWith('/missions/10')) return json({id: 10, customerId: 7, status: 'DRAFT'});
            return json({id: 10, content: []});
        }));

        const {result: svc} = renderHook(() => useServices(), {wrapper});
        const {result: sites} = renderHook(() => useSavedFlightSites(), {wrapper});
        const {result: list} = renderHook(() => useMissions('hn', 0, 'DRAFT', 'AREA_INSPECTION', {projectId: 3}), {wrapper});
        const {result: detail} = renderHook(() => useMissionDetail(10), {wrapper});
        const {result: rev} = renderHook(() => useMissionReview(10), {wrapper});
        const {result: rep} = renderHook(() => useMissionInspectionReport(10), {wrapper});

        await waitFor(() =>
            expect(
                svc.current.isSuccess &&
                sites.current.isSuccess &&
                list.current.isSuccess &&
                detail.current.detail.isSuccess &&
                detail.current.timeline.isSuccess &&
                detail.current.media.isSuccess &&
                rev.current.isSuccess &&
                rep.current.isSuccess,
            ).toBe(true),
        );

        const missionDraft = {
            title: 'M1',
            description: 'Survey',
            missionType: 'AREA_INSPECTION',
            priority: 'NORMAL',
            requestedDate: '2026-06-01',
            startTime: '2026-06-01T08:00',
            expectedEndTime: '2026-06-01T10:00',
            locationName: 'Hà Nội',
            latitude: 21.02,
            longitude: 105.85,
        };
        const {result: actions} = renderHook(() => useMissionActions(), {wrapper});
        await act(async () => {
            await actions.current.create.mutateAsync(missionDraft as never);
            await actions.current.update.mutateAsync({id: 10, data: {...missionDraft, title: 'M2'} as never, expectedVersion: 1});
            await actions.current.submit.mutateAsync(10);
            await actions.current.cancel.mutateAsync(10);
            await actions.current.clone.mutateAsync(10);
            await actions.current.upsertPermit.mutateAsync({id: 10, payload: {} as never});
            await actions.current.verifyPermit.mutateAsync({id: 10, payload: {approved: true, note: null}});
            await actions.current.uploadPermitDocument.mutateAsync({
                id: 10,
                file: new File(['pdf'], 'permit.pdf', {type: 'application/pdf'}),
            });
            await actions.current.upsertReview.mutateAsync({id: 10, payload: {rating: 5, comment: 'Great'} as never});
            await actions.current.createSite.mutateAsync({name: 'S1'} as never);
            await actions.current.deleteSite.mutateAsync(4);
        });
        await waitFor(() => expect(actions.current.deleteSite.isSuccess).toBe(true));
    });
});
