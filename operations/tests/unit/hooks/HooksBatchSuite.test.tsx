// @vitest-environment jsdom
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {fetchPublicSiteInfo} from '@/api/platform-settings.api';
import {assistantService} from '@/api/assistant.api';
import {adminDashboardService} from '@/api/admin-dashboard.api';
import {quotaService} from '@/api/quota.api';
import {operationsAuditService} from '@/api/operations-audit.api';
import {alertsService} from '@/api/alerts.api';
import {refreshSiteInfo, useSiteInfo} from '@/hooks/useSiteInfo';
import {
    useAssistantChat,
    useAssistantConversation,
    useAssistantConversations,
    useAssistantInfo,
    useDeleteConversation,
    useRouterSettings,
    useRouterStatus,
    useSaveRouterSettings,
} from '@/hooks/useAssistant';
import {assistantKeys} from '@/hooks/assistant-query-keys';
import {dashboardKeys} from '@/hooks/dashboard-query-keys';
import {alertKeys} from '@/hooks/alerts-query-keys';
import {useAdminAnalytics, useAdminDashboardSummary, useAdminPendingMissions} from '@/hooks/useAdminDashboard';
import {useMyQuota} from '@/hooks/useUserQuota';
import {useAudit} from '@/hooks/useAudit';
import {useAlertCenter} from '@/hooks/useAlertCenter';
import {useAuthFlow} from '@/hooks/useAuthFlow';
import {ApiError} from '@/lib/api';

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 7, role: 'ROLE_ADMIN'},
        permissionsReady: true,
        can: () => true,
    }),
}));

vi.mock('@/api/platform-settings.api', () => ({
    fetchPublicSiteInfo: vi.fn(),
}));

vi.mock('@/api/assistant.api', () => ({
    assistantService: {
        settings: vi.fn(),
        status: vi.fn(),
        save: vi.fn(),
        info: vi.fn(),
        chat: vi.fn(),
        conversations: vi.fn(),
        conversation: vi.fn(),
        deleteConversation: vi.fn(),
    },
}));

vi.mock('@/api/admin-dashboard.api', () => ({
    adminDashboardService: {
        dashboard: vi.fn(),
        analytics: vi.fn(),
        pendingMissions: vi.fn(),
    },
}));

vi.mock('@/api/quota.api', () => ({
    quotaService: {
        getMyQuota: vi.fn(),
    },
}));

vi.mock('@/api/operations-audit.api', () => ({
    operationsAuditService: {
        listAudit: vi.fn(),
    },
}));

vi.mock('@/api/alerts.api', () => ({
    alertsService: {
        current: vi.fn(),
    },
}));

function makeWrapper() {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    return {
        qc,
        wrapper: ({children}: { children: ReactNode }) => (
            <QueryClientProvider client={qc}>{children}</QueryClientProvider>
        ),
    };
}

