// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';
import type {RealtimeServerFrame} from '@/lib/realtime-ws';
import {
    getSupportErrorMessage,
    readStoredSupportToken,
    saveStoredSupportToken,
    usePublicSupportSession,
    useSupportVisitorPrefill,
} from '@/hooks/usePublicSupport';
import {
    canCancelCustomerOrder,
    circleToGeoJsonPolygon,
    describeOrderRealtimeToast,
    flightPlanToGeoJson,
    formatListingSeoMeta,
    formatTrackingLink,
    geoJsonPolygonToVertices,
    geoJsonToFlightPlan,
    mapMissionToOrderStatusGroup,
    resolveListingBadge,
    sanitizeMarketplaceName,
    sanitizeMarketplaceText,
    summarizeOrdersFromMissions,
    validateProjectInput,
    validateSubscriptionBooking,
    verticesToGeoJsonPolygon,
} from '@/forms/project-form';
import {
    computeViewerInitials,
    formatReceiptClock,
    mergeMessagesWithOutbox,
    resolveSupportMessageReceipt,
} from '@/utils/message-status';
import {
    courseLessonProgress,
    formatFileSize,
    isDocumentEmbedUrl,
    isSupportedDocumentLink,
    isSupportedVideoLink,
    isVideoEmbedUrl,
    lessonHref,
    neighbourLessons,
    pdfBookSpread,
    pdfSpreadLabel,
    pickStartLesson,
    sumLessonMinutes,
} from '@/utils/course-helpers';
import {defaultFlightPlan} from '@/types/flight-plan.types';

const supportMocks = vi.hoisted(() => ({
    emitFrame: null as ((frame: RealtimeServerFrame) => void) | null,
    realtimeStatus: 'disconnected' as 'connected' | 'disconnected' | 'connecting',
    sendTyping: vi.fn(),
    authUser: {id: 7, username: 'alice', email: '', fullName: '', phoneNumber: '0909000111'} as Record<string, unknown> | null,
    markRead: vi.fn(),
    getThread: vi.fn(),
    profileGet: vi.fn(),
    profileGetBilling: vi.fn(),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: supportMocks.authUser}),
}));

vi.mock('@/lib/realtime-ws', () => ({
    acquireRealtimeConnection: vi.fn(() => vi.fn()),
    getRealtimeStatus: vi.fn(() => supportMocks.realtimeStatus),
    subscribeRealtimeStatus: vi.fn(() => vi.fn()),
    sendVisitorTyping: (...args: unknown[]) => supportMocks.sendTyping(...args),
    subscribeRealtimeEvents: vi.fn((cb: (frame: RealtimeServerFrame) => void) => {
        supportMocks.emitFrame = cb;
        return () => {
            supportMocks.emitFrame = null;
        };
    }),
}));

vi.mock('@/api/support.api', () => ({
    publicSupportService: {
        markRead: (...args: unknown[]) => supportMocks.markRead(...args),
        getThread: (...args: unknown[]) => supportMocks.getThread(...args),
        discovery: vi.fn(async () => ({topics: []})),
        createThread: vi.fn(async () => ({threadId: 1, visitorToken: 'tok-new', messages: [], unreadForVisitor: 0})),
        sendMessage: vi.fn(async () => ({threadId: 1, visitorToken: 'tok-new', messages: [], unreadForVisitor: 0})),
    },
}));

vi.mock('@/api/profile.api', () => ({
    profileService: {
        get: (...args: unknown[]) => supportMocks.profileGet(...args),
        getBilling: (...args: unknown[]) => supportMocks.profileGetBilling(...args),
    },
}));

