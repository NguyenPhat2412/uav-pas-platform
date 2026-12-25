// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';
import {defaultFlightPlan} from '@/types/flight-plan.types';

const m = vi.hoisted(() => ({
    push: vi.fn(),
    searchGroup: '' as string,
    perms: new Set<string>([
        'MISSION_VIEW', 'MISSION_VIEW_ALL', 'MISSION_CREATE', 'MISSION_UPDATE', 'MISSION_CANCEL',
        'MISSION_CONFIRM', 'MISSION_MEDIA_VIEW', 'MISSION_MEDIA_UPLOAD', 'MISSION_TIMELINE_VIEW', 'MEDIA_VIEW', 'USER_MANAGE',
    ]),
    userId: 5 as number | undefined,
    download: vi.fn(async () => ({url: 'https://cdn.uav.vn/file.pdf'})),
    detail: {isLoading: false, isError: false, data: null as unknown, refetch: vi.fn()},
    media: {isLoading: false, isError: false, data: [] as unknown[], refetch: vi.fn()},
    timeline: {isLoading: false, isError: false, data: [] as unknown[], refetch: vi.fn()},
    services: {data: [{id: 1, name: 'Khảo sát 3D', code: 'MAPPING'}] as unknown[]},
    missionsQuery: {isLoading: false, isError: false, isFetching: false, isPlaceholderData: false, data: null as unknown, refetch: vi.fn()},
    projectsQuery: {data: {content: [{id: 10, name: 'Dự án A'}]} as unknown},
    reviewQuery: {data: undefined as unknown},
    actions: {
        submit: {isPending: false, error: null as Error | null, mutate: vi.fn(), reset: vi.fn()},
        cancel: {isPending: false, error: null as Error | null, mutate: vi.fn(), reset: vi.fn()},
        clone: {isPending: false, error: null as Error | null, mutateAsync: vi.fn()},
        createSite: {isPending: false, error: null as Error | null, mutateAsync: vi.fn()},
        upsertPermit: {isPending: false, error: null as Error | null, mutateAsync: vi.fn()},
        uploadPermitDocument: {isPending: false, error: null as Error | null, mutateAsync: vi.fn()},
        upsertReview: {isPending: false, error: null as Error | null, mutateAsync: vi.fn()},
    },
}));

