// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import type {UseQueryResult} from '@tanstack/react-query';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminPlanStats} from '@/components/billing/plans/AdminPlanStats';
import {AdminPlansManager} from '@/components/billing/plans/AdminPlansManager';
import {ApiError} from '@/lib/api';
import type {ServicePlan} from '@/types';
import type {PlanStats} from '@/types/billing.types';

const state = vi.hoisted(() => ({
    allPlansQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: [] as ServicePlan[],
    },
    planStatsQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as PlanStats | undefined,
    },
    toggleMutation: {
        mutate: vi.fn(),
        isPending: false,
        error: null as unknown,
    },
    saveMutation: {
        mutateAsync: vi.fn(async () => ({})),
        isPending: false,
        error: null as unknown,
    },
    refreshPlans: vi.fn(async () => {}),
    confirmResult: true,
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
        formatCurrency: (v: number) => `${v} VND`,
        formatNumber: (v: number) => String(v),
        formatDate: (v: string | Date) => String(v),
    }),
}));

vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: vi.fn(async () => state.confirmResult),
}));

vi.mock('@/hooks/useBillingAdmin', () => ({
    useAllPlans: () => state.allPlansQuery,
    usePlanStats: () => state.planStatsQuery,
    usePlanMutations: () => ({
        toggle: state.toggleMutation,
        save: state.saveMutation,
        refreshPlans: state.refreshPlans,
    }),
}));

const makeStats = (overrides: Partial<PlanStats> = {}): PlanStats => ({
    summary: {
        totalCustomers: 10,
        payingCustomers: 6,
        freeCustomers: 4,
        mrr: 5000000,
        revenueThisMonth: 4000000,
        revenueLastMonth: 5000000,
        planRevenueThisMonth: 3000000,
        missionRevenueThisMonth: 1000000,
        pendingInvoices: {count: 2, amount: 500000},
        overdueInvoices: {count: 1, amount: 250000},
        nearLimitCustomers: 1,
        expiringSoon: 2,
    },
    plans: [
        {
            planId: 1,
            code: 'PRO',
            name: 'Pro Plan',
            active: true,
            subscribers: 6,
            payingSubscribers: 5,
            sharePercent: 60,
            pendingInvoices: {count: 1, amount: 100000},
            overdueInvoices: {count: 1, amount: 50000},
            revenueThisMonth: 3000000,
            revenueTotal: 9000000,
            avgUsagePercent: 85,
        },
        {
            planId: 2,
            code: 'LEGACY',
            name: 'Legacy Plan',
            active: false,
            subscribers: 4,
            payingSubscribers: 1,
            sharePercent: 40,
            pendingInvoices: {count: 0, amount: 0},
            overdueInvoices: {count: 0, amount: 0},
            revenueThisMonth: 0,
            revenueTotal: 1000000,
            avgUsagePercent: 30,
        },
    ],
    monthly: [
        {month: '2026-01', byPlan: {PRO: 2000000}, missionRevenue: 500000, newSubscriptions: 3},
        {month: '2026-02', byPlan: {}, missionRevenue: 0, newSubscriptions: 0},
        {month: '2026-03', byPlan: {PRO: 1500000, UNKNOWN_CODE: 200000}, missionRevenue: 100000, newSubscriptions: 1},
        {month: '2026-04', byPlan: {PRO: 1000000}, missionRevenue: 0, newSubscriptions: 2},
        {month: '2026-05', byPlan: {PRO: 1200000}, missionRevenue: 0, newSubscriptions: 1},
        {month: '2026-06', byPlan: {PRO: 1300000}, missionRevenue: 0, newSubscriptions: 0},
        {month: '2026-07', byPlan: {PRO: 1400000}, missionRevenue: 0, newSubscriptions: 4},
    ],
    nearLimit: [
        {userId: 1, username: 'u1', fullName: 'User One', planCode: 'PRO', percent: 92, usedHours: 46, limitHours: 50},
        {userId: 2, username: 'u2', fullName: '', planCode: 'UNKNOWN', percent: 81, usedHours: 8.1, limitHours: 10},
    ],
    ...overrides,
} as unknown as PlanStats);