describe('usePublicSupport branch coverage', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        localStorage.clear();
        supportMocks.sendTyping.mockReset();
        supportMocks.markRead.mockReset();
        supportMocks.getThread.mockReset();
        supportMocks.profileGet.mockReset();
        supportMocks.profileGetBilling.mockReset();
        supportMocks.realtimeStatus = 'disconnected';
        supportMocks.authUser = {id: 7, username: 'alice', email: '', fullName: '', phoneNumber: '0909000111'};
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('covers storage errors, broadcast=false, and getSupportErrorMessage edge cases', () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        expect(readStoredSupportToken()).toBeNull();
        expect(() => saveStoredSupportToken('t-1', {broadcast: false})).not.toThrow();

        // ApiError with empty field values + empty message falls through to default
        expect(getSupportErrorMessage(new ApiError(400, 'Bad', '', undefined, undefined, {a: ''}))).toContain('Không thể gửi');
    });

    it('covers useSupportVisitorPrefill fallback chains when user has no email/fullName or is null', async () => {
        supportMocks.profileGet.mockResolvedValue({fullName: '', phoneNumber: ''});
        supportMocks.profileGetBilling.mockResolvedValue({organizationName: ''});

        const h1 = renderHook(() => useSupportVisitorPrefill(true, true), {wrapper});
        await waitFor(() => expect(h1.result.current.fullName).toBe('alice'));
        expect(h1.result.current.contactInfo).toBe('0909000111');
        expect(h1.result.current.organization).toBe('');

        supportMocks.authUser = null;
        const h2 = renderHook(() => useSupportVisitorPrefill(true, false), {wrapper});
        expect(h2.result.current).toEqual({fullName: '', contactInfo: '', organization: ''});
    });

    it('covers usePublicSupportSession realtime frames, closed undelivered fetch, markRead catch, typing timers, and unmount cleanup', async () => {
        const baseSession = {
            threadId: 50,
            visitorToken: 'tok-1',
            unreadForVisitor: 1,
            messages: [{id: 1, senderRole: 'ADMIN', content: 'Hi', readAt: null, deliveredAt: null}],
        };
        supportMocks.getThread.mockResolvedValue(baseSession);
        supportMocks.markRead.mockResolvedValue({...baseSession, unreadForVisitor: 0});
        supportMocks.markRead.mockRejectedValueOnce(new Error('transient'));

        // Mount open=true -> triggers markRead which fails and hits catch (invalidateQueries)
        const {result, rerender, unmount} = renderHook(
            ({token, open, portal}: {token: string | null; open: boolean; portal: boolean}) =>
                usePublicSupportSession(token, open, portal),
            {initialProps: {token: 'tok-1' as string | null, open: true, portal: false}, wrapper},
        );
        await waitFor(() => expect(supportMocks.markRead).toHaveBeenCalledWith('tok-1'));

        // Emit SUPPORT_THREAD_UPDATED for wrong token -> ignored
        act(() => {
            supportMocks.emitFrame?.({
                type: 'SUPPORT_THREAD_UPDATED',
                timestamp: 't',
                session: {...baseSession, visitorToken: 'other'},
            } as RealtimeServerFrame);
        });

        // Emit SUPPORT_THREAD_UPDATED while open with unread -> triggers markRead success
        supportMocks.markRead.mockResolvedValueOnce({...baseSession, unreadForVisitor: 0});
        act(() => {
            supportMocks.emitFrame?.({
                type: 'SUPPORT_THREAD_UPDATED',
                timestamp: 't',
                session: baseSession,
            } as RealtimeServerFrame);
        });
        await waitFor(() => expect(supportMocks.markRead).toHaveBeenCalledTimes(2));

        // Now close widget (open=false) and emit SUPPORT_THREAD_UPDATED with undelivered admin message
        rerender({token: 'tok-1', open: false, portal: false});
        supportMocks.getThread.mockResolvedValueOnce({...baseSession, messages: [{id: 1, senderRole: 'ADMIN', content: 'Hi', readAt: null, deliveredAt: '2026-01-01T00:00:00Z'}]});
        act(() => {
            supportMocks.emitFrame?.({
                type: 'SUPPORT_THREAD_UPDATED',
                timestamp: 't',
                session: baseSession,
            } as RealtimeServerFrame);
        });
        await waitFor(() => expect(supportMocks.getThread).toHaveBeenCalledWith('tok-1', false));

        // Same when getThread rejects -> caught silently
        supportMocks.getThread.mockRejectedValueOnce(new Error('net'));
        act(() => {
            supportMocks.emitFrame?.({
                type: 'SUPPORT_THREAD_UPDATED',
                timestamp: 't',
                session: baseSession,
            } as RealtimeServerFrame);
        });

        // SUPPORT_ADMIN_TYPING: mismatched threadId ignored; matching without senderName defaults to 'Quản trị viên'; timeout clears; typing=false clears
        vi.useFakeTimers();
        act(() => {
            supportMocks.emitFrame?.({type: 'SUPPORT_ADMIN_TYPING', threadId: 999, typing: true, senderName: 'Other'} as RealtimeServerFrame);
        });
        expect(result.current.adminTyping.isTyping).toBe(false);

        act(() => {
            supportMocks.emitFrame?.({type: 'SUPPORT_ADMIN_TYPING', threadId: 50, typing: true, senderName: '  '} as RealtimeServerFrame);
        });
        expect(result.current.adminTyping).toEqual({isTyping: true, senderName: 'Quản trị viên'});

        act(() => {
            vi.advanceTimersByTime(5_100);
        });
        expect(result.current.adminTyping.isTyping).toBe(false);

        act(() => {
            supportMocks.emitFrame?.({type: 'SUPPORT_ADMIN_TYPING', threadId: 50, typing: true, senderName: 'Ops'} as RealtimeServerFrame);
            supportMocks.emitFrame?.({type: 'SUPPORT_ADMIN_TYPING', threadId: 50, typing: false} as RealtimeServerFrame);
        });
        expect(result.current.adminTyping.isTyping).toBe(false);

        // notifyVisitorTyping: throttle + idle timer expiry + active unmount cleanup
        act(() => {
            result.current.notifyVisitorTyping(false); // inactive noop
            result.current.notifyVisitorTyping(true);
            result.current.notifyVisitorTyping(true); // throttled, resets idleTimer
        });
        expect(supportMocks.sendTyping).toHaveBeenCalledTimes(1);
        act(() => {
            vi.advanceTimersByTime(2_100); // idle timer sends false
        });
        expect(supportMocks.sendTyping).toHaveBeenLastCalledWith('tok-1', false);

        // Start typing again and unmount while active -> cleanup clears timer & sends false
        act(() => {
            result.current.notifyVisitorTyping(true);
        });
        unmount();
        expect(supportMocks.sendTyping).toHaveBeenLastCalledWith('tok-1', false);

        // SUPPORT_THREAD_DELETED when mounted with matching threadId clears stored token
        vi.useRealTimers();
        const qc2 = new QueryClient({defaultOptions: {queries: {retry: false}}});
        const w2 = ({children}: {children: ReactNode}) => <QueryClientProvider client={qc2}>{children}</QueryClientProvider>;
        supportMocks.getThread.mockRejectedValueOnce(new ApiError(500, 'Server', 'boom'));
        renderHook(() => usePublicSupportSession('tok-err', true, true), {wrapper: w2});
        await waitFor(() => expect(supportMocks.getThread).toHaveBeenCalled());

        // Null token with authenticatedPortal=true, open=true connects but ignores frames
        supportMocks.realtimeStatus = 'connected';
        const hNull = renderHook(() => usePublicSupportSession(null, true, true), {wrapper: w2});
        expect(hNull.result.current.wsConnected).toBe(true);
        act(() => {
            hNull.result.current.notifyVisitorTyping(true);
            supportMocks.emitFrame?.({type: 'SUPPORT_THREAD_DELETED', threadId: 50} as RealtimeServerFrame);
        });
    });
});

