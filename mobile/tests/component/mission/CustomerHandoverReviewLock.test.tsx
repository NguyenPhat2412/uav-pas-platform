import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen} from '@testing-library/react';
import {CustomerHandoverReviewCard} from '@/components/mission/CustomerHandoverReviewCard';
import {renderWithProviders} from '../_setup/render';
import {m, q} from '../_setup/query';
import {invoice, page, review} from '../_setup/fixtures';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    reviewQuery: {} as Record<string, unknown>,
    invoices: {} as Record<string, unknown>,
    upsertReview: {} as Record<string, unknown> & { mutate: ReturnType<typeof vi.fn> },
}));

vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useMissionReview: () => h.reviewQuery,
    useMissionActions: () => ({upsertReview: h.upsertReview}),
}));
vi.mock('@/hooks/useCustomerBilling', () => ({useBilling: () => ({invoices: h.invoices})}));

const LOCKED = 'Đã giải ngân ký quỹ — đánh giá đã được khoá';
const submitButton = () => screen.queryByRole('button', {name: /Lưu nghiệm thu|Cập nhật đánh giá/});

describe('CustomerHandoverReviewCard escrow lock', () => {
    beforeEach(() => {
        toast.show.mockClear();
        h.upsertReview = m({}) as typeof h.upsertReview;
        h.invoices = q(page([invoice({missionId: 42, status: 'PAID', escrowStatus: 'HELD'})]));
    });

    test('released escrow + existing review renders read-only with the locked hint', () => {
        h.reviewQuery = q(review());
        h.invoices = q(page([invoice({missionId: 42, status: 'PAID', escrowStatus: 'RELEASED'})]));
        renderWithProviders(<CustomerHandoverReviewCard missionId={42} isMarketplace/>);

        expect(screen.getByText(LOCKED)).toBeTruthy();
        expect(screen.getByRole('checkbox').getAttribute('aria-disabled')).toBe('true');
        expect(screen.getAllByRole('button', {name: /\d\/5$/}).every(b => b.getAttribute('aria-disabled') === 'true')).toBe(true);
        expect(submitButton()).toBeNull();
        expect(h.upsertReview.mutate).not.toHaveBeenCalled();
    });

    test('sends deliverablesAccepted explicitly and maps 409 REVIEW_LOCKED to the lock toast', () => {
        h.reviewQuery = q({...review(), reviewed: false, deliverablesAccepted: undefined});
        h.upsertReview.mutate = vi.fn((_vars, opts?: { onError?: (e: unknown) => void }) =>
            opts?.onError?.({status: 409, code: 'REVIEW_LOCKED', message: 'locked'}),
        );
        renderWithProviders(<CustomerHandoverReviewCard missionId={42} isMarketplace/>);

        fireEvent.click(submitButton()!);
        expect(h.upsertReview.mutate).toHaveBeenCalledWith(
            expect.objectContaining({id: 42, data: expect.objectContaining({deliverablesAccepted: true})}),
            expect.anything(),
        );
        expect(toast.show).toHaveBeenCalledWith(LOCKED, 'error');
        expect(h.invoices.refetch).toHaveBeenCalled();
    });

    test('released escrow without a review still allows a first, accepted-only submission', () => {
        h.reviewQuery = q({...review(), reviewed: false, deliverablesAccepted: false});
        h.invoices = q(page([invoice({missionId: 42, status: 'PAID', escrowStatus: 'RELEASED'})]));
        renderWithProviders(<CustomerHandoverReviewCard missionId={42} isMarketplace/>);

        expect(screen.getByRole('checkbox').getAttribute('aria-disabled')).toBe('true');
        fireEvent.click(submitButton()!);
        expect(h.upsertReview.mutate).toHaveBeenCalledWith(
            expect.objectContaining({data: expect.objectContaining({deliverablesAccepted: true})}),
            expect.anything(),
        );
    });
});