describe('AdminPlanStats full branch coverage', () => {
    afterEach(cleanup);

    it('covers negative/positive/null percentChange, 7+ months stacked columns hover/focus/blur, empty chart/share/nearLimit, and period selector', () => {
        const onMonthsChange = vi.fn();
        // 1. Negative change, >6 months (triggers compact axis & alternating labels), overdue>0, nearLimit>0, inactive plan in share
        const q1 = {isPending: false, isError: false, error: null, data: makeStats()} as unknown as UseQueryResult<PlanStats>;
        const {rerender} = render(<AdminPlanStats query={q1} months={6} onMonthsChange={onMonthsChange}/>);

        // Hover, focus, blur on columns + mouseLeave on plot
        const cols = screen.getAllByRole('img')[0].querySelectorAll('[tabindex="0"]');
        fireEvent.mouseEnter(cols[0]);
        expect(screen.getByRole('tooltip')).toBeTruthy();
        fireEvent.focus(cols[1]);
        fireEvent.blur(cols[1]);
        fireEvent.mouseLeave(cols[0].parentElement!.parentElement!);

        // Change period filter
        fireEvent.change(screen.getByRole('combobox'), {target: {value: '12'}});
        expect(onMonthsChange).toHaveBeenCalledWith(12);

        // 2. Positive change (revenueThisMonth > revenueLastMonth), <=6 months
        const q2 = {
            isPending: false,
            isError: false,
            error: null,
            data: makeStats({
                summary: {...makeStats().summary, revenueThisMonth: 8000000, revenueLastMonth: 4000000, overdueInvoices: {count: 0, amount: 0}, nearLimitCustomers: 0},
                monthly: [{month: '2026-01', byPlan: {PRO: 1000}, missionRevenue: 0, newSubscriptions: 1}],
            }),
        } as unknown as UseQueryResult<PlanStats>;
        rerender(<AdminPlanStats query={q2} months={3} onMonthsChange={onMonthsChange}/>);

        // 3. Null baseline (revenueLastMonth === 0), empty monthly, empty subscribers, empty nearLimit
        const q3 = {
            isPending: false,
            isError: false,
            error: null,
            data: makeStats({
                summary: {...makeStats().summary, revenueThisMonth: 0, revenueLastMonth: 0},
                plans: [{...makeStats().plans[0], subscribers: 0}],
                monthly: [{month: '2026-01', byPlan: {}, missionRevenue: 0, newSubscriptions: 0}],
                nearLimit: [],
            }),
        } as unknown as UseQueryResult<PlanStats>;
        rerender(<AdminPlanStats query={q3} months={3} onMonthsChange={onMonthsChange}/>);
        expect(screen.getByText('admin.plans.stats.kpi.noBaseline')).toBeTruthy();
        expect(screen.getByText('admin.plans.stats.share.empty')).toBeTruthy();
        expect(screen.getByText('admin.plans.stats.nearLimit.empty')).toBeTruthy();
    });
});