describe('src/forms/project-form.ts branch coverage', () => {
    it('covers all helper functions and branches', () => {
        expect(resolveListingBadge({providerBadge: {verified: true, ratingAvg: 0, reviewCount: 0}})).toEqual({
            verified: true,
            ratingAvg: 0,
            reviewCount: 0,
        });
        expect(resolveListingBadge({providerVerificationStatus: 'PENDING', officialPlatformListing: true, ratingAvg: 4.5, reviewCount: 2})).toEqual({
            verified: true,
            ratingAvg: 4.5,
            reviewCount: 2,
        });

        expect(mapMissionToOrderStatusGroup({status: 'DRAFT', statusGroup: 'SCHEDULED'})).toBe('SCHEDULED');
        expect(mapMissionToOrderStatusGroup({status: 'PENDING_CONFIRMATION'})).toBe('PENDING');
        expect(mapMissionToOrderStatusGroup({status: 'READY'})).toBe('SCHEDULED');
        expect(mapMissionToOrderStatusGroup({status: 'IN_FLIGHT'})).toBe('IN_FLIGHT');
        expect(mapMissionToOrderStatusGroup({status: 'DELIVERED', reviewed: true})).toBe('DELIVERED');
        expect(mapMissionToOrderStatusGroup({status: 'DELIVERED', reviewed: false})).toBe('TO_REVIEW');
        expect(mapMissionToOrderStatusGroup({status: 'COMPLETED', reviewed: true})).toBe('DELIVERED');
        expect(mapMissionToOrderStatusGroup({status: 'COMPLETED', reviewed: false})).toBe('TO_REVIEW');
        expect(mapMissionToOrderStatusGroup({status: 'REVIEWED'})).toBe('DELIVERED');
        expect(mapMissionToOrderStatusGroup({status: 'CANCELLED'})).toBeNull();

        expect(canCancelCustomerOrder(null)).toBe(false);
        expect(canCancelCustomerOrder('DRAFT')).toBe(true);
        expect(canCancelCustomerOrder('COMPLETED')).toBe(false);

        const sum = summarizeOrdersFromMissions([
            {status: 'DRAFT'},
            {status: 'READY'},
            {status: 'IN_FLIGHT'},
            {status: 'REVIEWED'},
            {status: 'DELIVERED', reviewed: false},
            {status: 'CANCELLED'},
        ] as never);
        expect(sum).toEqual({pending: 1, scheduled: 1, inFlight: 1, delivered: 1, toReview: 1});

        expect(verticesToGeoJsonPolygon([[10, 106], [10.1, 106.1]])).toBe('');
        const closedPoly = verticesToGeoJsonPolygon([[10, 106], [10.1, 106], [10.1, 106.1], [10, 106]]);
        expect(closedPoly).toContain('"Polygon"');
        expect(circleToGeoJsonPolygon(Number.NaN, 106)).toBe('');
        expect(circleToGeoJsonPolygon(10.5, 106.5, 0)).toContain('"Polygon"');

        expect(flightPlanToGeoJson(null)).toBe('');
        expect(flightPlanToGeoJson({...defaultFlightPlan(), areaType: 'POLYGON', vertices: [[10, 106], [10.1, 106], [10.1, 106.1]]})).toContain('"Polygon"');
        expect(flightPlanToGeoJson({...defaultFlightPlan(), areaType: 'CIRCLE', vertices: [[10, 106]], radiusMeters: undefined as never})).toContain('"Polygon"');
        expect(flightPlanToGeoJson({...defaultFlightPlan(), areaType: 'POINT' as never, vertices: [], takeoffLatitude: 10.5, takeoffLongitude: 106.5, radiusMeters: undefined as never})).toContain('"Polygon"');
        expect(flightPlanToGeoJson({...defaultFlightPlan(), areaType: 'POLYGON', vertices: [], takeoffLatitude: undefined, takeoffLongitude: undefined})).toBe('');

        expect(geoJsonPolygonToVertices('')).toEqual([]);
        expect(geoJsonPolygonToVertices('{invalid')).toEqual([]);
        expect(geoJsonPolygonToVertices(JSON.stringify({type: 'Point', coordinates: [106, 10]}))).toEqual([]);
        const feat = JSON.stringify({
            type: 'Feature',
            geometry: {type: 'Polygon', coordinates: [[[106, 10], [106.1, 10], [106.1, 10.1], ['bad', 'pair'], [106, 10]]]},
        });
        expect(geoJsonPolygonToVertices(feat)).toHaveLength(3);
        const unclosed = JSON.stringify({type: 'Polygon', coordinates: [[[106, 10], [106.1, 10], [106.1, 10.1], [106, 10.2]]]});
        expect(geoJsonPolygonToVertices(unclosed)).toHaveLength(4);
        expect(geoJsonToFlightPlan(feat).vertices).toHaveLength(3);
        expect(geoJsonToFlightPlan('').vertices).toEqual([]);

        expect(validateProjectInput({name: 'A', province: 'HN'} as never)).toBe('project_name_required');
        expect(validateProjectInput({name: 'Farm', province: ' '} as never)).toBe('project_province_required');
        expect(validateProjectInput({name: 'Farm', province: 'HN'} as never)).toBeNull();

        expect(validateSubscriptionBooking({listingId: 0, areaGeoJson: '{}', startDate: '2026-01-01', units: 1} as never)).toBe('listing_required');
        expect(validateSubscriptionBooking({listingId: 1, areaGeoJson: ' ', startDate: '2026-01-01', units: 1} as never)).toBe('area_required');
        expect(validateSubscriptionBooking({listingId: 1, areaGeoJson: '{}', startDate: ' ', units: 1} as never)).toBe('start_date_required');
        expect(validateSubscriptionBooking({listingId: 1, areaGeoJson: '{}', startDate: '2026-01-01', units: 0} as never)).toBe('units_required');
        expect(validateSubscriptionBooking({listingId: 1, areaGeoJson: '{}', startDate: '2026-01-01', units: 2} as never)).toBeNull();

        expect(formatTrackingLink(null)).toBe('—');
        expect(formatTrackingLink('  ')).toBe('—');
        expect(formatTrackingLink('95% LTE')).toBe('95% LTE');
        expect(formatTrackingLink(88.4)).toBe('88%');
        expect(formatTrackingLink(Number.NaN)).toBe('—');
        expect(formatTrackingLink({sent: 0, lossPct: 0, averageLatencyMs: 0})).toBe('—');
        expect(formatTrackingLink({sent: 10, lossPct: Number.NaN, averageLatencyMs: 42})).toBe('100% · 42ms');
        expect(formatTrackingLink({sent: 10, lossPct: 12, averageLatencyMs: 0})).toBe('88%');

        expect(sanitizeMarketplaceText(null)).toBe('');
        expect(sanitizeMarketplaceText('RTK (minh họa)')).toBe('GNSS — minh họa');
        expect(sanitizeMarketplaceName(null)).toBe('');
        expect(sanitizeMarketplaceName('Drone RTK (mô phỏng)')).toBe('Drone GNSS');

        expect(describeOrderRealtimeToast({missionId: 1, status: '', statusGroup: null}).tone).toBe('info');
        expect(describeOrderRealtimeToast({missionId: 1, status: 'FAILED'}).tone).toBe('warning');
        expect(describeOrderRealtimeToast({missionId: 1, status: 'READY'}).tone).toBe('success');

        const seo1 = formatListingSeoMeta({
            title: '',
            summary: '',
            description: 'A'.repeat(180),
            province: '',
            missionType: 'UNKNOWN' as never,
            coverImageUrl: 'invalid-url',
            basePriceVnd: 0,
        });
        expect(seo1.title).toBe('Chi tiết dịch vụ UAV');
        expect(seo1.description.endsWith('…')).toBe(true);
        expect(seo1.imageUrl).toBe('/images/services/uav-rental-fleet.webp');

        const seo2 = formatListingSeoMeta({
            title: 'Khảo sát',
            summary: '',
            description: '',
            province: 'Đồng Nai',
            missionType: 'AREA_INSPECTION',
            coverImageUrl: '/img/custom.png',
            basePriceVnd: 500_000,
        });
        expect(seo2.imageUrl).toBe('/img/custom.png');
        expect(seo2.description).toContain('Đồng Nai');
    });
});