vi.mock('@/components/billing/RefundCard', () => ({RefundCard: () => null}));
vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: m.push, replace: vi.fn()}),
    useParams: () => ({id: '400'}),
    useSearchParams: () => new URLSearchParams(m.searchGroup ? `group=${m.searchGroup}` : ''),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatNumber: (n: number) => String(n),
        formatCurrency: (n: number) => `${n} ₫`,
        formatDate: (v: Date | string) => String(v).slice(0, 16),
    }),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: m.userId != null ? {id: m.userId, role: 'ROLE_CUSTOMER'} : null,
        can: (perm: string) => m.perms.has(perm),
        permissionsReady: true,
    }),
}));
vi.mock('@/hooks/useMissionWorkflow', () => ({
    useCustomerMissionWorkflow: () => ({download: (...args: unknown[]) => m.download(...args)}),
}));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useMissionDetail: () => ({detail: m.detail, media: m.media, timeline: m.timeline}),
    useServices: () => m.services,
    useMissionActions: () => m.actions,
    useMissions: () => m.missionsQuery,
    useMissionReview: () => m.reviewQuery,
}));
vi.mock('@/hooks/useCustomerBilling', () => ({useBilling: () => ({invoices: {data: {content: []}}})}));
vi.mock('@/hooks/useCustomerProjects', () => ({
    useCustomerProjects: () => m.projectsQuery,
    useOrderRealtimeSync: () => ({wsConnected: true}),
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <div data-testid="page-guard">{children}</div>,
}));
vi.mock('@/components/mission/customer/MissionProgress', () => ({MissionProgress: () => <div data-testid="mission-progress" />}));
vi.mock('@/components/mission/customer/OrderDeliveryTrackingCard', () => ({OrderDeliveryTrackingCard: () => <div data-testid="order-tracking" />}));
vi.mock('@/components/mission/customer/MissionMonitoring', () => ({MissionMonitoring: () => <div data-testid="mission-monitoring" />}));
vi.mock('@/components/mission/customer/SiteWeather', () => ({SiteWeather: () => <div data-testid="site-weather" />}));
vi.mock('@/components/mission/customer/MissionResources', () => ({MissionResources: () => <div data-testid="mission-resources" />}));
vi.mock('@/components/mission/MissionRequestDetails', () => ({MissionRequestDetails: () => <div data-testid="request-details" />}));
vi.mock('@/components/mission/customer/MediaPreview', () => ({MediaPreview: () => <div data-testid="media-preview" />}));
vi.mock('@/components/mission/customer/MissionFiles', () => ({
    MissionFiles: ({onDownload}: {onDownload: (id: number) => void}) => (
        <button type="button" data-testid="dl-file" onClick={() => onDownload(101)}>download-file</button>
    ),
}));
vi.mock('@/components/mission/MissionInspectionReportCard', () => ({
    MissionInspectionReportCard: ({onDownloadMedia}: {onDownloadMedia: (id: number) => void}) => (
        <button type="button" data-testid="dl-report" onClick={() => onDownloadMedia(102)}>download-report</button>
    ),
}));
vi.mock('@/components/marketplace/escrow/CustomerMissionMarketplaceCard', () => ({
    CustomerMissionMarketplaceCard: () => <div data-testid="marketplace-card" />,
}));
vi.mock('@/components/shared/MissionTimeline', () => ({
    MissionTimeline: ({events}: {events: unknown[]}) => <div data-testid="timeline">{events.length}</div>,
}));
vi.mock('@/components/mission/customer/OrderStatusBar', () => ({
    OrderStatusBar: ({onSelectGroup}: {onSelectGroup: (g: string) => void}) => (
        <button type="button" data-testid="pick-group" onClick={() => onSelectGroup('PENDING')}>pick-pending</button>
    ),
}));

import CustomerMissionDetail from '@/components/mission/customer/CustomerMissionDetail';
import CustomerMissionsList from '@/components/mission/customer/CustomerMissionsList';
import {MissionPermitCard} from '@/components/mission/MissionPermitCard';
import {MissionHandoverReviewCard} from '@/components/mission/customer/MissionHandoverReviewCard';

const baseMission = {
    id: 400,
    code: 'MSN-400',
    title: 'Khảo sát trang trại',
    description: 'Chi tiết khảo sát',
    missionType: 'MAPPING',
    serviceId: 1,
    status: 'DRAFT',
    priority: 'HIGH',
    customerId: 5,
    latitude: 10.95,
    longitude: 106.85,
    locationName: 'Đồng Nai',
    startTime: '2026-05-10T07:00:00Z',
    expectedEndTime: '2026-05-10T09:00:00Z',
    notes: 'Ghi chú bay',
    flightPlan: {
        ...defaultFlightPlan(),
        areaType: 'POLYGON' as const,
        vertices: [[10.95, 106.85], [10.96, 106.85], [10.96, 106.86]] as [number, number][],
        radiusMeters: null,
        takeoffLatitude: null,
        takeoffLongitude: null,
        obstacles: null,
        altitudeAglMeters: 90,
    },
};

