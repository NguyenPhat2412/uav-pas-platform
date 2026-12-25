// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {RefundCard} from '@/components/billing/RefundCard';
import {BankAccountsCard} from '@/components/profile/BankAccountsCard';
import {ApiError} from '@/lib/api';
import {confirmDialog} from '@/providers/ConfirmContext';
import type {CustomerRefund} from '@/types/billing.types';
import type {Mission} from '@/types/mission.types';
import type {UserBankAccount} from '@/types/profile.types';

const api = vi.hoisted(() => ({
    bankAccounts: vi.fn(), addBankAccount: vi.fn(), makeDefaultBankAccount: vi.fn(), removeBankAccount: vi.fn(),
    refunds: vi.fn(), chooseRefundAccount: vi.fn(),
}));
vi.mock('@/api/profile.api', () => ({profileService: api, avatarService: {}}));
vi.mock('@/api/customer-billing.api', () => ({customerBillingService: api}));
vi.mock('@/providers/AuthContext', () => ({useAuth: () => ({user: {id: 7}})}));
vi.mock('@/providers/ConfirmContext', () => ({confirmDialog: vi.fn(async () => true)}));
vi.mock('@/providers/ToastContext', () => ({toast: {success: vi.fn(), error: vi.fn()}}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string, params?: Record<string, unknown>) => params ? `${key}:${Object.values(params).join('|')}` : key,
        formatCurrency: (n: number) => `${n}đ`,
        formatDate: (v: string) => v,
    }),
}));

const vcb: UserBankAccount = {id: 1, bankName: 'Vietcombank', accountNumber: '007100012345', accountHolder: 'NGUYEN VAN A', defaultAccount: true};
const tcb: UserBankAccount = {id: 2, bankName: 'Techcombank', accountNumber: '19036667778889', accountHolder: 'NGUYEN VAN A', defaultAccount: false};
const refund = (over: Partial<CustomerRefund> = {}): CustomerRefund => ({
    id: 5, invoiceId: 9, invoiceCode: 'INV-9', missionId: 3, missionCode: 'MSN-3', customerId: 7, customerName: 'A', customerEmail: 'a@x.vn',
    amountVnd: 1_000_000, status: 'PENDING', reason: null, bankName: vcb.bankName, bankAccountNumber: vcb.accountNumber, bankAccountHolder: vcb.accountHolder,
    bankReference: null, adminNote: null, processedBy: null, processedAt: null, createdAt: '2026-12-25', ...over,
});
const mission = (billingStatus: string) => ({id: 3, billingStatus}) as Mission;
const show = (node: ReactNode) => render(
    <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}>{node}</QueryClientProvider>,
);
const fill = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), {target: {value}});

beforeEach(() => {
    Object.values(api).forEach(fn => fn.mockReset());
    api.bankAccounts.mockResolvedValue([vcb, tcb]);
});
afterEach(cleanup);

