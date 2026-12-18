// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {Mission} from '@/types/mission.types';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
    useRouter: () => ({push: mockPush}),
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode; [k: string]: unknown}) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string) => key,
    }),
}));

vi.mock('@/components/marketplace/provider/ProviderStudioShell', () => ({
    ProviderStudioShell: ({children}: {children: React.ReactNode}) => <div data-testid="studio-shell">{children}</div>,
}));

vi.mock('@/components/marketplace/provider/IllustrativeDisclaimer', () => ({
    IllustrativeFooterNote: () => <div data-testid="illustrative-note" />,
}));

vi.mock('@/components/marketplace/provider/ProviderOrderTabsBar', () => ({
    ProviderOrderTabsBar: ({activeTab, counts, onSelect}: {
        activeTab: string;
        counts: Record<string, number>;
        onSelect: (tab: string) => void;
    }) => (
        <div data-testid="tabs-bar" data-active={activeTab}>
            {Object.keys(counts).map(tab => (
                <button key={tab} type="button" onClick={() => onSelect(tab)}>
                    tab-{tab}-{counts[tab]}
                </button>
            ))}
        </div>
    ),
}));

vi.mock('@/components/marketplace/provider/ProviderOrderCard', () => ({
    matchPilot: (pilots: Array<{id: number; userId?: number; pilotUserId?: number}>, id?: number | null) =>
        pilots.find(p => p.id === id || p.userId === id || p.pilotUserId === id),
    ProviderOrderCard: (props: {
        mission: Mission;
        tab: string;
        selectedUavId: number | '';
        selectedPilotId: number | '';
        pilotError?: string;
        handoverNoteError?: string;
        rejecting: boolean;
        onSelectUav: (v: number | '') => void;
        onSelectPilot: (v: number | '') => void;
        onToggleReject: () => void;
        onRejectReasonChange: (v: string) => void;
        onRespond: (accept: boolean) => void;
        onAssign: () => void;
        onStartSimulation: () => void;
        onHandoverNoteChange: (v: string) => void;
        onEquipmentConditionChange: (v: string) => void;
        onUploadDeliverable: (f: File) => void;
        onComplete: () => void;
    }) => (
        <div data-testid={`order-card-${props.mission.id}`} data-tab={props.tab} data-rejecting={String(props.rejecting)}>
            <span>uav:{String(props.selectedUavId)}</span>
            <span>pilot:{String(props.selectedPilotId)}</span>
            <span data-testid={`pilot-error-${props.mission.id}`}>{props.pilotError ?? ''}</span>
            <span data-testid={`note-error-${props.mission.id}`}>{props.handoverNoteError ?? ''}</span>
            <button type="button" onClick={() => props.onSelectUav(202)}>sel-uav-202</button>
            <button type="button" onClick={() => props.onSelectUav('')}>sel-uav-empty</button>
            <button type="button" onClick={() => props.onSelectPilot(302)}>sel-pilot-302</button>
            <button type="button" onClick={() => props.onSelectPilot('')}>sel-pilot-empty</button>
            <button type="button" onClick={props.onToggleReject}>toggle-reject</button>
            <button type="button" onClick={() => props.onRejectReasonChange('Bận lịch bay')}>set-reject-reason</button>
            <button type="button" onClick={() => props.onRespond(true)}>accept-order</button>
            <button type="button" onClick={() => props.onRespond(false)}>reject-order</button>
            <button type="button" onClick={props.onAssign}>assign-order</button>
            <button type="button" onClick={props.onStartSimulation}>start-sim</button>
            <button type="button" onClick={() => props.onHandoverNoteChange('Đã bàn giao đầy đủ')}>set-note</button>
            <button type="button" onClick={() => props.onEquipmentConditionChange('Tốt 100%')}>set-cond</button>
            <button type="button" onClick={() => props.onUploadDeliverable(new File(['a'], 'report.pdf'))}>upload-deliv</button>
            <button type="button" onClick={props.onComplete}>complete-order</button>
        </div>
    ),
}));