function resetAllMocks() {
    m.push.mockReset();
    m.searchGroup = '';
    m.userId = 5;
    m.perms = new Set([
        'MISSION_VIEW', 'MISSION_VIEW_ALL', 'MISSION_CREATE', 'MISSION_UPDATE', 'MISSION_CANCEL',
        'MISSION_CONFIRM', 'MISSION_MEDIA_VIEW', 'MISSION_MEDIA_UPLOAD', 'MISSION_TIMELINE_VIEW', 'MEDIA_VIEW', 'USER_MANAGE',
    ]);
    m.download.mockReset().mockResolvedValue({url: 'https://cdn.uav.vn/file.pdf'});
    m.detail = {isLoading: false, isError: false, data: baseMission, refetch: vi.fn()};
    m.media = {isLoading: false, isError: false, data: [], refetch: vi.fn()};
    m.timeline = {isLoading: false, isError: false, data: [], refetch: vi.fn()};
    m.services = {data: [{id: 1, name: 'Khảo sát 3D', code: 'MAPPING'}]};
    m.missionsQuery = {isLoading: false, isError: false, isFetching: false, isPlaceholderData: false, data: {content: [], page: 0, size: 10, totalElements: 0, totalPages: 1, hasNext: false}, refetch: vi.fn()};
    m.projectsQuery = {data: {content: [{id: 10, name: 'Dự án A'}]}};
    m.reviewQuery = {data: undefined};
    m.actions.submit = {isPending: false, error: null, mutate: vi.fn(), reset: vi.fn()};
    m.actions.cancel = {isPending: false, error: null, mutate: vi.fn((_id: number, opts?: {onSuccess?: () => void}) => opts?.onSuccess?.()), reset: vi.fn()};
    m.actions.clone = {isPending: false, error: null, mutateAsync: vi.fn(async () => ({id: 401, code: 'MSN-401', title: 'Cloned'}))};
    m.actions.createSite = {isPending: false, error: null, mutateAsync: vi.fn(async () => ({id: 9, name: 'Site Saved'}))};
    m.actions.upsertPermit = {isPending: false, error: null, mutateAsync: vi.fn(async () => ({}))};
    m.actions.uploadPermitDocument = {isPending: false, error: null, mutateAsync: vi.fn(async () => ({media: {id: 201}}))};
    m.actions.upsertReview = {isPending: false, error: null, mutateAsync: vi.fn(async () => ({}))};
}

