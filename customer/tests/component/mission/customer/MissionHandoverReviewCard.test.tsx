// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {MissionHandoverReviewCard} from '@/components/mission/customer/MissionHandoverReviewCard';

const upsertReviewAsync = vi.fn();

vi.mock('@/providers/I18nContext', () => ({useI18n: () => ({t: (k: string) => k})}));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useMissionReview: () => ({data: null}),
    useMissionActions: () => ({
        upsertReview: {mutateAsync: upsertReviewAsync, isPending: false},
    }),
}));

describe('MissionHandoverReviewCard', () => {
    afterEach(cleanup);
    beforeEach(() => upsertReviewAsync.mockReset());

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