const state = {
    profileQuery: {data: {id: 1} as unknown, isLoading: false},
    ordersQuery: {data: [] as Mission[], isLoading: false, isError: false, error: null as unknown, refetch: vi.fn()},
    fleetQuery: {data: {uavs: [{id: 201}, {id: 202}]} as {uavs: Array<{id: number}>} | undefined},
    pilotsQuery: {data: [{id: 301, pilotUserId: 901}, {id: 302, userId: 902}] as Array<{id: number; pilotUserId?: number; userId?: number}>},
    respondToOrder: {mutateAsync: vi.fn(), isPending: false},
    assignOrder: {mutateAsync: vi.fn(), isPending: false},
    startOrder: {mutateAsync: vi.fn(), isPending: false},
    completeOrder: {mutateAsync: vi.fn(), isPending: false},
    uploadDeliverable: {mutateAsync: vi.fn(), isPending: false},
};

vi.mock('@/hooks/useMarketplace', () => ({
    useMyProviderProfile: () => state.profileQuery,
    useProviderOrders: () => state.ordersQuery,
    useMyProviderFleet: () => state.fleetQuery,
    useProviderPilots: () => state.pilotsQuery,
    useProviderOrderActions: () => ({
        respondToOrder: state.respondToOrder,
        assignOrder: state.assignOrder,
        startOrder: state.startOrder,
        completeOrder: state.completeOrder,
    }),
    usePilotTodayActions: () => ({
        uploadDeliverable: state.uploadDeliverable,
    }),
}));

import {ProviderOrdersView} from '@/components/marketplace/provider/ProviderOrdersView';

function makeOrder(id: number, status: Mission['status'], extras: Partial<Mission> = {}): Mission {
    return {
        id,
        code: `ORD-${id}`,
        title: `Order ${id}`,
        status,
        missionType: 'AREA_INSPECTION',
        uavId: null,
        operatorId: null,
        ...extras,
    } as Mission;
}

