// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import AssignedMissionsPage from '@/components/mission/operations/AssignedMissionsPanel';

vi.mock('next/navigation', () => ({
    useRouter: () => ({push: vi.fn(), replace: vi.fn()}),
    usePathname: () => '/operations/assigned-missions',
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 7, role: 'OPERATOR'},
        isAuthenticated: true,
        isLoading: false,
        isUnreachable: false,
        permissionsReady: true,
        can: () => true,
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string) => key,
        formatNumber: (n: number) => String(n),
    }),
}));

vi.mock('@/components/layout/OperationsPage', () => ({
    OperationsPage: ({children}: { children: ReactNode }) => <div data-testid="ops-page">{children}</div>,
}));

vi.mock('@/components/mission/MissionList', () => ({
    MissionList: ({missions, error, onRefresh}: { missions: Array<{id: number; title: string}>; error?: string | null; onRefresh: () => void }) => (
        <div data-testid="mission-list">
            <span data-testid="list-count">{missions.length}</span>
            {error && <span role="alert">{error}</span>}
            <button type="button" onClick={onRefresh}>ReloadList</button>
        </div>
    ),
}));

vi.mock('@/components/mission/operations/OperatorLogbookSummary', () => ({
    OperatorLogbookSummary: () => <div data-testid="logbook-summary" />,
}));

vi.mock('@/lib/realtime-ws', () => ({
    operationsRealtimeClient: {
        subscribeFrames: () => () => undefined,
    },
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('components/mission/operations/AssignedMissionsPanel', () => {
    afterEach(cleanup);

    it('merges and deduplicates ops missions and provider orders, and refreshes both on demand', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/marketplace/provider/orders')) {
                return json([
                    {id: 1, code: 'M-1', title: 'Duplicate Mission', status: 'READY', operatorId: 7},
                    {id: 2, code: 'M-2', title: 'Provider Order Only', status: 'READY', operatorId: 7},
                ]);
            }
            return json({
                content: [{id: 1, code: 'M-1', title: 'Ops Mission', status: 'READY', operatorId: 7}],
            });
        });
        vi.stubGlobal('fetch', fetchMock);

        const qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        render(
            <QueryClientProvider client={qc}>
                <AssignedMissionsPage />
            </QueryClientProvider>,
        );

        await waitFor(() => expect(screen.getByTestId('list-count').textContent).toBe('2'));
        expect(screen.getByText('Ops Mission')).toBeTruthy();
        expect(screen.getByText('Provider Order Only')).toBeTruthy();

        const beforeCalls = fetchMock.mock.calls.length;
        fireEvent.click(screen.getByRole('button', {name: 'ReloadList'}));
        await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(beforeCalls));
    });

    it('propagates error when both mission sources yield no missions', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            if (String(input).includes('/marketplace/provider/orders')) return json([]);
            return json({message: 'Ops API failed'}, 500);
        }));

        const qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        render(
            <QueryClientProvider client={qc}>
                <AssignedMissionsPage />
            </QueryClientProvider>,
        );

        await waitFor(() => expect(screen.getAllByText(/Hệ thống đang bận/).length).toBeGreaterThan(0));
    });
});
