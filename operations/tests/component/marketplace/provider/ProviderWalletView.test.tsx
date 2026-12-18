// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ProviderWalletView} from '@/components/marketplace/provider/ProviderWalletView';

const toastSuccess = vi.fn();

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string) => key,
        formatDate: (iso: string) => iso,
    }),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...args: unknown[]) => toastSuccess(...args),
    },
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

const SAMPLE_WALLET = {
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
};

describe('components/marketplace/provider/ProviderWalletView', () => {
    beforeEach(() => {
        toastSuccess.mockReset();
    });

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

    it('renders balance cards, bank details, transactions, payouts, and submits payout requests via modal', async () => {
        const payoutRequests: Array<{url: string; body: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            if (url.endsWith('/provider/me')) return json({id: 1, displayName: 'SkyVN'});
            if (url.endsWith('/provider/payouts') && init.method === 'POST') {
                payoutRequests.push({url, body: JSON.parse(String(init.body ?? '{}'))});
                return json({id: 10, code: 'PO-2026-02', amountVnd: 6_250_000, status: 'PENDING'}, 201);
            }
            return json(SAMPLE_WALLET);
        }));

        renderWallet();

        await waitFor(() => expect(screen.getByText('opsMarketplace.wallet.cards.available')).toBeTruthy());
        expect(screen.getByText('opsMarketplace.wallet.cards.escrowHeld')).toBeTruthy();
        expect(screen.getByText('opsMarketplace.wallet.cards.pendingPayout')).toBeTruthy();
        expect(screen.getByText('opsMarketplace.wallet.cards.totalEarned')).toBeTruthy();
        expect(screen.getByText(/Vietcombank · 001100999888 · CONG TY SKYVN/)).toBeTruthy();
        expect(screen.getByText('Thanh toán đơn #201')).toBeTruthy();
        expect(screen.getByText('PO-2026-01')).toBeTruthy();
        expect(screen.getByText('opsMarketplace.wallet.payouts.status.PAID')).toBeTruthy();
        expect(screen.getByRole('link', {name: /opsMarketplace\.wallet\.bankSection\.updateLink/}).getAttribute('href')).toBe('/operations/provider/onboarding');

        const openBtn = screen.getByRole('button', {name: 'opsMarketplace.wallet.withdraw.openBtn'}) as HTMLButtonElement;
        expect(openBtn.disabled).toBe(false);
        fireEvent.click(openBtn);

        expect(screen.getByRole('dialog')).toBeTruthy();

        // Validation rejects invalid amount
        const submitBtn = screen.getByRole('button', {name: 'opsMarketplace.wallet.withdraw.submitBtn'});
        fireEvent.click(submitBtn);
        expect(screen.getByRole('alert').textContent).toContain('opsMarketplace.wallet.withdraw.invalidAmountError');

        // Quick presets set 50% and Max cleanly
        const amountInput = screen.getByPlaceholderText('opsMarketplace.wallet.withdraw.amountPlaceholder') as HTMLInputElement;
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.wallet.withdraw.presetMax'}));
        expect(amountInput.value).toBe('12500000');
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.wallet.withdraw.presetHalf'}));
        expect(amountInput.value).toBe('6250000');

        const noteInput = screen.getByPlaceholderText('opsMarketplace.wallet.withdraw.notePlaceholder');
        fireEvent.change(noteInput, {target: {value: 'Đối soát tháng 6'}});
        fireEvent.click(submitBtn);

        await waitFor(() => expect(payoutRequests).toHaveLength(1));
        expect(payoutRequests[0].body).toEqual({
            amountVnd: 6_250_000,
            providerNote: 'Đối soát tháng 6',
        });
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(toastSuccess).toHaveBeenCalledWith('opsMarketplace.wallet.withdraw.successToast');
    });

    it('displays actionable error inside modal when payout request fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const url = String(input);
            if (url.endsWith('/provider/me')) return json({id: 1, displayName: 'SkyVN'});
            if (url.endsWith('/provider/payouts') && init.method === 'POST') {
                return json({message: 'Số dư không đủ để rút'}, 400);
            }
            return json(SAMPLE_WALLET);
        }));

        renderWallet();
        await waitFor(() => expect(screen.getByRole('button', {name: 'opsMarketplace.wallet.withdraw.openBtn'})).toBeTruthy());

        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.wallet.withdraw.openBtn'}));
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.wallet.withdraw.presetMax'}));
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.wallet.withdraw.submitBtn'}));

        await waitFor(() => {
            expect(screen.getByRole('alert').textContent).toContain('Số dư không đủ để rút');
        });
        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('disables withdrawal button with hint tooltip when bank info or balance is missing', async () => {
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

        const openBtn = screen.getByRole('button', {name: 'opsMarketplace.wallet.withdraw.openBtn'}) as HTMLButtonElement;
        expect(openBtn.disabled).toBe(true);
        expect(openBtn.getAttribute('title')).toBe('opsMarketplace.wallet.withdraw.bankRequiredHint');
    });
});
