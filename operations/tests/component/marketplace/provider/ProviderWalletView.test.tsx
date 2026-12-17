// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ProviderWalletView} from '@/components/marketplace/provider/ProviderWalletView';

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string) => key,
        formatDate: (iso: string) => iso,
    }),
}));

vi.mock('@/components/marketplace/provider/ProviderStudioShell', () => ({
    ProviderStudioShell: ({title, children}: { title: string; children: ReactNode }) => (
        <div data-testid="studio-shell"><h1>{title}</h1>{children}</div>
    ),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function renderWallet() {
    const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    return render(
        <QueryClientProvider client={qc}>
            <ProviderWalletView />
        </QueryClientProvider>,
    );
}

describe('components/marketplace/provider/ProviderWalletView (read-only wallet)', () => {
    afterEach(cleanup);

    it('requires onboarding when provider profile is missing and shows error alert when wallet fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(null, {status: 204})));
        renderWallet();
        await waitFor(() => expect(screen.getByText('opsMarketplace.common.requiredOnboardingTitle')).toBeTruthy());

        cleanup();
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            if (String(input).endsWith('/provider/me')) return json({id: 1});
            return json({message: 'Wallet unavailable'}, 503);
        }));
        renderWallet();
        await waitFor(() => {
            const alert = screen.getByRole('alert');
            expect(alert.textContent).toContain('opsMarketplace.common.retry');
            expect(alert.textContent).not.toContain('Wallet unavailable');
        });
    });

    it('renders read-only balance cards, bank details, transactions, and payouts with zero mutation controls', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            if (String(input).endsWith('/provider/me')) return json({id: 1, displayName: 'SkyVN'});
            return json({
                availableBalanceVnd: 12_500_000,
                escrowHeldVnd: 3_000_000,
                pendingPayoutVnd: 1_500_000,
                totalEarnedVnd: 45_000_000,
                bankName: 'Vietcombank',
                bankAccountNumber: '001100999888',
                bankAccountHolder: 'CONG TY SKYVN',
                recentTransactions: [
                    {id: 1, transactionType: 'ORDER_SETTLEMENT', description: 'Thanh toán đơn #201', netAmountVnd: 3_500_000, createdAt: '2026-06-15T10:00:00Z'},
                ],
                payouts: [
                    {id: 2, code: 'PO-2026-01', bankName: 'Vietcombank', bankAccountNumber: '001100999888', amountVnd: 5_000_000, status: 'PAID'},
                ],
            });
        }));

        const {container} = renderWallet();

        await waitFor(() => expect(screen.getByText('opsMarketplace.wallet.readOnlyNotice')).toBeTruthy());
        expect(screen.getByText('opsMarketplace.wallet.cards.available')).toBeTruthy();
        expect(screen.getByText('opsMarketplace.wallet.cards.escrowHeld')).toBeTruthy();
        expect(screen.getByText('opsMarketplace.wallet.cards.pendingPayout')).toBeTruthy();
        expect(screen.getByText('opsMarketplace.wallet.cards.totalEarned')).toBeTruthy();
        expect(screen.getByText(/Vietcombank · 001100999888 · CONG TY SKYVN/)).toBeTruthy();
        expect(screen.getByText('Thanh toán đơn #201')).toBeTruthy();
        expect(screen.getByText('PO-2026-01')).toBeTruthy();
        expect(screen.getByText('opsMarketplace.wallet.payouts.status.PAID')).toBeTruthy();

        // Security / business rule: ProviderWalletView in operations portal is strictly read-only —
        // no withdraw/transfer/payout forms or action buttons may exist.
        expect(container.querySelectorAll('form')).toHaveLength(0);
        expect(container.querySelectorAll('input')).toHaveLength(0);
        expect(screen.queryAllByRole('button')).toHaveLength(0);
        expect(screen.getByRole('link', {name: /opsMarketplace\.wallet\.bankSection\.updateLink/}).getAttribute('href')).toBe('/operations/provider/onboarding');
    });

    it('renders empty states when bank info, transactions, and payouts are empty', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            if (String(input).endsWith('/provider/me')) return json({id: 1});
            return json({
                availableBalanceVnd: 0,
                escrowHeldVnd: 0,
                pendingPayoutVnd: 0,
                totalEarnedVnd: 0,
                bankName: null,
                bankAccountNumber: null,
                bankAccountHolder: null,
                recentTransactions: [],
                payouts: [],
            });
        }));

        renderWallet();

        await waitFor(() => expect(screen.getByText('opsMarketplace.wallet.bankSection.empty')).toBeTruthy());
        expect(screen.getByText('opsMarketplace.wallet.transactions.empty')).toBeTruthy();
        expect(screen.getByText('opsMarketplace.wallet.payouts.empty')).toBeTruthy();
    });
});
