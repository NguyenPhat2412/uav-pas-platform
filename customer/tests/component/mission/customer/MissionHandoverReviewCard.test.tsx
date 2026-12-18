// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {MissionHandoverReviewCard} from '@/components/mission/customer/MissionHandoverReviewCard';

const upsertReviewAsync = vi.fn();
const billing = vi.hoisted(() => ({invoices: [] as Array<Record<string, unknown>>}));

vi.mock('@/providers/I18nContext', () => ({useI18n: () => ({t: (k: string) => k})}));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useBilling: () => ({invoices: {data: {content: billing.invoices}}}),
}));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useMissionReview: () => ({data: null}),
    useMissionActions: () => ({
        upsertReview: {mutateAsync: upsertReviewAsync, isPending: false},
    }),
}));

describe('MissionHandoverReviewCard', () => {
    afterEach(cleanup);
    beforeEach(() => {
        upsertReviewAsync.mockReset();
        billing.invoices = [];
    });

    it('lets customer rate stars, toggle acceptance, submit review, and shows error alert on failure', async () => {
        upsertReviewAsync.mockResolvedValueOnce({});
        render(<MissionHandoverReviewCard missionId={44} />);

        fireEvent.click(screen.getByRole('radio', {name: 'capabilities.review.overallRating: 4/5'}));
        fireEvent.change(screen.getByPlaceholderText('capabilities.review.commentPlaceholder'), {target: {value: 'Rõ nét'}});
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.review.submit'}));

        await waitFor(() => expect(upsertReviewAsync).toHaveBeenCalledWith({
            id: 44,
            payload: expect.objectContaining({
                overallRating: 4,
                deliverablesAccepted: true,
                comment: 'Rõ nét',
            }),
        }));
        expect(screen.getByRole('status').textContent).toBe('capabilities.review.savedToast');

        upsertReviewAsync.mockRejectedValueOnce(new Error('Server busy'));
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.review.submit'}));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Server busy'));
    });

    it('always sends deliverablesAccepted explicitly, including an un-accept', async () => {
        upsertReviewAsync.mockResolvedValue({});
        render(<MissionHandoverReviewCard missionId={44} />);
        fireEvent.click(screen.getByRole('switch'));
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.review.submit'}));
        await waitFor(() => expect(upsertReviewAsync).toHaveBeenCalledWith({
            id: 44,
            payload: expect.objectContaining({deliverablesAccepted: false}),
        }));
    });

    it('is read-only with a lock note once the mission escrow is released and the review exists', () => {
        billing.invoices = [{id: 1, missionId: 44, status: 'PAID', escrowStatus: 'RELEASED'}];
        const reviewed = {reviewed: true, overallRating: 4, deliverablesAccepted: true, comment: 'Ổn'} as never;
        const {rerender} = render(<MissionHandoverReviewCard missionId={44} externalReview={reviewed} />);
        expect(screen.getByText('capabilities.review.lockedNote')).toBeTruthy();
        expect(screen.queryByRole('button', {name: 'capabilities.review.update'})).toBeNull();

        // A first review after an auto-release is still allowed by the backend
        rerender(<MissionHandoverReviewCard missionId={44} externalReview={{reviewed: false} as never} />);
        expect(screen.getByRole('button', {name: 'capabilities.review.submit'})).toBeTruthy();
    });

    it('switches to the locked read-only view on 409 REVIEW_LOCKED', async () => {
        upsertReviewAsync.mockRejectedValueOnce(Object.assign(new Error('Khoá'), {code: 'REVIEW_LOCKED'}));
        render(
            <MissionHandoverReviewCard
                missionId={44}
                externalReview={{reviewed: true, overallRating: 5, deliverablesAccepted: true} as never}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.review.update'}));
        await waitFor(() => expect(screen.getByText('capabilities.review.lockedNote')).toBeTruthy());
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('renders read-only operations view for reviewed and unreviewed missions', () => {
        const {rerender} = render(<MissionHandoverReviewCard missionId={44} readOnly externalReview={null} />);
        expect(screen.getByText('capabilities.review.emptyOps')).toBeTruthy();

        rerender(
            <MissionHandoverReviewCard
                missionId={44}
                readOnly
                externalReview={{reviewed: true, overallRating: 5, deliverablesAccepted: true, comment: 'Xuất sắc'} as never}
            />,
        );
        expect(screen.getByText(/Xuất sắc/)).toBeTruthy();
    });
});