describe('AdminPlansManager & PlanDialog full branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.confirmResult = true;
        state.toggleMutation = {mutate: vi.fn(), isPending: false, error: null};
        state.saveMutation = {mutateAsync: vi.fn(async () => ({})), isPending: false, error: null};
        state.planStatsQuery = {isPending: false, isError: false, error: null, refetch: vi.fn(), data: undefined};
        state.allPlansQuery = {isPending: false, isError: false, error: null, refetch: vi.fn(), data: []};
    });
    afterEach(cleanup);

    it('covers empty plans, pending stats cells, populated stats cells (overdue & usage>=80 vs <80), toggle confirm/cancel, add & edit PlanDialog with field & generic errors', async () => {
        // 1. Empty plans
        const {rerender} = render(<AdminPlansManager/>);
        expect(screen.getByText('admin.plans.empty')).toBeTruthy();

        // 2. Plans present while stats pending (renders "…") and then missing stats (renders "—")
        const plans: ServicePlan[] = [
            {id: 1, code: 'PRO', name: 'Pro', description: 'High tier', price: 1000000, billingCycle: 'MONTHLY', maxMonthlyFlightHours: 50, maxConcurrentUavs: 5, allowSarAi: true, active: true} as ServicePlan,
            {id: 2, code: 'LEGACY', name: 'Legacy', description: '', price: 0, billingCycle: 'YEARLY', maxMonthlyFlightHours: 5, maxConcurrentUavs: 1, allowSarAi: false, active: false} as ServicePlan,
            {id: 3, code: 'EXTRA', name: 'Extra', description: '', price: 500000, billingCycle: 'MONTHLY', maxMonthlyFlightHours: 20, maxConcurrentUavs: 2, allowSarAi: false, active: true} as ServicePlan,
        ];
        state.allPlansQuery.data = plans;
        state.planStatsQuery.isPending = true;
        rerender(<AdminPlansManager/>);

        // 3. Stats loaded: id 1 (usage 85%, overdue 1), id 2 (usage 30%), id 3 (no stats row -> "—")
        state.planStatsQuery.isPending = false;
        state.planStatsQuery.data = makeStats();
        rerender(<AdminPlansManager/>);

        // Toggle active plan off: cancel confirm first, then confirm true; toggle inactive plan on (no confirm)
        const switches = screen.getAllByRole('switch');
        state.confirmResult = false;
        fireEvent.click(switches[0]);
        await waitFor(() => expect(state.toggleMutation.mutate).not.toHaveBeenCalled());

        state.confirmResult = true;
        fireEvent.click(switches[0]);
        await waitFor(() => expect(state.toggleMutation.mutate).toHaveBeenCalledWith({id: 1, active: false}));

        fireEvent.click(switches[1]);
        await waitFor(() => expect(state.toggleMutation.mutate).toHaveBeenCalledWith({id: 2, active: true}));

        // Open ADD dialog, edit every field, trigger generic error + field errors, then save ok
        fireEvent.click(screen.getByRole('button', {name: /admin\.plans\.add/}));
        const dialog = screen.getByRole('dialog');
        const inputs = dialog.querySelectorAll('input');
        fireEvent.change(inputs[0], {target: {value: 'ENTERPRISE'}}); // code
        fireEvent.change(inputs[1], {target: {value: 'Enterprise Plan'}}); // name
        fireEvent.change(inputs[2], {target: {value: '2000000'}}); // price
        fireEvent.change(inputs[3], {target: {value: '100'}}); // hours
        fireEvent.change(inputs[4], {target: {value: '10'}}); // uavs
        fireEvent.click(inputs[5]); // allowSarAi checkbox
        fireEvent.change(dialog.querySelector('select')!, {target: {value: 'YEARLY'}});
        fireEvent.change(dialog.querySelector('textarea')!, {target: {value: 'Custom desc'}});

        // Save fails with field errors
        state.saveMutation.mutateAsync.mockRejectedValueOnce(new Error('fail'));
        state.saveMutation.error = new ApiError(400, 'Bad', 'Invalid', '/plans', 'VALIDATION', {
            code: 'Bad code',
            name: 'Bad name',
            price: 'Bad price',
            maxMonthlyFlightHours: 'Bad hours',
            maxConcurrentUavs: 'Bad uavs',
            description: 'Bad desc',
        });
        fireEvent.submit(dialog);
        rerender(<AdminPlansManager/>);
        await waitFor(() => expect(screen.getByText('Bad code')).toBeTruthy());

        // Save fails with generic error
        state.saveMutation.error = new Error('Server boom');
        rerender(<AdminPlansManager/>);

        // Backdrop click closes dialog
        fireEvent.mouseDown(dialog.parentElement!);
        expect(screen.queryByRole('dialog')).toBeNull();

        // Open EDIT dialog for plan 1 -> submit succeeds -> refreshes plans
        state.saveMutation.error = null;
        state.saveMutation.mutateAsync.mockResolvedValueOnce({});
        fireEvent.click(screen.getAllByRole('button', {name: /admin\.plans\.edit/})[0]);
        expect(screen.getByText('admin.plans.editTitle')).toBeTruthy();
        fireEvent.submit(screen.getByRole('dialog'));
        await waitFor(() => expect(state.refreshPlans).toHaveBeenCalled());
    });
});
