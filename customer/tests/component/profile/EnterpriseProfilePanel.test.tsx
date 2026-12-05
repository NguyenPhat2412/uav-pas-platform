// @vitest-environment jsdom
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {EnterpriseProfilePanel} from '@/components/profile/EnterpriseProfilePanel';

const toastMock = {success: vi.fn(), error: vi.fn()};
const refetchMock = vi.fn();
const mutateMock = vi.fn();
let mutOpts: {onSuccess?: () => void; onError?: (err: unknown) => void} = {};
let billingQueryState: Record<string, unknown> = {};

vi.mock('@/providers/I18nContext', () => ({useI18n: () => ({t: (k: string) => k})}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => toastMock.success(...a),
        error: (...a: unknown[]) => toastMock.error(...a),
    },
}));
vi.mock('@/hooks/useProfile', () => ({
    useBillingProfile: () => billingQueryState,
    useUpdateBillingProfile: (opts: {onSuccess?: () => void; onError?: (err: unknown) => void}) => {
        mutOpts = opts;
        return {mutate: mutateMock, isPending: false};
    },
}));
vi.mock('@/components/profile/EnterpriseAccessCard', () => ({
    EnterpriseAccessCard: () => <div data-testid="access-card" />,
}));
vi.mock('@/components/profile/TwoFactorSettingsCard', () => ({
    TwoFactorSettingsCard: () => <div data-testid="two-factor-card" />,
}));

describe('EnterpriseProfilePanel', () => {
    beforeEach(() => {
        toastMock.success.mockClear();
        toastMock.error.mockClear();
        refetchMock.mockClear();
        mutateMock.mockReset();
        billingQueryState = {
            isPending: false,
            isError: false,
            refetch: refetchMock,
            data: {
                organizationName: 'UAV Tech',
                taxCode: '0101234567',
                billingEmail: 'vat@uav.vn',
                billingAddress: 'Hà Nội',
                emergencyContactName: 'An',
                emergencyContactPhone: '0901234567',
                version: 4,
            },
        };
    });

    it('opens edit form, submits trimmed fields with optimistic version, and handles 409 conflict & field errors', () => {
        render(<EnterpriseProfilePanel />);
        expect(screen.getByText('UAV Tech')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'enterprise.edit'}));
        fireEvent.change(screen.getByLabelText(/enterprise\.field\.organizationName/), {target: {value: '  UAV Tech JSC  '}});

        mutateMock.mockImplementationOnce(() => mutOpts.onError?.({fields: {taxCode: 'MST không hợp lệ'}}));
        fireEvent.click(screen.getByRole('button', {name: 'enterprise.save'}));
        expect(mutateMock).toHaveBeenCalledWith(expect.objectContaining({
            version: 4,
            fields: expect.objectContaining({organizationName: 'UAV Tech JSC'}),
        }));
        expect(screen.getByText('MST không hợp lệ')).toBeTruthy();

        mutateMock.mockImplementationOnce(() => mutOpts.onError?.({status: 409}));
        fireEvent.click(screen.getByRole('button', {name: 'enterprise.save'}));
        expect(toastMock.error).toHaveBeenCalledWith('enterprise.conflict');
        expect(refetchMock).toHaveBeenCalledTimes(1);

        mutateMock.mockImplementationOnce(() => mutOpts.onSuccess?.());
        fireEvent.click(screen.getByRole('button', {name: 'enterprise.save'}));
        expect(toastMock.success).toHaveBeenCalledWith('enterprise.saved');
    });
});