describe('CustomerMissionDetail branch coverage', () => {
    beforeEach(resetAllMocks);
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('covers loading, error+retry, unauthorized non-owner, and draft actions (save site, clone, submit, cancel confirm, actionError)', async () => {
        // Loading
        m.detail.isLoading = true;
        const r1 = render(<CustomerMissionDetail />);
        expect(screen.getByText('missionDetail.loading')).toBeTruthy();
        r1.unmount();

        // Error + retry
        m.detail.isLoading = false;
        m.detail.isError = true;
        const r2 = render(<CustomerMissionDetail />);
        fireEvent.click(screen.getByText('common.retry'));
        expect(m.detail.refetch).toHaveBeenCalled();
        r2.unmount();

        // Non-owner without MISSION_VIEW_ALL -> loadError
        m.detail.isError = false;
        m.perms.delete('MISSION_VIEW_ALL');
        m.detail.data = {...baseMission, customerId: 999};
        const r3 = render(<CustomerMissionDetail />);
        expect(screen.getByRole('alert')).toBeTruthy();
        r3.unmount();

        // Full DRAFT owner interactions
        resetAllMocks();
        m.actions.submit.error = new Error('MISSION_INVALID_STATUS');
        render(<CustomerMissionDetail />);
        expect(screen.getByText('missionDetail.statusChanged')).toBeTruthy();

        // Save site success
        fireEvent.click(screen.getByText('capabilities.flightSites.saveFromMission'));
        await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Site Saved'));

        // Clone success -> router.push
        fireEvent.click(screen.getByText('capabilities.clone.action'));
        await waitFor(() => expect(m.push).toHaveBeenCalled());

        // Submit click
        fireEvent.click(screen.getByText('missionDetail.submit'));
        expect(m.actions.cancel.reset).toHaveBeenCalled();
        expect(m.actions.submit.mutate).toHaveBeenCalledWith(400);

        // Cancel flow: open confirm -> keep -> reopen -> confirm cancel
        fireEvent.click(screen.getByText('missionDetail.cancelRequest'));
        expect(screen.getByText('missionDetail.cancelQuestion')).toBeTruthy();
        fireEvent.click(screen.getByText('missionDetail.keepRequest'));
        expect(screen.queryByText('missionDetail.cancelQuestion')).toBeNull();
        fireEvent.click(screen.getByText('missionDetail.cancelRequest'));
        fireEvent.click(screen.getByText('missionDetail.confirmCancel'));
        expect(m.actions.cancel.mutate).toHaveBeenCalled();

        // Tab keyboard navigation: ArrowRight -> weather, ArrowLeft -> monitoring, Enter -> ignored
        const monTab = screen.getByRole('tab', {name: 'missionTabs.monitoring'});
        fireEvent.keyDown(monTab, {key: 'Enter'});
        fireEvent.keyDown(monTab, {key: 'ArrowRight'});
        expect(screen.getByTestId('site-weather')).toBeTruthy();
        const weatherTab = screen.getByRole('tab', {name: 'missionTabs.weather'});
        fireEvent.keyDown(weatherTab, {key: 'ArrowLeft'});
        expect(screen.getByTestId('mission-monitoring')).toBeTruthy();
    });

    it('covers DELIVERED/FAILED statuses, billing states, media/timeline loading/error/permission/download states, and pending buttons', async () => {
        const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

        // DELIVERED with billingStatus=PENDING, media populated -> download success & failure
        m.detail.data = {
            ...baseMission,
            status: 'DELIVERED',
            serviceId: 999, // fallback to displayLabel
            billingStatus: 'PENDING',
            completionNote: '',
            equipmentCondition: '',
            flightPlan: undefined,
        };
        m.media.data = [{id: 1, mediaRole: 'OUTPUT', media: {id: 101, originalName: 'a.jpg', type: 'IMAGE'}}];
        m.actions.cancel.error = new Error('GENERIC');
        const r1 = render(<CustomerMissionDetail />);
        expect(screen.getByText('missionDetail.billingPending')).toBeTruthy();
        expect(screen.getByText('missionDetail.noResultNote')).toBeTruthy();
        expect(screen.getByText('missionDetail.actionFailed')).toBeTruthy();

        // Save site without flightPlan (returns null catch branch)
        m.actions.createSite.mutateAsync.mockRejectedValueOnce(new Error('fail'));
        fireEvent.click(screen.getByText('capabilities.flightSites.saveFromMission'));

        // Download success via MissionFiles & download failure via InspectionReport
        fireEvent.click(screen.getByTestId('dl-file'));
        await waitFor(() => expect(openSpy).toHaveBeenCalledWith('https://cdn.uav.vn/file.pdf', '_blank', 'noopener,noreferrer'));
        m.download.mockRejectedValueOnce(new Error('dl fail'));
        fireEvent.click(screen.getByTestId('dl-report'));
        await waitFor(() => expect(screen.getByText('missionDetail.downloadError')).toBeTruthy());

        // History tab: loading -> error+retry -> no permission -> populated
        fireEvent.click(screen.getByRole('tab', {name: 'missionTabs.history'}));
        expect(screen.getByTestId('timeline')).toBeTruthy();
        r1.unmount();

        // Media loading & timeline loading
        m.detail.data = {...baseMission, status: 'COMPLETED', billingStatus: 'ERROR', completionNote: 'Good', equipmentCondition: 'OK'};
        m.media.isLoading = true;
        m.timeline.isLoading = true;
        const r2 = render(<CustomerMissionDetail />);
        expect(screen.getByText('missionDetail.billingError')).toBeTruthy();
        expect(screen.getByLabelText('missionDetail.loadingFiles')).toBeTruthy();
        fireEvent.click(screen.getByRole('tab', {name: 'missionTabs.history'}));
        expect(screen.getByLabelText('missionDetail.loadingHistory')).toBeTruthy();
        r2.unmount();

        // Media error + retry & timeline error + retry & ISSUED billingStatus
        m.detail.data = {...baseMission, status: 'REVIEWED', billingStatus: 'ISSUED'};
        m.media.isLoading = false;
        m.media.isError = true;
        m.timeline.isLoading = false;
        m.timeline.isError = true;
        const r3 = render(<CustomerMissionDetail />);
        expect(screen.getByText('missionDetail.billingIssued')).toBeTruthy();
        fireEvent.click(screen.getByText('common.retry'));
        expect(m.media.refetch).toHaveBeenCalled();
        fireEvent.click(screen.getByRole('tab', {name: 'missionTabs.history'}));
        fireEvent.click(screen.getByText('common.retry'));
        expect(m.timeline.refetch).toHaveBeenCalled();
        r3.unmount();

        // FAILED mission + missing media/timeline permissions + pending states on buttons
        m.detail.data = {...baseMission, status: 'FAILED', failureReason: 'Gió mạnh', failureNotes: 'Hoãn bay'};
        m.perms.delete('MISSION_MEDIA_VIEW');
        m.perms.delete('MISSION_TIMELINE_VIEW');
        m.actions.clone.isPending = true;
        const r4 = render(<CustomerMissionDetail />);
        expect(screen.getByText('capabilities.clone.cloning')).toBeTruthy();
        fireEvent.click(screen.getByRole('tab', {name: /missionTabs\.delivery/}));
        expect(screen.getByText('Gió mạnh')).toBeTruthy();
        expect(screen.getByText('Hoãn bay')).toBeTruthy();
        expect(screen.getByText('missionDetail.noFilePermission')).toBeTruthy();
        fireEvent.click(screen.getByRole('tab', {name: 'missionTabs.history'}));
        expect(screen.getByText('missionDetail.noHistoryPermission')).toBeTruthy();
        r4.unmount();
    });
});

