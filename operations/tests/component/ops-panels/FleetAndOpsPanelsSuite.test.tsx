// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';
import {UavPanel} from '@/components/uav/UavPanel';
import {UavLifecyclePanel} from '@/components/uav/UavLifecyclePanel';
import {UavHealthAnalyticsSection} from '@/components/uav/UavHealthAnalyticsSection';
import {StationPanel} from '@/components/station/StationPanel';
import {MediaPanel} from '@/components/media/MediaPanel';
import {EquipmentPanel} from '@/components/inventory/EquipmentPanel';
import OperationsOverviewPanel from '@/components/dashboard/OperationsOverviewPanel';
import {OperationsHome} from '@/components/dashboard/OperationsHome';
import {AuditPanel} from '@/components/audit/AuditPanel';
import {useCollection} from '@/hooks/useCollection';
import {useUav, useUavHealthAnalytics, useUavHistory, useUavMutations} from '@/hooks/useUavs';
import {useStation, useStationMutations} from '@/hooks/useStations';
import {useMediaMutations} from '@/hooks/useMedia';
import {useEquipmentMutations, useInventoryHistory} from '@/hooks/useInventory';
import {useOperationsOverview} from '@/hooks/useOperationsOverview';
import {useMyProviderFleet, useMyProviderWallet, useProviderOrders} from '@/hooks/useMarketplace';
import {useFleetTelemetry} from '@/hooks/useTelemetry';
import {useStationsWeather} from '@/hooks/useWeather';

const replaceMock = vi.fn();
let isAuth = true;

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: vi.fn(), replace: replaceMock}),
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: { href: string; children: ReactNode } & Record<string, unknown>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: isAuth ? {id: 1, username: 'ops', role: 'ROLE_OPERATOR'} : null,
        isAuthenticated: isAuth,
        isLoading: false,
        permissionsReady: true,
        can: () => true,
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string) => k,
        locale: 'vi',
        formatDate: () => '2026-05-01',
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/components/layout/AppShell', () => ({
    AppShell: ({children}: { children: ReactNode }) => <div data-testid="app-shell">{children}</div>,
}));

vi.mock('@/components/weather/HomeWeatherWidget', () => ({
    HomeWeatherWidget: () => <div data-testid="home-weather"/>,
}));

vi.mock('@/hooks/useCollection', () => ({useCollection: vi.fn()}));
vi.mock('@/hooks/useUavs', () => ({
    useUav: vi.fn(),
    useUavHistory: vi.fn(),
    useUavMutations: vi.fn(),
    useUavHealthAnalytics: vi.fn(),
}));
vi.mock('@/hooks/useStations', () => ({
    useStation: vi.fn(),
    useStationMutations: vi.fn(),
}));
vi.mock('@/hooks/useMedia', () => ({useMediaMutations: vi.fn()}));
vi.mock('@/hooks/useInventory', () => ({
    useEquipmentMutations: vi.fn(),
    useInventoryHistory: vi.fn(),
}));
vi.mock('@/hooks/useOperationsOverview', () => ({useOperationsOverview: vi.fn()}));
vi.mock('@/hooks/useMarketplace', () => ({
    useMyProviderFleet: vi.fn(),
    useMyProviderProfile: () => ({data: {userId: 1}}),
    useMyProviderWallet: vi.fn(),
    useProviderOrders: vi.fn(),
}));
vi.mock('@/hooks/useTelemetry', () => ({useFleetTelemetry: vi.fn()}));
vi.mock('@/hooks/useWeather', () => ({useStationsWeather: vi.fn()}));

