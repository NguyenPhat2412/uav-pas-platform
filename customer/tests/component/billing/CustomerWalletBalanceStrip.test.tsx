// @vitest-environment jsdom
import {cleanup, render, screen} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';

const state = vi.hoisted(() => ({ownerId: 7}));
vi.mock('next/link', () => ({default: ({href, children}: {href: string; children: React.ReactNode}) => <a href={href}>{children}</a>}));
vi.mock('@/hooks/useQueryClientAvailable', () => ({useQueryClientAvailable: () => true}));
vi.mock('@/providers/AuthContext', () => ({useAuth: () => ({user: {id: 7}})}));
vi.mock('@/providers/I18nContext', () => ({useI18n: () => ({t: (k: string) => k, formatCurrency: (n: number) => `${n}₫`})}));
vi.mock('@/hooks/useMarketplace', () => ({
    useMyProviderProfile: () => ({data: {userId: state.ownerId}}),
    useMyProviderWallet: (enabled: boolean) => ({data: enabled ? {availableBalanceVnd: 500} : undefined}),
}));

import {CustomerWalletBalanceStrip} from '@/components/billing/CustomerWalletBalanceStrip';

afterEach(cleanup);

it('shows the wallet to the fleet owner and requests nothing for a fleet pilot', () => {
    const {rerender} = render(<CustomerWalletBalanceStrip/>);
    expect(screen.getByText('500₫')).toBeTruthy();
    state.ownerId = 99;
    rerender(<CustomerWalletBalanceStrip key="pilot"/>);
    expect(screen.queryByTestId('billing-wallet-strip')).toBeNull();
});
