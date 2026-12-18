// @vitest-environment jsdom
import React, {createRef} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {Mission} from '@/types/mission.types';
import type {Equipment, Operator, Station, Uav} from '@/types/resources';
import {OperationsMissionOverviewSection} from '@/components/mission/operations/OperationsMissionOverviewSection';
import {OperationsMissionDispatchSection} from '@/components/mission/operations/OperationsMissionDispatchSection';
import {OperationsMissionHandoverSection} from '@/components/mission/operations/OperationsMissionHandoverSection';

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode; [k: string]: unknown}) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string, p?: Record<string, string | number>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatNumber: (n: number) => String(n),
        formatDate: (d: string) => d,
    }),
}));

vi.mock('@/components/mission/customer/MissionMonitoring', () => ({
    MissionMonitoring: () => <div data-testid="monitoring-stub" />,
}));

vi.mock('@/components/mission/MissionRequestDetails', () => ({
    MissionRequestDetails: () => <div data-testid="request-details-stub" />,
}));

vi.mock('@/components/mission/operations/OperationsMissionUavRedispatchSection', () => ({
    OperationsMissionUavRedispatchSection: () => <div data-testid="uav-redispatch-stub" />,
}));

vi.mock('@/components/mission/ResourceRedispatch', () => ({
    ResourceRedispatch: () => <div data-testid="resource-redispatch-stub" />,
}));

vi.mock('@/components/shared/MissionTimeline', () => ({
    MissionTimeline: () => <div data-testid="timeline-stub" />,
}));

const baseMission: Mission = {
    id: 50,
    code: 'MS-050',
    title: 'Survey Area',
    locationName: 'Hà Nội',
    missionType: 'AREA_INSPECTION',
    priority: 'HIGH',
    status: 'CONFIRMED',
    startTime: '2026-06-10T08:00:00Z',
    expectedEndTime: '2026-06-10T10:00:00Z',
    latitude: 21.02,
    longitude: 105.85,
    version: 3,
    description: 'Detailed mission description',
    providerDisplayName: 'SkyFleet',
    operatorAccepted: false,
} as Mission;