const sampleUavs = [
    {id: 10, model: 'DJI M30T', serialNumber: 'SN-M30-01', manufacturer: 'DJI', status: 'AVAILABLE', stationId: 1, stationName: 'Trạm HN'},
    {id: 11, model: 'WingtraOne', serialNumber: 'SN-VTOL-02', manufacturer: 'Wingtra', status: 'MAINTENANCE', stationId: 1, stationName: 'Trạm HN'},
];
const sampleStations = [
    {id: 1, code: 'ST-HN', name: 'Trạm Hà Nội', address: 'Hà Nội', latitude: 21.02, longitude: 105.8, status: 'ACTIVE', description: 'Main'},
    {id: 2, code: 'ST-HCM', name: 'Trạm HCM', address: 'TP.HCM', latitude: 10.77, longitude: 106.7, status: 'ACTIVE', description: 'South'},
];
const sampleEquipment = [
    {id: 30, name: 'Pin TB30', type: 'BATTERY', serialNumber: 'BAT-01', stationId: 1, stationName: 'Trạm HN', quantity: 10, availableQuantity: 8, reservedQuantity: 2},
];
const sampleMedia = [
    {id: 40, originalName: 'aerial.png', contentType: 'image/png', size: 4096, type: 'IMAGE', confirmed: true, uploadedBy: 'pilot', visibility: 'PRIVATE'},
    {id: 41, originalName: 'flight.mp4', contentType: 'video/mp4', size: 8192, type: 'VIDEO', confirmed: false, uploadedBy: 'pilot', visibility: 'PUBLIC'},
];
const sampleAudit = [
    {id: 50, createdAt: '2026-05-01T10:00:00Z', actorUsername: 'ops', action: 'MISSION_START', entityType: 'MISSION', entityId: 99, details: 'Started flight'},
];