describe('ProviderOrdersView branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.profileQuery = {data: {id: 1}, isLoading: false};
        state.ordersQuery = {data: [], isLoading: false, isError: false, error: null, refetch: vi.fn()};
        state.fleetQuery = {data: {uavs: [{id: 201}, {id: 202}]}};
        state.pilotsQuery = {data: [{id: 301, pilotUserId: 901}, {id: 302, userId: 902}]};
        state.respondToOrder = {mutateAsync: vi.fn().mockResolvedValue({}), isPending: false};
        state.assignOrder = {mutateAsync: vi.fn().mockResolvedValue({}), isPending: false};
        state.startOrder = {mutateAsync: vi.fn().mockResolvedValue({uavId: 201}), isPending: false};
        state.completeOrder = {mutateAsync: vi.fn().mockResolvedValue({}), isPending: false};
        state.uploadDeliverable = {mutateAsync: vi.fn().mockResolvedValue('report.pdf'), isPending: false};
    });

    afterEach(() => cleanup());

    it('renders error state and retries refetch', () => {
        state.ordersQuery = {data: [], isLoading: false, isError: true, error: new Error('Load err'), refetch: vi.fn()};
        render(<ProviderOrdersView />);
        expect(screen.getByRole('alert')).toBeTruthy();
        fireEvent.click(screen.getByText('opsMarketplace.common.retry'));
        expect(state.ordersQuery.refetch).toHaveBeenCalledTimes(1);
    });

    it('auto-selects WAITING_FLIGHT and IN_FLIGHT tabs when earlier tabs are empty', () => {
        state.ordersQuery.data = [makeOrder(1, 'CONFIRMED', {uavId: 201, operatorId: 901})];
        const {rerender} = render(<ProviderOrdersView />);
        expect(screen.getByTestId('tabs-bar').getAttribute('data-active')).toBe('WAITING_FLIGHT');

        state.ordersQuery.data = [makeOrder(2, 'IN_PROGRESS', {uavId: 201})];
        rerender(<ProviderOrdersView />);
        expect(screen.getByTestId('tabs-bar').getAttribute('data-active')).toBe('IN_FLIGHT');
    });

    it('handles respond accept (with inline assign failure & success), respond reject (with & without custom reason), and respond error', async () => {
        state.ordersQuery.data = [makeOrder(10, 'PENDING_CONFIRMATION')];
        render(<ProviderOrdersView />);

        // Open order modal
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.manage ORD-10/}));

        // Toggle reject twice (open & close)
        fireEvent.click(screen.getByText('toggle-reject'));
        expect(screen.getByTestId('order-card-10').getAttribute('data-rejecting')).toBe('true');
        fireEvent.click(screen.getByText('toggle-reject'));
        expect(screen.getByTestId('order-card-10').getAttribute('data-rejecting')).toBe('false');

        // Reject with default reason (empty reasonText)
        fireEvent.click(screen.getByText('reject-order'));
        await waitFor(() => expect(state.respondToOrder.mutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({
                missionId: 10,
                payload: expect.objectContaining({accept: false, reason: 'Đội bay từ chối nhận đơn'}),
            }),
        ));

        // Reject with custom reason
        fireEvent.click(screen.getByText('set-reject-reason'));
        fireEvent.click(screen.getByText('reject-order'));
        await waitFor(() => expect(state.respondToOrder.mutateAsync).toHaveBeenLastCalledWith(
            expect.objectContaining({
                payload: expect.objectContaining({accept: false, reason: 'Bận lịch bay', responseNote: 'Bận lịch bay'}),
            }),
        ));

        // Accept with selected UAV & pilot where inline assign fails silently
        state.assignOrder.mutateAsync.mockRejectedValueOnce(new Error('inline assign fail'));
        fireEvent.click(screen.getByText('sel-uav-202'));
        fireEvent.click(screen.getByText('sel-pilot-302'));
        fireEvent.click(screen.getByText('accept-order'));
        await waitFor(() => expect(state.respondToOrder.mutateAsync).toHaveBeenLastCalledWith({
            missionId: 10,
            payload: {accept: true, uavId: 202, pilotId: 302, reason: undefined, responseNote: 'Đội bay đã tiếp nhận đơn.'},
        }));
        await waitFor(() => expect(state.assignOrder.mutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({
                missionId: 10,
                payload: {uavId: 202, pilotId: 302, pilotUserId: 902},
            }),
        ));

        // Respond error displays alert
        fireEvent.click(screen.getByText('tab-PENDING_ACCEPT-1'));
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.manage ORD-10/}));
        state.respondToOrder.mutateAsync.mockRejectedValueOnce(new Error('Conflict 409'));
        fireEvent.click(screen.getByText('sel-uav-empty'));
        fireEvent.click(screen.getByText('sel-pilot-empty'));
        fireEvent.click(screen.getByText('accept-order'));
        await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    });

    it('omits pilotId when no pilot is picked (owner flies) and shows pilotId conflicts next to the picker', async () => {
        state.ordersQuery.data = [makeOrder(11, 'PENDING_CONFIRMATION', {providerResponseStatus: 'PENDING_PROVIDER'})];
        state.respondToOrder.mutateAsync.mockRejectedValueOnce(Object.assign(new Error('Conflict'), {
            code: 'OPERATOR_TIME_CONFLICT',
            fields: {pilotId: 'Chủ đội bay đã có lịch bay khác trùng khung giờ này.'},
        }));
        render(<ProviderOrdersView />);

        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.manage ORD-11/}));
        // No pre-filled pilot any more: empty means the fleet owner operates
        expect(screen.getByText('pilot:')).toBeTruthy();
        fireEvent.click(screen.getByText('accept-order'));
        await waitFor(() => expect(screen.getByTestId('pilot-error-11').textContent).toContain('trùng khung giờ'));
        expect(state.respondToOrder.mutateAsync).toHaveBeenLastCalledWith({
            missionId: 11,
            payload: expect.objectContaining({accept: true, pilotId: undefined}),
        });
        expect(screen.queryByRole('alert')).toBeNull();

        fireEvent.click(screen.getByText('sel-pilot-302'));
        expect(screen.getByTestId('pilot-error-11').textContent).toBe('');
    });

    it('handles assign (no uav guard, success clearing overrides, error) and startSimulation (with & without uavId, error)', async () => {
        state.ordersQuery.data = [makeOrder(20, 'CONFIRMED', {uavId: null, operatorId: null})];
        render(<ProviderOrdersView />);

        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.manage ORD-20/}));

        // Guard: no UAV selected -> does not call assignOrder
        fireEvent.click(screen.getByText('assign-order'));
        expect(state.assignOrder.mutateAsync).not.toHaveBeenCalled();

        // Select UAV + pilot and assign -> succeeds & clears selection
        fireEvent.click(screen.getByText('sel-uav-202'));
        fireEvent.click(screen.getByText('sel-pilot-302'));
        fireEvent.click(screen.getByText('assign-order'));
        await waitFor(() => expect(state.assignOrder.mutateAsync).toHaveBeenCalledWith({
            missionId: 20,
            payload: {uavId: 202, pilotId: 302, pilotUserId: 902},
        }));

        // Assign error
        fireEvent.click(screen.getByText('sel-uav-202'));
        state.assignOrder.mutateAsync.mockRejectedValueOnce(new Error('Assign conflict'));
        fireEvent.click(screen.getByText('assign-order'));
        await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());

        // Start simulation returning no uavId with no fleet uavs fallback
        state.fleetQuery.data = {uavs: []};
        fireEvent.click(screen.getByText('sel-uav-empty'));
        state.startOrder.mutateAsync.mockResolvedValueOnce({uavId: undefined});
        fireEvent.click(screen.getByText('start-sim'));
        await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/operations/simulation?missionId=20'));

        // Start simulation error
        fireEvent.click(screen.getByText('tab-WAITING_FLIGHT-1'));
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.manage ORD-20/}));
        state.startOrder.mutateAsync.mockRejectedValueOnce(new Error('Start failed'));
        fireEvent.click(screen.getByText('start-sim'));
        await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    });

    it('handles deliverable upload error and complete order (empty note guard, custom condition, error)', async () => {
        state.ordersQuery.data = [makeOrder(30, 'IN_PROGRESS', {uavId: 201})];
        render(<ProviderOrdersView />);

        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.orders\.manage ORD-30/}));

        // Empty handover note guard -> inline error on the note field
        fireEvent.click(screen.getByText('complete-order'));
        expect(state.completeOrder.mutateAsync).not.toHaveBeenCalled();
        expect(screen.getByTestId('note-error-30').textContent).toBe('opsMarketplace.orders.card.handoverNoteRequired');
        expect(screen.queryByRole('alert')).toBeNull();

        // Upload deliverable error
        state.uploadDeliverable.mutateAsync.mockRejectedValueOnce(new Error('Upload boom'));
        fireEvent.click(screen.getByText('upload-deliv'));
        await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());

        // Upload deliverable success
        fireEvent.click(screen.getByText('upload-deliv'));
        await waitFor(() => expect(state.uploadDeliverable.mutateAsync).toHaveBeenCalledTimes(2));

        // Complete with note & custom condition -> error first, then success
        fireEvent.click(screen.getByText('set-note'));
        expect(screen.getByTestId('note-error-30').textContent).toBe('');
        fireEvent.click(screen.getByText('set-cond'));
        state.completeOrder.mutateAsync.mockRejectedValueOnce(new Error('Complete boom'));
        fireEvent.click(screen.getByText('complete-order'));
        await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());

        fireEvent.click(screen.getByText('complete-order'));
        await waitFor(() => expect(state.completeOrder.mutateAsync).toHaveBeenLastCalledWith({
            missionId: 30,
            payload: {completionNote: 'Đã bàn giao đầy đủ', equipmentCondition: 'Tốt 100%'},
        }));
    });
});