describe('src/utils/message-status.ts & src/utils/course-helpers.ts branch coverage', () => {
    it('covers all locales and edge cases in message-status', () => {
        expect(computeViewerInitials('')).toBe('UV');
        expect(computeViewerInitials('Admin')).toBe('AD');
        expect(computeViewerInitials('Nguyen Van A')).toBe('NA');
        expect(formatReceiptClock(null)).toBeNull();
        expect(formatReceiptClock('not-a-date')).toBeNull();
        expect(formatReceiptClock('2026-05-01T08:05:00Z')).toMatch(/^\d{2}:\d{2}$/);

        const persisted = [
            {id: 1, senderRole: 'VISITOR' as const, senderName: 'V', content: 'Hi', createdAt: '2026-05-01T08:00:00Z', deliveredAt: '2026-05-01T08:01:00Z', readAt: null},
            {id: 2, senderRole: 'ADMIN' as const, senderName: 'A', content: 'Hello', createdAt: '2026-05-01T08:02:00Z', deliveredAt: '2026-05-01T08:02:00Z', readAt: 'bad-date'},
        ];
        expect(mergeMessagesWithOutbox(persisted, [], 'scope')).toHaveLength(2);
        expect(mergeMessagesWithOutbox(persisted, [{clientKey: 'c1', scopeKey: 'other', senderRole: 'VISITOR', senderName: 'V', content: 'x', createdAt: 'bad', status: 'sending'}], 'scope')).toHaveLength(2);
        expect(mergeMessagesWithOutbox(persisted, [
            {clientKey: 'c1', scopeKey: 'scope', senderRole: 'VISITOR', senderName: 'V', content: 'Hi', createdAt: 'bad-date', status: 'sending'},
            {clientKey: 'c2', scopeKey: 'scope', senderRole: 'VISITOR', senderName: 'V', content: 'Failed msg', createdAt: '2026-05-01T08:03:00Z', status: 'failed'},
        ], 'scope')).toHaveLength(3);

        for (const loc of ['vi', 'en', 'ja', 'fr' as 'vi'] as const) {
            // Delivered with valid and invalid timestamps
            const delivValid = resolveSupportMessageReceipt(
                [{id: 1, senderRole: 'VISITOR', senderName: 'V', content: 'x', createdAt: 't', deliveredAt: '2026-05-01T08:01:00Z'}],
                0,
                'VISITOR',
                loc,
            );
            expect(delivValid?.status).toBe('delivered');
            const delivNoClock = resolveSupportMessageReceipt(
                [{id: 1, senderRole: 'VISITOR', senderName: 'V', content: 'x', createdAt: 't', deliveredAt: 'invalid'}],
                0,
                'VISITOR',
                loc,
            );
            expect(delivNoClock?.status).toBe('delivered');

            // Seen with valid and invalid timestamps + ADMIN role default viewerName
            const seenAdmin = resolveSupportMessageReceipt(
                [{id: 1, senderRole: 'ADMIN', senderName: 'A', content: 'x', createdAt: 't', readAt: '2026-05-01T08:05:00Z', seenByName: ' '}],
                0,
                'ADMIN',
                loc,
            );
            expect(seenAdmin?.status).toBe('seen');
            const seenNoClock = resolveSupportMessageReceipt(
                [{id: 1, senderRole: 'VISITOR', senderName: 'V', content: 'x', createdAt: 't', readAt: 'invalid', seenByName: 'Ops'}],
                0,
                'VISITOR',
                loc,
            );
            expect(seenNoClock?.status).toBe('seen');
        }
    });

    it('covers remaining branches in course-helpers', () => {
        const sections = [
            {
                id: 1,
                title: 'S1',
                lessons: [
                    {id: 10, title: 'L1', completed: true, durationMinutes: 15},
                    {id: 11, title: 'L2', completed: true, durationMinutes: Number.NaN},
                ],
            },
        ] as never;
        expect(pickStartLesson(sections, null)).toBe(10);
        expect(neighbourLessons(sections, 999)).toEqual({prev: null, next: null});
        expect(lessonHref('/training', 'uav-101', null)).toBe('/training/uav-101');
        expect(lessonHref('/training', 'uav-101', 10)).toBe('/training/uav-101?lesson=10');
        expect(sumLessonMinutes([{durationMinutes: 10}, {durationMinutes: Number.NaN}])).toBe(10);
        expect(courseLessonProgress([]).percent).toBe(0);

        // Video link variants (YouTube + Vimeo 1/2/3/4 segments + invalid credentials/port)
        expect(isSupportedVideoLink('https://user:pass@youtube.com/watch?v=abcdefghijk')).toBe(false);
        expect(isSupportedVideoLink('https://youtube.com:8443/watch?v=abcdefghijk')).toBe(false);
        expect(isSupportedVideoLink('https://www.youtube.com/watch?v=abcdefghijk')).toBe(true);
        expect(isSupportedVideoLink('https://m.youtube.com/shorts/abcdefghijk')).toBe(true);
        expect(isSupportedVideoLink('https://youtu.be/abcdefghijk')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/123456')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/123456/abcdef')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/channels/staffpicks/123456')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/groups/uav/videos/123456')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/a/b/c/d/e')).toBe(false);
        expect(isSupportedVideoLink('https://example.com/v')).toBe(false);

        expect(isVideoEmbedUrl('https://www.youtube-nocookie.com/embed/abcdefghijk')).toBe(true);
        expect(isVideoEmbedUrl('https://player.vimeo.com/video/123456')).toBe(true);
        expect(isVideoEmbedUrl('http://player.vimeo.com/video/123456')).toBe(false);

        expect(isSupportedDocumentLink('https://docs.google.com/document/d/12345678901234567890/edit')).toBe(true);
        expect(isSupportedDocumentLink('https://drive.google.com/file/d/12345678901234567890/view')).toBe(true);
        expect(isSupportedDocumentLink('https://example.com/doc')).toBe(false);
        expect(isDocumentEmbedUrl('https://docs.google.com/document/d/123')).toBe(true);

        expect(pdfSpreadLabel([])).toBe('—');
        expect(pdfSpreadLabel([3])).toBe('3');
        expect(pdfSpreadLabel([1, 2])).toBe('1–2');
        expect(pdfBookSpread(5, 5, true)).toEqual([5]);
        expect(formatFileSize(-1)).toBe('');
    });
});
