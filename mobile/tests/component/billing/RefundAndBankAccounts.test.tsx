import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {Alert} from 'react-native';
import {RefundCard} from '@/components/billing/RefundCard';
import {BankAccountsCard} from '@/components/profile/BankAccountsCard';
import {renderWithProviders} from '../_setup/render';
import {toast} from '../_setup/toast-mock';

const api = vi.hoisted(() => ({
    bankAccounts: vi.fn(), addBankAccount: vi.fn(), makeDefaultBankAccount: vi.fn(), removeBankAccount: vi.fn(),
    refunds: vi.fn(), chooseRefundAccount: vi.fn(),
}));
vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/api/profile.api', () => ({profileService: api, avatarService: {}}));
vi.mock('@/api/customer-billing.api', () => ({customerBillingService: api, bankTransferService: {}}));

const vcb = {id: 1, bankName: 'Vietcombank', accountNumber: '007100012345', accountHolder: 'NGUYEN VAN A', defaultAccount: true};
const tcb = {id: 2, bankName: 'Techcombank', accountNumber: '19036667778889', accountHolder: 'NGUYEN VAN A', defaultAccount: false};
const refund = (over = {}) => ({
    id: 5, missionId: 3, amountVnd: 1_000_000, status: 'PENDING', bankName: vcb.bankName, bankAccountNumber: vcb.accountNumber,
    bankReference: null, processedAt: null, ...over,
});
const show = (node: React.ReactElement) => renderWithProviders(
    <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}>{node}</QueryClientProvider>,
);

describe('refunds and saved bank accounts on the phone', () => {
    beforeEach(() => {
        Object.values(api).forEach(fn => fn.mockReset());
        toast.show.mockClear();
        api.bankAccounts.mockResolvedValue([vcb, tcb]);
    });

    test('the refund goes to the default account until the customer taps another one', async () => {
        api.refunds.mockResolvedValue([refund()]);
        api.chooseRefundAccount.mockResolvedValue(refund({bankName: tcb.bankName, bankAccountNumber: tcb.accountNumber}));
        show(<RefundCard mission={{id: 3, billingStatus: 'REFUND_PENDING'}}/>);
        expect(await screen.findByText(/Bạn sẽ được hoàn/)).toBeTruthy();
        fireEvent.click(await screen.findByText(/Techcombank/));
        await waitFor(() => expect(api.chooseRefundAccount).toHaveBeenCalledWith(5, 2));
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith('Đã chọn tài khoản nhận tiền hoàn', 'success'));
    });

    test('without a saved account the customer adds one in place and it is used', async () => {
        // The list reloads with the new account straight away, which takes the form off the screen.
        api.bankAccounts.mockResolvedValueOnce([]).mockResolvedValue([{...vcb, id: 8}]);
        api.refunds.mockResolvedValue([refund({bankName: null, bankAccountNumber: null})]);
        api.addBankAccount.mockRejectedValueOnce(new Error('Bạn lưu được tối đa 5 tài khoản.')).mockResolvedValueOnce({...vcb, id: 8});
        api.chooseRefundAccount.mockResolvedValue(refund());
        show(<RefundCard mission={{id: 3, billingStatus: 'REFUND_PENDING'}}/>);
        const save = await screen.findByText('Lưu tài khoản');
        fireEvent.click(save);
        expect(screen.getByText('Số tài khoản gồm 4 đến 19 chữ hoặc số.')).toBeTruthy();
        const [bank, number, holder] = screen.getAllByRole('textbox');
        fireEvent.change(bank, {target: {value: 'Vietcombank'}});
        fireEvent.change(number, {target: {value: '0071 0001 2345'}});
        fireEvent.change(holder, {target: {value: 'Nguyen Van A'}});
        fireEvent.click(save);
        await waitFor(() => expect(toast.show).toHaveBeenCalledWith('Bạn lưu được tối đa 5 tài khoản.', 'error'));
        fireEvent.click(screen.getByText('Lưu tài khoản'));
        await waitFor(() => expect(api.chooseRefundAccount).toHaveBeenCalledWith(5, 8));
    });

    test('a finished refund shows the transfer code; other orders show nothing', async () => {
        api.refunds.mockResolvedValue([refund({status: 'REFUNDED', bankReference: 'FT123', processedAt: '2026-12-26T08:00:00'})]);
        const {unmount} = show(<RefundCard mission={{id: 3, billingStatus: 'REFUNDED'}}/>);
        expect(await screen.findByText(/FT123/)).toBeTruthy();
        unmount();
        api.refunds.mockClear();
        show(<RefundCard mission={{id: 3, billingStatus: 'PAID'}}/>);
        expect(api.refunds).not.toHaveBeenCalled();
    });

    test('the profile changes the default account and removes one after asking', async () => {
        api.makeDefaultBankAccount.mockResolvedValue([{...tcb, defaultAccount: true}, {...vcb, defaultAccount: false}]);
        api.removeBankAccount.mockResolvedValue([{...tcb, defaultAccount: true}]);
        const alert = vi.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => buttons?.[1]?.onPress?.());
        show(<BankAccountsCard/>);
        fireEvent.click(await screen.findByText('Đặt mặc định'));
        await waitFor(() => expect(api.makeDefaultBankAccount).toHaveBeenCalledWith(2));
        fireEvent.click(screen.getAllByText('Xoá')[1]);
        await waitFor(() => expect(api.removeBankAccount).toHaveBeenCalledWith(1));
        await waitFor(() => expect(screen.queryByText(/Vietcombank/)).toBeNull());
        alert.mockRestore();
    });
});