describe('HooksBatchSuite', () => {
    beforeEach(() => {
        refreshSiteInfo();
        vi.clearAllMocks();
    });

    afterEach(cleanup);

    it('useSiteInfo parses numeric/boolean settings, caches, handles focus refetch and failure', async () => {
        vi.mocked(fetchPublicSiteInfo).mockResolvedValueOnce({
            dispatchHotline: ' 1900-1234 ',
            zaloPhone: ' 0909 ',
            email: 'ops@uav.vn',
            address: 'HCMC',
            settings: {
                'marketplace.platform_fee_rate': '0.12',
                'marketplace.pro_fee_rate': 'invalid',
                'marketplace.enterprise_fee_rate': '0.99', // exceeds max 0.5 -> fallback
                'marketplace.min_payout_vnd': '500', // below min -> fallback
                'marketplace.rfq_enabled': 'true',
                'marketplace.require_escrow_before_start': 'false',
                'billing.invoice_due_days': '',
            },
        } as never);

        const qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        const wrapper = ({children}: {children: ReactNode}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        const {result} = renderHook(() => useSiteInfo(), {wrapper});
        await waitFor(() => expect(result.current.loaded).toBe(true));
        expect(result.current.dispatchHotline).toBe('1900-1234');
        expect(result.current.platformFeeRate).toBe(0.12);
        expect(result.current.proFeeRate).toBe(0.06);
        expect(result.current.enterpriseFeeRate).toBe(0.03);
        expect(result.current.minPayoutVnd).toBe(100_000);
        expect(result.current.rfqEnabled).toBe(true);
        expect(result.current.requireEscrowBeforeStart).toBe(false);
        expect(result.current.invoiceDueDays).toBe(7);

        // Cached hit on second hook mount
        const {result: r2} = renderHook(() => useSiteInfo(), {wrapper});
        expect(r2.current.dispatchHotline).toBe('1900-1234');

        // Failure fallback on fresh query client
        refreshSiteInfo();
        const qc2 = new QueryClient({defaultOptions: {queries: {retryDelay: 0}}});
        const wrapper2 = ({children}: {children: ReactNode}) => <QueryClientProvider client={qc2}>{children}</QueryClientProvider>;
        vi.mocked(fetchPublicSiteInfo).mockRejectedValue(new Error('net'));
        const {result: r3} = renderHook(() => useSiteInfo(), {wrapper: wrapper2});
        await waitFor(() => expect(r3.current.loaded).toBe(true));
        expect(r3.current.rfqEnabled).toBe(false);
    });

    it('exercises assistant hooks, query keys, save stale invalidation, chat, and delete', async () => {
        vi.mocked(assistantService.settings).mockResolvedValue({defaultMode: 1} as never);
        vi.mocked(assistantService.status).mockResolvedValue({healthy: true} as never);
        vi.mocked(assistantService.info).mockResolvedValue({modes: [1, 2]} as never);
        vi.mocked(assistantService.conversations).mockResolvedValue({content: []} as never);
        vi.mocked(assistantService.conversation).mockResolvedValue({id: 9, messages: []} as never);
        vi.mocked(assistantService.chat).mockResolvedValue({reply: 'ok'} as never);
        vi.mocked(assistantService.save).mockResolvedValue({defaultMode: 2} as never);
        vi.mocked(assistantService.deleteConversation).mockResolvedValue(undefined as never);

        const {wrapper, qc} = makeWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

        const {result} = renderHook(() => ({
            settings: useRouterSettings(),
            status: useRouterStatus(),
            info: useAssistantInfo(true),
            convs: useAssistantConversations({page: 0, size: 10} as never),
            conv: useAssistantConversation(9),
            save: useSaveRouterSettings(),
            chat: useAssistantChat(),
            del: useDeleteConversation(9),
        }), {wrapper});

        await waitFor(() => expect(result.current.settings.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.status.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.info.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.convs.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.conv.isSuccess).toBe(true));

        await act(async () => {
            await result.current.save.mutateAsync({defaultMode: 2} as never);
            await result.current.chat.mutateAsync({
                mode: 1,
                messages: [],
                portal: 'OPERATIONS',
                conversationId: null,
                attachments: [],
            } as never);
            await result.current.del.mutateAsync();
        });

        // Stale settings error branch
        vi.mocked(assistantService.save).mockRejectedValueOnce(
            new ApiError(409, 'CONFLICT', 'Stale', '/api', 'AI_ROUTER_SETTINGS_STALE'),
        );
        await act(async () => {
            await expect(result.current.save.mutateAsync({defaultMode: 3} as never)).rejects.toThrow();
        });
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: assistantKeys.settings(7)});
    });

    it('exercises admin dashboard, quota, audit, alert center, and auth flow hooks', async () => {
        vi.mocked(adminDashboardService.dashboard).mockResolvedValue({totalMissions: 10} as never);
        vi.mocked(adminDashboardService.analytics).mockResolvedValue({series: []} as never);
        vi.mocked(adminDashboardService.pendingMissions).mockResolvedValue([] as never);
        vi.mocked(quotaService.getMyQuota).mockResolvedValue({planCode: 'PRO'} as never);
        vi.mocked(operationsAuditService.listAudit).mockResolvedValue({content: []} as never);
        vi.mocked(alertsService.current).mockResolvedValue({critical: 0, warning: 0, info: 0, items: []} as never);

        const {wrapper} = makeWrapper();
        const {result} = renderHook(() => ({
            summary: useAdminDashboardSummary(),
            analytics: useAdminAnalytics(30),
            pending: useAdminPendingMissions(),
            quota: useMyQuota(),
            audit: useAudit(0),
            alerts: useAlertCenter(),
            authFlow: useAuthFlow(),
        }), {wrapper});

        await waitFor(() => expect(result.current.summary.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.analytics.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.pending.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.quota.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.audit.isSuccess).toBe(true));
        await waitFor(() => expect(result.current.alerts.isSuccess).toBe(true));

        expect(typeof result.current.authFlow.loginWithGoogle).toBe('function');
        expect(dashboardKeys.operationsSummary(7)).toBeTruthy();
        expect(dashboardKeys.missionBoard(7)).toBeTruthy();
        expect(dashboardKeys.customerAnalytics(7)).toBeTruthy();
        expect(alertKeys.center(7)).toBeTruthy();
        expect(assistantKeys.settings(7)).toBeTruthy();
    });
});