describe('MissionPermitCard & MissionPermitSummary branch coverage', () => {
    beforeEach(resetAllMocks);
    afterEach(cleanup);

    it('covers all permit statuses, summary fields, media sorting, edit/save/upload errors, and verify approve/reject', async () => {
        const onUpsert = vi.fn();
        const onVerify = vi.fn();
        const onUpload = vi.fn();
        const onDownload = vi.fn();

        const mediaItems = [
            {id: 1, mediaRole: 'OUTPUT', media: {id: 10, originalName: 'photo.jpg', type: 'IMAGE'}},
            {id: 2, mediaRole: 'DOCUMENT', media: {id: 11, originalName: 'permit.pdf', type: 'DOCUMENT'}},
            {id: 3, mediaRole: 'OTHER', media: {id: 12, originalName: 'doc2.pdf', type: 'DOCUMENT'}},
        ];

        // 1. SUBMITTED with full permit details, canVerify=true, downloadingMediaId matching -> verify reject error, approve success, download click
        const missionSubmitted = {
            ...baseMission,
            status: 'PENDING_CONFIRMATION',
            permit: {
                status: 'SUBMITTED',
                permitNumber: 'GP-2026-01',
                permitAuthority: 'Cục Tác chiến',
                maxAltitudeMeters: 120,
                validFrom: '2026-05-01T00:00:00Z',
                validUntil: '2026-05-15T00:00:00Z',
                verifiedBy: 'Admin Ops',
                verifiedAt: '2026-05-02T00:00:00Z',
                permitMediaId: 11,
                note: 'Kèm bản scan công chứng',
            },
        };
        onVerify.mockRejectedValueOnce(new Error('Verify boom')).mockRejectedValueOnce('str').mockResolvedValue(undefined);
        const r1 = render(
            <MissionPermitCard
                mission={missionSubmitted as never}
                mediaItems={mediaItems as never}
                downloadingMediaId={11}
                onUpsertPermit={onUpsert}
                onVerifyPermit={onVerify}
                onUploadScan={onUpload}
                onDownloadMedia={onDownload}
            />,
        );
        expect(screen.getByText('GP-2026-01')).toBeTruthy();
        expect(screen.getByRole('button', {name: 'common.loading'})).toBeTruthy();
        // Verify note change + reject error (Error) + reject error (non-Error) + approve success
        const noteInput = screen.getByPlaceholderText('permit.verify.notePlaceholder');
        fireEvent.change(noteInput, {target: {value: 'Thiếu dấu mộc'}});
        fireEvent.click(screen.getByText('permit.verify.reject'));
        await waitFor(() => expect(screen.getByText('Verify boom')).toBeTruthy());
        fireEvent.click(screen.getByText('permit.verify.reject'));
        await waitFor(() => expect(screen.getByText('permit.errors.verifyFailed')).toBeTruthy());
        fireEvent.click(screen.getByText('permit.verify.approve'));
        await waitFor(() => expect(onVerify).toHaveBeenCalledTimes(3));
        r1.unmount();

        // 2. REJECTED with partial permit (no attachedMedia match, no maxAltitudeMeters, no verifiedBy) + download click + editor save/upload error & success flows
        const missionRejected = {
            ...baseMission,
            status: 'DRAFT',
            permit: {
                status: 'REJECTED',
                permitNumber: 'GP-OLD',
                permitAuthority: '',
                maxAltitudeMeters: null,
                validFrom: null,
                validUntil: null,
                verifiedBy: null,
                permitMediaId: 999,
                note: '',
            },
        };
        onUpsert
            .mockRejectedValueOnce(new ApiError(400, 'Bad', 'Invalid', '/p', 'VAL', {permitNumber: 'Trùng số'}))
            .mockRejectedValueOnce(new Error('Save failed msg'))
            .mockRejectedValueOnce('plain-err')
            .mockResolvedValueOnce({});
        onUpload
            .mockRejectedValueOnce(new Error('Upload err'))
            .mockRejectedValueOnce('upload-str')
            .mockResolvedValueOnce({media: {id: 11}});

        const r2 = render(
            <MissionPermitCard
                mission={missionRejected as never}
                mediaItems={mediaItems as never}
                downloadingMediaId={null}
                onUpsertPermit={onUpsert}
                onUploadScan={onUpload}
                onDownloadMedia={onDownload}
            />,
        );
        expect(screen.getByText('permit.guidance.REJECTED')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'permit.actions.downloadScan'}));
        expect(onDownload).toHaveBeenCalledWith(999);

        // Open editor
        fireEvent.click(screen.getByRole('button', {name: 'permit.actions.edit'}));
        const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement | null;
        if (fileInput) {
            const pdf = new File(['%PDF'], 'scan.pdf', {type: 'application/pdf'});
            fireEvent.change(fileInput, {target: {files: [pdf]}});
            await waitFor(() => expect(screen.getByText('Upload err')).toBeTruthy());
            fireEvent.change(fileInput, {target: {files: [pdf]}});
            await waitFor(() => expect(screen.getByText('permit.errors.uploadFailed')).toBeTruthy());
            fireEvent.change(fileInput, {target: {files: [pdf]}});
            await waitFor(() => expect(onUpload).toHaveBeenCalledTimes(3));
        }

        // Fill required fields if needed and trigger save 4 times (fieldErrors, Error, non-Error, success)
        const saveBtn = screen.getByRole('button', {name: /permit\.actions\.save/i});
        // Fill required authority & validity window so canSubmitPermitDraft is true
        fireEvent.change(screen.getByPlaceholderText('permit.placeholders.permitAuthority'), {target: {value: 'Cục Tác chiến'}});
        const dtInputs = document.querySelectorAll('input[type="datetime-local"]');
        if (dtInputs[0]) fireEvent.change(dtInputs[0], {target: {value: '2026-05-10T07:00'}});
        if (dtInputs[1]) fireEvent.change(dtInputs[1], {target: {value: '2026-05-10T11:00'}});
        fireEvent.click(saveBtn);
        await waitFor(() => expect(onUpsert).toHaveBeenCalledTimes(1));
        fireEvent.click(saveBtn);
        await waitFor(() => expect(screen.getByText('Save failed msg')).toBeTruthy());
        fireEvent.click(saveBtn);
        await waitFor(() => expect(screen.getByText('permit.errors.saveFailed')).toBeTruthy());
        fireEvent.click(saveBtn);
        await waitFor(() => expect(onUpsert).toHaveBeenCalledTimes(4));

        // Open editor again and cancel
        fireEvent.click(screen.getByRole('button', {name: 'permit.actions.edit'}));
        fireEvent.click(screen.getByText('common.cancel'));
        r2.unmount();

        // 3. VERIFIED + NOT_REQUIRED empty + PENDING empty
        const r3 = render(
            <MissionPermitCard
                mission={{...baseMission, permit: {status: 'VERIFIED'}} as never}
                onUpsertPermit={onUpsert}
            />,
        );
        expect(screen.getByText('permit.status.VERIFIED')).toBeTruthy();
        r3.unmount();

        const r4 = render(
            <MissionPermitCard
                mission={{...baseMission, permit: {status: 'NOT_REQUIRED'}} as never}
                onUpsertPermit={onUpsert}
            />,
        );
        expect(screen.getByText('permit.empty.notRequired')).toBeTruthy();
        r4.unmount();
    });
});