describe('RefundCard', () => {
    it('stays out of the way for orders that owe nothing', () => {
        const {container} = show(<RefundCard mission={mission('PAID')}/>);
        expect(container.firstChild).toBeNull();
        expect(api.refunds).not.toHaveBeenCalled();
    });

    it('preselects where the money goes and lets the customer pick another saved account', async () => {
        api.refunds.mockResolvedValue([refund({id: 4, missionId: 99, amountVnd: 1}), refund()]);
        api.chooseRefundAccount.mockResolvedValue(refund({bankName: tcb.bankName, bankAccountNumber: tcb.accountNumber}));
        show(<RefundCard mission={mission('REFUND_PENDING')}/>);

        expect(await screen.findByText('refunds.title:1000000đ')).toBeTruthy();
        const [first, second] = await screen.findAllByRole<HTMLInputElement>('radio');
        expect([first.checked, second.checked]).toEqual([true, false]);
        fireEvent.click(second);
        await waitFor(() => expect(api.chooseRefundAccount).toHaveBeenCalledWith(5, 2));
        await waitFor(() => expect(second.checked).toBe(true));
    });

    it('asks for an account when none is saved, and uses the new one at once', async () => {
        // The list reloads with the new account straight away, which takes the form off the screen.
        api.bankAccounts.mockResolvedValueOnce([]).mockResolvedValue([{...vcb, id: 8}]);
        api.refunds.mockResolvedValue([refund({bankName: null, bankAccountNumber: null, bankAccountHolder: null})]);
        api.addBankAccount.mockResolvedValue({...vcb, id: 8});
        api.chooseRefundAccount.mockResolvedValue(refund());
        show(<RefundCard mission={mission('REFUND_PENDING')}/>);

        expect(await screen.findByText('refunds.chooseHint')).toBeTruthy();
        fireEvent.click(await screen.findByRole('button', {name: 'bankAccounts.save'}));
        expect(screen.getAllByText(/bankAccounts\.errors\./)).toHaveLength(3);
        expect(api.addBankAccount).not.toHaveBeenCalled();

        fill(/bankAccounts\.bankName/, 'Vietcombank');
        fill(/bankAccounts\.accountNumber/, '0071 0001 2345');
        fill(/bankAccounts\.accountHolder/, 'Nguyen Van A');
        fireEvent.click(screen.getByRole('button', {name: 'bankAccounts.save'}));
        await waitFor(() => expect(api.chooseRefundAccount).toHaveBeenCalledWith(5, 8));
    });

    it('names the target when that account was deleted from the profile, and shows the proof once paid', async () => {
        api.bankAccounts.mockResolvedValue([tcb]);
        api.refunds.mockResolvedValue([refund()]);
        const {unmount} = show(<RefundCard mission={mission('REFUND_PENDING')}/>);
        expect(await screen.findByText('refunds.sendingTo:Vietcombank ••••2345')).toBeTruthy();
        unmount();

        api.refunds.mockResolvedValue([refund({status: 'REFUNDED', bankReference: 'FT123', processedAt: '2026-12-26'})]);
        show(<RefundCard mission={mission('REFUNDED')}/>);
        expect(await screen.findByText('refunds.done:1000000đ')).toBeTruthy();
        expect(screen.getByText('refunds.reference:FT123|2026-12-26')).toBeTruthy();
        expect(screen.queryByRole('radio')).toBeNull();
    });
});

describe('BankAccountsCard', () => {
    it('lists accounts, changes the default and removes one after asking', async () => {
        api.makeDefaultBankAccount.mockResolvedValue([{...tcb, defaultAccount: true}, {...vcb, defaultAccount: false}]);
        api.removeBankAccount.mockResolvedValue([{...tcb, defaultAccount: true}]);
        show(<BankAccountsCard/>);
        fireEvent.click(await screen.findByRole('button', {name: 'bankAccounts.makeDefault'}));
        await waitFor(() => expect(within(screen.getAllByRole('listitem')[0]).getByText('bankAccounts.default')).toBeTruthy());

        vi.mocked(confirmDialog).mockResolvedValueOnce(false);
        const removeVcb = () => fireEvent.click(screen.getByRole('button', {name: 'bankAccounts.remove Vietcombank ••••2345'}));
        removeVcb();
        await waitFor(() => expect(confirmDialog).toHaveBeenCalled());
        expect(api.removeBankAccount).not.toHaveBeenCalled();
        removeVcb();
        await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1));
    });

    it('shows a refusal next to the field it is about, or below the form', async () => {
        api.bankAccounts.mockResolvedValue([]);
        api.addBankAccount
            .mockRejectedValueOnce(new ApiError(409, 'Conflict', 'Trùng', '/x', 'BANK_ACCOUNT_DUPLICATE', {accountNumber: 'Bạn đã lưu tài khoản này rồi.'}))
            .mockRejectedValueOnce(new ApiError(409, 'Conflict', 'Bạn lưu được tối đa 5 tài khoản.', '/x', 'BANK_ACCOUNT_LIMIT'));
        show(<BankAccountsCard/>);
        fireEvent.click(await screen.findByRole('button', {name: /bankAccounts\.add/}));
        fill(/bankAccounts\.bankName/, 'ACB');
        fill(/bankAccounts\.accountNumber/, '12345678');
        fill(/bankAccounts\.accountHolder/, 'A');
        const save = screen.getByRole('button', {name: 'bankAccounts.save'});
        fireEvent.click(save);
        expect(await screen.findByText('Bạn đã lưu tài khoản này rồi.')).toBeTruthy();
        fireEvent.click(save);
        expect(await screen.findByText('Bạn lưu được tối đa 5 tài khoản.')).toBeTruthy();
    });
});
