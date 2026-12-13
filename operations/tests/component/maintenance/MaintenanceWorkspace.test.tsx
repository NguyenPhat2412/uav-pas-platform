// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {MaintenanceWorkspace} from '@/components/maintenance/MaintenanceWorkspace';
import {ScheduleForm} from '@/components/maintenance/ScheduleForm';
import type {MaintenanceSchedule} from '@/types/maintenance.types';

const authState = {
    user: {id: 2} as { id: number } | null,
    perms: new Set<string>(['UAV_MAINTENANCE_VIEW', 'UAV_MAINTENANCE_CREATE', 'UAV_MAINTENANCE_UPDATE', 'UAV_VIEW']),
};

vi.mock('next/navigation', () => ({
    useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        can: (code: string) => authState.perms.has(code),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        locale: 'vi',
    }),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

const sampleSchedule: MaintenanceSchedule = {
    id: 11,
    uavId: 5,
    uavSerialNumber: 'M350-05',
    title: 'Bảo dưỡng định kỳ 30 ngày',
    intervalDays: 30,
    nextDueDate: '2026-07-01',
    lastCompletedDate: '2026-06-01',
    dueStatus: 'DUE',
    active: true,
    version: 1,
} as unknown as MaintenanceSchedule;

const sampleOrder = {
    id: 21,
    uavId: 5,
    uavSerialNumber: 'M350-05',
    title: 'Thay cánh quạt',
    plannedDate: '2026-06-20',
    technicianName: 'Kỹ sư Hùng',
    totalMaterialCost: '1500000',
    status: 'OPEN',
    version: 1,
    materials: [],
    createdAt: '2026-06-10T08:00:00Z',
};

function renderWorkspace() {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    return render(
        <QueryClientProvider client={qc}>
            <MaintenanceWorkspace />
        </QueryClientProvider>,
    );
}

describe('components/maintenance/MaintenanceWorkspace, ScheduleForm & OrderCreate', () => {
    beforeEach(() => {
        authState.user = {id: 2};
        authState.perms = new Set(['UAV_MAINTENANCE_VIEW', 'UAV_MAINTENANCE_CREATE', 'UAV_MAINTENANCE_UPDATE', 'UAV_VIEW']);
        Element.prototype.scrollIntoView = vi.fn();
        HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
            this.setAttribute('open', '');
        };
        HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
            this.removeAttribute('open');
        };
    });

    afterEach(cleanup);

    it('renders schedules & orders tabs, filters, pauses a schedule, and creates a repair order from a schedule', async () => {
        const calls: Array<{method: string; url: string}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            calls.push({method: init.method ?? 'GET', url});
            if (url.includes('/uavs')) return json({content: [{id: 5, serialNumber: 'M350-05', model: 'Matrice 350'}], last: true});
            if (url.includes('/maintenance/schedules/11') && init.method === 'PUT') return json({...sampleSchedule, active: false, version: 2});
            if (url.includes('/maintenance/schedules')) return json({content: [sampleSchedule], totalElements: 1, totalPages: 1});
            if (url.includes('/maintenance/orders/21')) return json(sampleOrder);
            if (url.includes('/maintenance/orders') && init.method === 'POST') return json(sampleOrder);
            if (url.includes('/maintenance/orders')) return json({content: [sampleOrder], totalElements: 1, totalPages: 1});
            return json({});
        }));

        renderWorkspace();

        await waitFor(() => expect(screen.getByText('Bảo dưỡng định kỳ 30 ngày')).toBeTruthy());
        expect(screen.getAllByText('M350-05').length).toBeGreaterThan(0);

        // Filter by UAV & due status
        fireEvent.change(screen.getByLabelText('opsAssets.maintenance.workspace.filterUav'), {target: {value: '5'}});
        fireEvent.change(screen.getByLabelText('opsAssets.maintenance.workspace.filterDue'), {target: {value: 'DUE'}});

        // Open pause confirmation drawer and confirm (wait for filtered refetch to settle)
        const pauseBtn = await screen.findByRole('button', {name: 'opsAssets.maintenance.workspace.pauseSchedule'});
        fireEvent.click(pauseBtn);
        expect(screen.getByText('opsAssets.maintenance.workspace.pauseNote')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.maintenance.workspace.confirmPause'}));
        await waitFor(() => expect(calls.some(c => c.method === 'PUT' && c.url.includes('/maintenance/schedules/11'))).toBe(true));

        // Open OrderCreate drawer from schedule and submit
        const createFromScheduleBtn = await screen.findByRole('button', {name: 'opsAssets.maintenance.workspace.orderFromSchedule'});
        fireEvent.click(createFromScheduleBtn);
        const techInput = screen.getByLabelText(/opsAssets\.maintenance\.fields\.technician/);
        fireEvent.change(techInput, {target: {value: 'Kỹ sư Hùng'}});
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.maintenance.orderCreate.submit'}));

        await waitFor(() => expect(calls.some(c => c.method === 'POST' && c.url.includes('/maintenance/orders'))).toBe(true));

        // Switch to orders tab and verify order row
        fireEvent.click(screen.getByRole('tab', {name: 'opsAssets.maintenance.workspace.tabs.orders'}));
        await waitFor(() => expect(screen.getByText('Thay cánh quạt')).toBeTruthy());
    });

    it('renders error alert with reload button when schedule list fails to load and empty state when list is empty', async () => {
        let shouldFail = true;
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/uavs')) return json({content: [], last: true});
            if (shouldFail) return json({message: 'Backend error'}, 500);
            return json({content: [], totalElements: 0, totalPages: 0});
        }));

        renderWorkspace();
        await waitFor(() => expect(screen.getByRole('button', {name: 'opsAssets.maintenance.workspace.reloadList'})).toBeTruthy());

        shouldFail = false;
        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.maintenance.workspace.reloadList'}));
        await waitFor(() => expect(screen.getByText('opsAssets.maintenance.workspace.noSchedules')).toBeTruthy());
    });

    it('ScheduleForm surfaces 409 MAINTENANCE_VERSION_CHANGED conflict and locks submission', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({message: 'MAINTENANCE_VERSION_CHANGED'}, 409)));

        const onClose = vi.fn();
        const refresh = vi.fn().mockResolvedValue(true);
        render(
            <ScheduleForm
                schedule={sampleSchedule}
                uavId="5"
                uavs={[{id: 5, serialNumber: 'M350-05', model: 'Matrice 350'} as never]}
                canRead={true}
                onClose={onClose}
                refresh={refresh}
            />,
        );

        const submitBtn = screen.getByRole('button', {name: 'opsAssets.maintenance.schedule.saveChanges'}) as HTMLButtonElement;
        fireEvent.click(submitBtn);

        await waitFor(() => expect(screen.getByText('opsAssets.maintenance.schedule.conflict')).toBeTruthy());
        expect(submitBtn.disabled).toBe(true);
        expect(onClose).not.toHaveBeenCalled();
    });
});