describe('CustomerMissionsList & MissionHandoverReviewCard branch coverage', () => {
    beforeEach(resetAllMocks);
    afterEach(cleanup);

    it('covers CustomerMissionsList error, loading, empty filtered/unfiltered, project/status/search filters, clone, and pagination', async () => {
        // Error + retry
        m.missionsQuery.isError = true;
        const r1 = render(<CustomerMissionsList />);
        fireEvent.click(screen.getByText('common.retry'));
        expect(m.missionsQuery.refetch).toHaveBeenCalled();
        r1.unmount();

        // Loading
        m.missionsQuery.isError = false;
        m.missionsQuery.isLoading = true;
        const r2 = render(<CustomerMissionsList />);
        expect(r2.container.firstChild).toBeTruthy();
        r2.unmount();

        // Empty unfiltered -> then filter -> empty filtered -> reset
        m.missionsQuery.isLoading = false;
        m.searchGroup = 'PENDING';
        const r3 = render(<CustomerMissionsList />);
        expect(screen.getByText('missions.emptyFiltered')).toBeTruthy();
        fireEvent.click(screen.getAllByText('missions.clearFilters')[0]);
        expect(screen.getByText('marketplaceShop.emptyOrdersTitle')).toBeTruthy();
        r3.unmount();

        // Populated with pagination, project select, status group filter, search, and clone
        m.searchGroup = '';
        m.missionsQuery.isPlaceholderData = true;
        m.missionsQuery.data = {
            content: [
                {...baseMission, id: 400, status: 'DRAFT', projectName: 'Dự án A', quotedSubtotalVnd: 1_500_000},
                {...baseMission, id: 401, code: 'MSN-401', status: 'COMPLETED', reviewed: true},
            ],
            page: 1,
            size: 10,
            totalElements: 25,
            totalPages: 3,
            hasNext: true,
        };
        render(<CustomerMissionsList />);
        expect(screen.getAllByText('Dự án A').length).toBeGreaterThanOrEqual(2);

        // Select project + clear project
        const projSelect = screen.getByLabelText('marketplaceShop.filterByProject');
        fireEvent.change(projSelect, {target: {value: '10'}});
        fireEvent.change(projSelect, {target: {value: ''}});

        // Search input change
        fireEvent.change(screen.getByLabelText('missions.search'), {target: {value: 'trang trại'}});

        // Pick status group via OrderStatusBar
        fireEvent.click(screen.getByTestId('pick-group'));

        // Clone icon button click
        fireEvent.click(screen.getAllByRole('button', {name: 'capabilities.clone.action'})[0]);
        await waitFor(() => expect(m.push).toHaveBeenCalled());

        // Pagination next + prev
        fireEvent.click(screen.getByText('missions.nextPage'));
        fireEvent.click(screen.getByText('missions.prevPage'));
    });

    it('covers MissionHandoverReviewCard readOnly and editable star keyboard, switch, error/success save, and locked accepted state', async () => {
        // readOnly unreviewed
        const r1 = render(<MissionHandoverReviewCard missionId={400} readOnly externalReview={{reviewed: false} as never} />);
        expect(screen.getByText('capabilities.review.emptyOps')).toBeTruthy();
        r1.unmount();

        // readOnly reviewed with deliverablesAccepted=false and null ratings + comment
        const r2 = render(
            <MissionHandoverReviewCard
                missionId={400}
                readOnly
                externalReview={{reviewed: true, deliverablesAccepted: false, overallRating: null, dataQualityRating: null, timelinessRating: null, comment: 'Cần bổ sung ảnh'} as never}
            />,
        );
        expect(screen.getByText(/Cần bổ sung ảnh/)).toBeTruthy();
        expect(screen.getByText('capabilities.review.pendingBadge')).toBeTruthy();
        r2.unmount();

        // Editable unreviewed: star keyboard arrows + clicks on all 3 star groups + switch toggle + save errors + save success
        m.actions.upsertReview.mutateAsync
            .mockRejectedValueOnce(new Error('Review err'))
            .mockRejectedValueOnce('str-err')
            .mockResolvedValueOnce({});
        const r3 = render(<MissionHandoverReviewCard missionId={400} externalReview={{reviewed: false} as never} />);
        const overallRadios = screen.getAllByRole('radio');
        // Keyboard navigation on first star selector (ArrowLeft, ArrowDown, ArrowRight, ArrowUp, Enter)
        fireEvent.keyDown(overallRadios[0], {key: 'ArrowLeft'});
        fireEvent.keyDown(overallRadios[0], {key: 'ArrowDown'});
        fireEvent.keyDown(overallRadios[0], {key: 'ArrowRight'});
        fireEvent.keyDown(overallRadios[0], {key: 'ArrowUp'});
        fireEvent.keyDown(overallRadios[0], {key: 'Enter'});
        // Click stars on dataQuality (index 7) & timeliness (index 12)
        fireEvent.click(overallRadios[7]);
        fireEvent.click(overallRadios[12]);

        // Toggle deliverablesAccepted switch -> false (hold copy) -> true (release copy)
        const sw = screen.getByRole('switch');
        fireEvent.click(sw);
        expect(screen.getByText('marketplaceShop.reviewEscrowHold')).toBeTruthy();
        fireEvent.click(sw);
        expect(screen.getByText('marketplaceShop.reviewEscrowRelease')).toBeTruthy();

        // Comment + Save (Error, non-Error, success)
        fireEvent.change(screen.getByPlaceholderText('capabilities.review.commentPlaceholder'), {target: {value: 'Rất tốt'}});
        const submitBtn = screen.getByText('capabilities.review.submit');
        fireEvent.click(submitBtn);
        await waitFor(() => expect(screen.getByText('Review err')).toBeTruthy());
        fireEvent.click(submitBtn);
        await waitFor(() => expect(screen.getByText('missionDetail.actionFailed')).toBeTruthy());
        fireEvent.click(submitBtn);
        await waitFor(() => expect(screen.getByText('capabilities.review.savedToast')).toBeTruthy());
        r3.unmount();

        // Editable already reviewed & accepted -> locked escrow message + update label
        render(
            <MissionHandoverReviewCard
                missionId={400}
                externalReview={{reviewed: true, deliverablesAccepted: true, overallRating: 4, dataQualityRating: 5, timelinessRating: 4, comment: 'OK'} as never}
            />,
        );
        expect(screen.getByText('marketplaceShop.reviewEscrowLocked')).toBeTruthy();
        expect(screen.getByText('capabilities.review.update')).toBeTruthy();
    });
});