describe('FleetAndOpsPanelsSuite', () => {
    const createUavAsync = vi.fn().mockResolvedValue({id: 12});
    const maintenanceUavAsync = vi.fn().mockResolvedValue(sampleUavs[1]);
    const recoverUavAsync = vi.fn().mockResolvedValue(sampleUavs[0]);
    const assignUavAsync = vi.fn().mockResolvedValue(sampleUavs[0]);

    const createStationAsync = vi.fn().mockResolvedValue({id: 3});
    const updateStationAsync = vi.fn().mockResolvedValue(sampleStations[0]);
    const setStationStatusAsync = vi.fn().mockResolvedValue(sampleStations[0]);
    const removeStationAsync = vi.fn().mockResolvedValue(true);

    const uploadMediaAsync = vi.fn();
    const confirmMediaAsync = vi.fn().mockResolvedValue({});
    const removeMediaAsync = vi.fn().mockResolvedValue({});
    const openMediaAsync = vi.fn().mockResolvedValue({url: 'https://cdn.example.com/aerial.png'});

    const createEquipAsync = vi.fn().mockResolvedValue({id: 31});
    const moveEquipAsync = vi.fn().mockResolvedValue({});

    beforeEach(() => {
        isAuth = true;
        window.history.replaceState({}, '', '/operations/uavs');
        vi.clearAllMocks();
        HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
            this.open = true;
        });
        HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
            this.open = false;
        });

        vi.mocked(useCollection).mockImplementation((kind: string) => {
            const map: Record<string, unknown[]> = {
                uavs: sampleUavs,
                stations: sampleStations,
                equipment: sampleEquipment,
                media: sampleMedia,
                audit: sampleAudit,
            };
            return {
                data: map[kind] ?? [],
                isPending: false,
                isError: false,
                error: null,
                refetch: vi.fn().mockResolvedValue({isError: false}),
            } as never;
        });

        vi.mocked(useUav).mockReturnValue({
            data: sampleUavs[0],
            isPending: false,
            error: null,
            refetch: vi.fn().mockResolvedValue({isError: false}),
        } as never);
        vi.mocked(useUavHistory).mockReturnValue({
            data: {content: [{id: 1, fromStatus: 'AVAILABLE', toStatus: 'MAINTENANCE', createdAt: '2026-05-01T09:00:00Z', changedBy: 'ops', reason: 'Check'}], totalPages: 2},
            isPending: false,
            error: null,
            refetch: vi.fn().mockResolvedValue({isError: false}),
        } as never);
        vi.mocked(useUavMutations).mockReturnValue({
            create: {mutateAsync: createUavAsync, isPending: false, error: null},
            update: {mutateAsync: vi.fn(), isPending: false, error: null},
            maintenance: {mutateAsync: maintenanceUavAsync},
            recover: {mutateAsync: recoverUavAsync},
            assign: {mutateAsync: assignUavAsync},
        } as never);
        vi.mocked(useUavHealthAnalytics).mockReturnValue({
            data: {
                averageHealthScore: 84,
                optimalCount: 1,
                attentionCount: 1,
                criticalCount: 0,
                profiles: [
                    {uavId: 10, model: 'DJI M30T', serialNumber: 'SN-M30-01', airframeClass: 'QUADCOPTER_RTK', healthScore: 90, healthTier: 'OPTIMAL', batteryStateOfHealthPct: 92, motorHealthPct: 95, totalFlightHours: 42, completedMissionsCount: 18, estimatedBatteryCycles: 60, predictedRemainingHours: 120, recommendation: 'Nominal'},
                    {uavId: 11, model: 'WingtraOne', serialNumber: 'SN-VTOL-02', airframeClass: 'VTOL_FIXED_WING', healthScore: 70, healthTier: 'ATTENTION', batteryStateOfHealthPct: 75, motorHealthPct: 80, totalFlightHours: 110, completedMissionsCount: 40, estimatedBatteryCycles: 180, predictedRemainingHours: 12, recommendation: 'Service soon'},
                ],
            },
            isLoading: false,
            isError: false,
        } as never);

        vi.mocked(useStation).mockReturnValue({
            data: sampleStations[0],
            isPending: false,
            error: null,
            refetch: vi.fn().mockResolvedValue({}),
        } as never);
        vi.mocked(useStationMutations).mockReturnValue({
            create: {mutateAsync: createStationAsync, isPending: false, error: null},
            update: {mutateAsync: updateStationAsync, isPending: false, error: null},
            setStatus: {mutateAsync: setStationStatusAsync, isPending: false, error: null},
            remove: {mutateAsync: removeStationAsync, isPending: false, error: null, reset: vi.fn()},
        } as never);
        vi.mocked(useStationsWeather).mockReturnValue({data: [], isPending: false, fetchStatus: 'idle'} as never);

        uploadMediaAsync.mockImplementation(async ({onStep}: { onStep?: (s: string, a?: { id: number }) => void }) => {
            onStep?.('registering');
            onStep?.('uploading', {id: 42});
            onStep?.('confirming');
            return {id: 42};
        });
        vi.mocked(useMediaMutations).mockReturnValue({
            upload: {mutateAsync: uploadMediaAsync, isPending: false, error: null, reset: vi.fn()},
            confirm: {mutateAsync: confirmMediaAsync, isPending: false, error: null, reset: vi.fn()},
            remove: {mutateAsync: removeMediaAsync, isPending: false, error: null, reset: vi.fn()},
            open: {mutateAsync: openMediaAsync, isPending: false, error: null, reset: vi.fn()},
        } as never);

        vi.mocked(useEquipmentMutations).mockReturnValue({
            create: {mutateAsync: createEquipAsync, isPending: false, error: null},
            move: {mutateAsync: moveEquipAsync, isPending: false, error: null},
        } as never);
        vi.mocked(useInventoryHistory).mockReturnValue({
            data: {content: [{id: 1, createdAt: '2026-05-01T10:00:00Z', equipmentName: 'Pin TB30', type: 'STOCK_IN', quantity: 5, fromStationId: null, toStationId: 1, actor: 'ops', note: 'New batch'}], totalPages: 2},
            isPending: false,
            error: null,
        } as never);

        vi.mocked(useOperationsOverview).mockReturnValue({
            summary: {availableUavs: 2},
            missions: {totalMissions: 5, inProgressMissions: 1, pendingMissions: 2},
            error: new Error('Partial'),
        } as never);
        vi.mocked(useMyProviderFleet).mockReturnValue({data: {uavs: [{status: 'AVAILABLE'}]}} as never);
        vi.mocked(useMyProviderWallet).mockReturnValue({
            data: {availableBalanceVnd: 18450000, escrowHeldVnd: 4800000, pendingPayoutVnd: 0, totalEarnedVnd: 42600000},
        } as never);
        vi.mocked(useProviderOrders).mockReturnValue({data: [{requestedDate: new Date().toISOString(), status: 'IN_PROGRESS'}]} as never);
        vi.mocked(useFleetTelemetry).mockReturnValue({data: [{uavId: 10, stale: false, batteryPct: 87}]} as never);
    });

    afterEach(cleanup);

    it('exercises UavPanel, UavHealthAnalyticsSection, and UavLifecyclePanel (create, drawer, tabs, maintenance, transfer, errors)', async () => {
        const {container} = render(<UavPanel/>);

        // Open create form & submit
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uav.add'}));
        fireEvent.change(container.querySelector('#uav-model')!, {target: {value: 'Matrice 350'}});
        fireEvent.change(container.querySelector('#uav-serial')!, {target: {value: 'SN-350-99'}});
        fireEvent.change(container.querySelector('#uav-maker')!, {target: {value: 'DJI'}});
        fireEvent.change(document.getElementById('uav-registration')!, {target: {value: 'VN-01'}});
        fireEvent.change(document.getElementById('uav-weight')!, {target: {value: '9.2'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uav.create'}));
        await waitFor(() => expect(createUavAsync).toHaveBeenCalled());

        // Open detail drawer from merged UAV table action button (no fake 3D mockup inside drawer)
        fireEvent.click(screen.getAllByRole('button', {name: 'opsAssets.uav.openDetail'})[0]);
        expect(screen.getByText('opsAssets.uav.detailTitle')).toBeTruthy();
        expect(screen.queryByTestId('uav-3d')).toBeNull();

        // Switch tabs: maintenance -> enter maintenance -> submit reason
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.maintenance'}));
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uavLifecycle.enterMaintenance'}));
        fireEvent.change(container.querySelector('#uav-change-reason')!, {target: {value: 'Motor bearing noise'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uavLifecycle.submit.maintenance'}));
        await waitFor(() => expect(maintenanceUavAsync).toHaveBeenCalled());

        // Switch tab: assignment -> transfer to ST-HCM
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.assignment'}));
        fireEvent.change(container.querySelector('#uav-station')!, {target: {value: '2'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uavLifecycle.confirmStation'}));
        await waitFor(() => expect(assignUavAsync).toHaveBeenCalled());

        // Switch tab: activity
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.uav.tabs.activity'}));

        // Standalone UavLifecyclePanel error + stale reload path
        const onRefresh = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        recoverUavAsync.mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN', 'Denied'));
        render(
            <UavLifecyclePanel
                uav={sampleUavs[1] as never}
                mode="maintenance"
                stations={sampleStations as never}
                canReadStations
                onRefresh={onRefresh}
                onBusy={vi.fn()}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uavLifecycle.completeMaintenance'}));
        fireEvent.change(screen.getByLabelText(/opsAssets\.uavLifecycle\.label/), {target: {value: 'Fixed'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.uavLifecycle.submit.complete'}));
        const reloadBtn = await screen.findByRole('button', {name: 'opsAssets.uavLifecycle.reloadStatus'});
        fireEvent.click(reloadBtn);
        await waitFor(() => expect(onRefresh).toHaveBeenCalledTimes(2));

        // Loading state of UavHealthAnalyticsSection
        vi.mocked(useUavHealthAnalytics).mockReturnValueOnce({isLoading: true} as never);
        render(<UavHealthAnalyticsSection/>);
    });

    it('exercises StationPanel and StationFormDrawer (create, detail tabs, status update, edit, remove)', async () => {
        const {container} = render(<StationPanel/>);
        expect(screen.getByText('ST-HN')).toBeTruthy();

        // Create station via modal dialog with interactive location picker (no raw lat/lng number inputs)
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.station.create'}));
        expect(screen.getByRole('dialog')).toBeTruthy();
        expect(screen.getByTestId('station-location-picker')).toBeTruthy();
        expect(container.querySelector('#station-lat')).toBeNull();
        expect(container.querySelector('#station-lng')).toBeNull();
        fireEvent.change(container.querySelector('#station-code')!, {target: {value: 'ST-DN'}});
        fireEvent.change(container.querySelector('#station-name')!, {target: {value: 'Trạm Đà Nẵng'}});
        fireEvent.change(container.querySelector('#station-address')!, {target: {value: 'Đà Nẵng'}});
        const stationCreateBtns = screen.getAllByRole('button', {name: 'opsAssets.station.create'});
        fireEvent.click(stationCreateBtns[stationCreateBtns.length - 1]);
        await waitFor(() => expect(createStationAsync).toHaveBeenCalled());

        // Open station detail drawer
        fireEvent.click(screen.getAllByRole('button', {name: 'opsAssets.shared.openDetail'})[0]);
        expect(screen.getByText('opsAssets.station.detailTitle')).toBeTruthy();

        // Change status
        fireEvent.change(container.querySelector('#station-status-select')!, {target: {value: 'MAINTENANCE'}});
        await waitFor(() => expect(setStationStatusAsync).toHaveBeenCalled());

        // Edit station & save
        const editBtns = screen.getAllByRole('button', {name: 'opsAssets.station.edit'});
        fireEvent.click(editBtns[editBtns.length - 1]);
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.station.save'}));
        await waitFor(() => expect(updateStationAsync).toHaveBeenCalled());

        // Remove station (deactivated branch)
        const removeBtns = screen.getAllByRole('button', {name: 'opsAssets.station.remove'});
        fireEvent.click(removeBtns[removeBtns.length - 1]);
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.station.confirmRemove'}));
        await waitFor(() => expect(removeStationAsync).toHaveBeenCalled());
    });

    it('exercises MediaPanel (upload, confirm, reupload, preview, delete, filters)', async () => {
        const {container} = render(<MediaPanel/>);

        // Upload new file via upload modal
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.media.uploadAction'}));
        const uploadInput = container.querySelector('#media-upload-file') as HTMLInputElement;
        fireEvent.change(uploadInput, {target: {files: [new File(['img'], 'new.png', {type: 'image/png'})]}});
        fireEvent.submit(container.querySelector('#media-upload-form')!);
        await waitFor(() => expect(uploadMediaAsync).toHaveBeenCalled());

        // Preview confirmed image
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.media.viewDownload'}));
        expect(await screen.findByAltText('aerial.png')).toBeTruthy();

        // Confirm pending video
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.media.confirm'}));
        await waitFor(() => expect(confirmMediaAsync).toHaveBeenCalledWith(41));

        // Delete media flow
        fireEvent.click(screen.getAllByRole('button', {name: 'opsAssets.media.delete'})[0]);
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.media.confirmDelete'}));
        await waitFor(() => expect(removeMediaAsync).toHaveBeenCalledWith(40));

        // Search & type filter
        fireEvent.change(screen.getByLabelText('opsAssets.media.search'), {target: {value: 'aerial'}});
        fireEvent.change(screen.getByLabelText('opsAssets.media.typeFilter'), {target: {value: 'IMAGE'}});
    });

    it('exercises EquipmentPanel, OperationsOverviewPanel, OperationsHome, and AuditPanel', async () => {
        const {container} = render(
            <div>
                <EquipmentPanel/>
                <OperationsOverviewPanel/>
                <OperationsHome/>
                <AuditPanel/>
            </div>,
        );

        // Create equipment via modal
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.equipment.create'}));
        fireEvent.change(container.querySelector('#equipment-name')!, {target: {value: 'Bộ sạc BS65'}});
        fireEvent.change(container.querySelector('#equipment-serial')!, {target: {value: 'CHG-01'}});
        const equipCreateBtns = screen.getAllByRole('button', {name: 'opsAssets.equipment.create'});
        fireEvent.click(equipCreateBtns[equipCreateBtns.length - 1]);
        await waitFor(() => expect(createEquipAsync).toHaveBeenCalled());

        // Record inventory transfer movement via modal
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.equipment.recordMovement'}));
        fireEvent.change(container.querySelector('#movement-equipment')!, {target: {value: '30'}});
        fireEvent.change(container.querySelector('#movement-action')!, {target: {value: 'transfer'}});
        fireEvent.change(container.querySelector('#movement-quantity')!, {target: {value: '2'}});
        fireEvent.change(container.querySelector('#movement-station')!, {target: {value: '2'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.equipment.record'}));
        await waitFor(() => expect(moveEquipAsync).toHaveBeenCalled());

        // AuditPanel & Overview & Home rendered
        expect(screen.getByText('Started flight')).toBeTruthy();
        expect(screen.getByTestId('home-weather')).toBeTruthy();

        // Unauthenticated OperationsOverviewPanel shows authenticating loader (redirect owned by OperationsPortalFrame)
        cleanup();
        isAuth = false;
        render(<OperationsOverviewPanel/>);
        expect(screen.getByText('opsMissions.overview.authenticating')).toBeTruthy();
    });
});