describe('OperationsMission Overview/Dispatch/Handover Sections branch coverage', () => {
    beforeEach(() => vi.clearAllMocks());
    afterEach(() => cleanup());

    it('covers OperationsMissionOverviewSection all control buttons, source badges, stale reload, retry sections, and description', () => {
        const missions = {
            submit: vi.fn().mockResolvedValue(baseMission),
            confirm: vi.fn().mockResolvedValue(baseMission),
            ready: vi.fn().mockResolvedValue(baseMission),
            accept: vi.fn().mockResolvedValue(baseMission),
            start: vi.fn().mockResolvedValue(baseMission),
        } as unknown as Parameters<typeof OperationsMissionOverviewSection>[0]['missions'];
        const onAction = vi.fn(async (run: () => Promise<Mission>) => { await run(); });
        const onOpenConfirmation = vi.fn();
        const onRehearse = vi.fn();
        const onReloadStale = vi.fn();
        const onRetrySections = vi.fn();

        const allControls = {
            submit: true, confirm: true, ready: true, accept: true, start: true,
            complete: true, fail: true, forceFail: true, conflict: true, reject: true, cancel: true,
            upload: true, station: true, uav: true, replaceUav: false, unassignUav: false,
            operator: true, redispatchOperator: false, redispatchStation: false, redispatchEquipment: false,
        } as Parameters<typeof OperationsMissionOverviewSection>[0]['controls'];

        const {rerender} = render(
            <OperationsMissionOverviewSection
                mission={baseMission}
                missions={missions}
                backHref="/operations/dispatch/missions"
                controls={allControls}
                disabled={false}
                busy={false}
                uploading={false}
                stale
                errorText="Err msg"
                mutationErrorRef={createRef<HTMLDivElement>()}
                sectionErrors={['timeline', 'media']}
                canRehearse
                rehearsing={false}
                onAction={onAction}
                onOpenConfirmation={onOpenConfirmation}
                onRehearse={onRehearse}
                onReloadStale={onReloadStale}
                onRetrySections={onRetrySections}
            />,
        );

        // Provider fleet badge
        expect(screen.getByText(/sourcePlatformFleet/)).toBeTruthy();

        // Click every single action & confirmation button
        for (const key of ['submit', 'confirm', 'ready', 'accept', 'start']) {
            fireEvent.click(screen.getByText(`opsMissions.detail.actions.${key}`));
        }
        expect(missions.submit).toHaveBeenCalledWith(50);
        expect(missions.confirm).toHaveBeenCalledWith(50);
        expect(missions.ready).toHaveBeenCalledWith(50);
        expect(missions.accept).toHaveBeenCalledWith(50, 3);
        expect(missions.start).toHaveBeenCalledWith(50);

        for (const kind of ['complete', 'fail', 'forceFail', 'conflict', 'reject', 'cancel'] as const) {
            fireEvent.click(screen.getByText(`opsMissions.detail.actions.${kind}`));
            expect(onOpenConfirmation).toHaveBeenCalledWith(kind);
        }

        fireEvent.click(screen.getByText('simulation.rehearseAction'));
        expect(onRehearse).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByText('opsMissions.detail.reloadStatus'));
        expect(onReloadStale).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByText('opsMissions.detail.retry'));
        expect(onRetrySections).toHaveBeenCalledTimes(1);

        // Source platform pending badge + busy indicator
        rerender(
            <OperationsMissionOverviewSection
                mission={{...baseMission, providerDisplayName: null, providerResponseStatus: 'PENDING_ACCEPT'} as unknown as Mission}
                missions={missions}
                backHref="/operations/dispatch/missions"
                controls={allControls}
                disabled={false}
                busy
                uploading={false}
                stale={false}
                errorText=""
                mutationErrorRef={createRef<HTMLDivElement>()}
                sectionErrors={[]}
                canRehearse={false}
                rehearsing={false}
                onAction={onAction}
                onOpenConfirmation={onOpenConfirmation}
                onRehearse={onRehearse}
                onReloadStale={onReloadStale}
                onRetrySections={onRetrySections}
            />,
        );
        expect(screen.getByText('opsMarketplace.orders.sourcePlatformPending')).toBeTruthy();
        expect(screen.getByText('opsMissions.detail.actions.processing')).toBeTruthy();
    });

    it('covers OperationsMissionDispatchSection resource selects, filters, quantity change, and assign/reserve actions', () => {
        const missions = {
            assignStation: vi.fn().mockResolvedValue(baseMission),
            assignUav: vi.fn().mockResolvedValue(baseMission),
            assignOperator: vi.fn().mockResolvedValue(baseMission),
            reserveEquipment: vi.fn().mockResolvedValue(baseMission),
        } as unknown as Parameters<typeof OperationsMissionDispatchSection>[0]['missions'];
        const onAction = vi.fn(async (run: () => Promise<Mission>) => { await run(); });

        const controls = {
            station: true, uav: true, operator: true, equipment: true,
            redispatchOperator: false, redispatchStation: false, redispatchEquipment: false,
        } as unknown as Parameters<typeof OperationsMissionDispatchSection>[0]['controls'];

        const stations: Station[] = [
            {id: 1, name: 'HN Hub', code: 'ST-1', status: 'ACTIVE'} as Station,
            {id: 2, name: 'Inactive', code: 'ST-2', status: 'INACTIVE'} as Station,
        ];
        const uavs: Uav[] = [
            {id: 11, serialNumber: 'U-11', model: 'M30', status: 'AVAILABLE', stationId: 1} as Uav,
            {id: 12, serialNumber: 'U-12', model: 'M30', status: 'AVAILABLE', stationId: 2} as Uav,
        ];
        const operators: Operator[] = [
            {id: 21, fullName: '', username: 'pilot_a', status: 'ACTIVE'} as Operator,
            {id: 22, fullName: 'Pilot B', username: 'pilot_b', status: 'ACTIVE'} as Operator,
        ];
        const equipment: Equipment[] = [
            {id: 31, name: 'Battery', status: 'ACTIVE', availableQuantity: 4, stationId: 1} as Equipment,
            {id: 32, name: 'Empty', status: 'ACTIVE', availableQuantity: 0, stationId: 1} as Equipment,
        ];

        render(
            <OperationsMissionDispatchSection
                mission={{...baseMission, stationId: 1}}
                dispatch={{mission: baseMission} as never}
                stations={stations}
                uavs={uavs}
                equipment={equipment}
                operators={operators}
                controls={controls}
                missions={missions}
                disabled={false}
                activeConfirmation={false}
                onOpenRedispatch={vi.fn()}
                onAction={onAction}
            />,
        );

        fireEvent.change(screen.getByLabelText('opsMissions.detail.resources.station'), {target: {value: '1'}});
        fireEvent.click(screen.getByLabelText('opsMissions.detail.resources.assignStation'));
        expect(missions.assignStation).toHaveBeenCalledWith(50, 1);

        fireEvent.change(screen.getByLabelText('opsMissions.detail.resources.uav'), {target: {value: '11'}});
        fireEvent.click(screen.getByLabelText('opsMissions.detail.resources.assignUav'));
        expect(missions.assignUav).toHaveBeenCalledWith(50, 11);

        fireEvent.change(screen.getByLabelText('opsMissions.detail.resources.operator'), {target: {value: '21'}});
        fireEvent.click(screen.getByLabelText('opsMissions.detail.resources.assignOperator'));
        expect(missions.assignOperator).toHaveBeenCalledWith(50, 21);

        fireEvent.change(screen.getByLabelText('opsMissions.detail.resources.equipment'), {target: {value: '31'}});
        fireEvent.change(screen.getByLabelText('opsMissions.detail.resources.quantity'), {target: {value: '2'}});
        fireEvent.click(screen.getByLabelText('opsMissions.detail.resources.reserveEquipment'));
        expect(missions.reserveEquipment).toHaveBeenCalledWith(50, 31, 2);
    });

    it('covers OperationsMissionHandoverSection across fallback IDs, currentUser operator, conflict note, FAILED/COMPLETED outcomes, billing statuses, and no timeline permission', () => {
        // 1. Matched station/uav/operator, accepted, conflictNote, FAILED with failureNotes, readTimeline=false
        const {rerender} = render(
            <OperationsMissionHandoverSection
                mission={{
                    ...baseMission,
                    status: 'FAILED',
                    stationId: 1,
                    uavId: 11,
                    operatorId: 21,
                    operatorAccepted: true,
                    operatorConflictNote: 'Busy slot',
                    failureReason: 'WIND',
                    failureNotes: 'Gust 18 m/s',
                }}
                stations={[{id: 1, name: 'HN Hub'} as Station]}
                uavs={[{id: 11, serialNumber: 'U-11', model: 'M30'} as Uav]}
                operators={[{id: 21, fullName: '', username: 'pilot21'} as Operator]}
                events={[]}
                readTimeline={false}
                currentUser={{id: 99, fullName: 'Other'}}
                mediaSlot={<div data-testid="media-slot" />}
            />,
        );
        expect(screen.getByText('U-11 · M30')).toBeTruthy();
        expect(screen.getByText('opsMissions.detail.assigned.accepted')).toBeTruthy();
        expect(screen.getByText(/Busy slot/)).toBeTruthy();
        expect(screen.getByText('Gust 18 m/s')).toBeTruthy();
        expect(screen.getByText('opsMissions.detail.timeline.noPermission')).toBeTruthy();

        // 2. Fallback stationId/uavId, currentUser match (no name -> 'you'), FAILED without failureReason
        rerender(
            <OperationsMissionHandoverSection
                mission={{...baseMission, status: 'FAILED', stationId: 9, uavId: 8, operatorId: 99, failureReason: null}}
                stations={[]}
                uavs={[]}
                operators={[]}
                events={[]}
                readTimeline
                currentUser={{id: 99, fullName: null, username: ''}}
                mediaSlot={<div />}
            />,
        );
        expect(screen.getByText(/stationFallback/)).toBeTruthy();
        expect(screen.getByText(/uavFallback/)).toBeTruthy();
        expect(screen.getByText('opsMissions.detail.assigned.you')).toBeTruthy();

        // 3. Fallback operatorId != currentUser, COMPLETED with billingStatus PENDING / ERROR / ISSUED / NONE and equipmentCondition
        for (const billingStatus of ['PENDING', 'ERROR', 'ISSUED', null] as const) {
            rerender(
                <OperationsMissionHandoverSection
                    mission={{
                        ...baseMission,
                        status: 'COMPLETED',
                        stationId: null,
                        uavId: null,
                        operatorId: 77,
                        billingStatus: billingStatus as never,
                        completionNote: billingStatus === 'ISSUED' ? 'Done well' : null,
                        equipmentCondition: billingStatus === 'ISSUED' ? 'Intact' : null,
                    }}
                    stations={[]}
                    uavs={[]}
                    operators={[]}
                    events={[]}
                    readTimeline
                    currentUser={{id: 99, fullName: 'Me'}}
                    mediaSlot={<div />}
                />,
            );
        }
        expect(screen.getByText(/operatorFallback/)).toBeTruthy();
    });
});
