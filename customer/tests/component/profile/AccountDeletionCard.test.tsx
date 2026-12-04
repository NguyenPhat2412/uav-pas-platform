// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {AccountDeletionCard} from '@/components/profile/AccountDeletionCard';

const logoutMock = vi.fn(async () => undefined);
const replaceMock = vi.fn();
const toastSuccessMock = vi.fn();
const refetchMock = vi.fn();
const mutateMock = vi.fn();
let mutationOpts: {onSuccess?: (res: {message: string}) => void; onError?: (err: unknown) => void} = {};
let policyQueryState: Record<string, unknown> = {};

vi.mock('next/navigation', () => ({useRouter: () => ({replace: replaceMock})}));
vi.mock('@/providers/AuthContext', () => ({useAuth: () => ({logout: logoutMock})}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k)}),
}));
vi.mock('@/providers/ToastContext', () => ({toast: {success: (...a: unknown[]) => toastSuccessMock(...a)}}));
vi.mock('@/hooks/useDialogFocusTrap', () => ({useDialogFocusTrap: vi.fn()}));
vi.mock('@/hooks/useProfile', () => ({
    useAccountDeletionPolicy: () => policyQueryState,
    useDeleteOwnAccount: (opts: {onSuccess?: (res: {message: string}) => void; onError?: (err: unknown) => void}) => {
        mutationOpts = opts;
        return {mutate: mutateMock, isPending: false};
    },
}));

describe('AccountDeletionCard', () => {
    afterEach(cleanup);
    beforeEach(() => {
        logoutMock.mockClear();
        replaceMock.mockClear();
        toastSuccessMock.mockClear();
        refetchMock.mockClear();
        mutateMock.mockReset();
    });

    it('renders loading, error retry, disabled policy, and ineligible blocker badges', () => {
        policyQueryState = {isPending: true, isError: false, data: undefined, refetch: refetchMock};
        const {rerender} = render(<AccountDeletionCard />);
        expect(screen.getByText('accountDeletion.loading')).toBeTruthy();

        policyQueryState = {isPending: false, isError: true, data: undefined, refetch: refetchMock};
        rerender(<AccountDeletionCard />);
        fireEvent.click(screen.getByRole('button', {name: 'common.retry'}));
        expect(refetchMock).toHaveBeenCalledTimes(1);

        policyQueryState = {
            isPending: false,
            isError: false,
            data: {enabled: false, eligible: false, mode: 'ANONYMIZE', noticeMessage: 'Disabled by admin'},
        };
        rerender(<AccountDeletionCard />);
        expect(screen.getByText('Disabled by admin')).toBeTruthy();

        policyQueryState = {
            isPending: false,
            isError: false,
            data: {
                enabled: true,
                eligible: false,
                mode: 'HARD_DELETE',
                activeMissionCount: 2,
                unpaidInvoiceCount: 1,
                ineligibleReason: 'Active obligations',
            },
        };
        rerender(<AccountDeletionCard />);
        expect(screen.getByText('Active obligations')).toBeTruthy();
        expect((screen.getByRole('button', {name: 'accountDeletion.openAction'}) as HTMLButtonElement).disabled).toBe(true);
    });

    it('enforces confirmation phrase, password, and reason before submitting, then logs out and redirects', async () => {
        policyQueryState = {
            isPending: false,
            isError: false,
            data: {
                enabled: true,
                eligible: true,
                mode: 'ANONYMIZE',
                confirmationPhrase: 'DELETE-ACCOUNT',
                requirePassword: true,
                hasPassword: true,
                requireReason: true,
                activeMissionCount: 0,
                unpaidInvoiceCount: 0,
            },
        };
        mutateMock.mockImplementation(() => {
            void mutationOpts.onSuccess?.({message: 'Account removed'});
        });

        render(<AccountDeletionCard />);
        fireEvent.click(screen.getByRole('button', {name: 'accountDeletion.openAction'}));
        const confirmBtn = screen.getByRole('button', {name: 'accountDeletion.confirmDelete'}) as HTMLButtonElement;
        expect(confirmBtn.disabled).toBe(true);

        fireEvent.change(screen.getByPlaceholderText('DELETE-ACCOUNT'), {target: {value: 'DELETE-ACCOUNT'}});
        fireEvent.change(screen.getByPlaceholderText('accountDeletion.passwordPlaceholder'), {target: {value: 'secret'}});
        fireEvent.change(screen.getByPlaceholderText('accountDeletion.reasonPlaceholder'), {target: {value: 'Done'}});
        expect(confirmBtn.disabled).toBe(false);

        fireEvent.click(confirmBtn);
        expect(mutateMock).toHaveBeenCalledWith({
            confirmationPhrase: 'DELETE-ACCOUNT',
            currentPassword: 'secret',
            reason: 'Done',
        });
        await waitFor(() => expect(logoutMock).toHaveBeenCalledTimes(1));
        expect(toastSuccessMock).toHaveBeenCalledWith('Account removed');
        expect(replaceMock).toHaveBeenCalledWith('/');
    });
});
