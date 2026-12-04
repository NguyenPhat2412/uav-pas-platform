// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {MissionPermitCard} from '@/components/mission/MissionPermitCard';
import type {Mission} from '@/types/mission.types';

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 7}, can: () => true}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (k: string) => k,
        formatDate: (v: string) => v,
        formatNumber: (n: number) => String(n),
    }),
}));

const baseMission: Mission = {
    id: 12,
    code: 'MSN-12',
    title: 'Bridge Inspection',
    status: 'CONFIRMED',
    customerId: 7,
    startTime: '2026-06-01T08:00:00',
    expectedEndTime: '2026-06-01T11:00:00',
    permit: {
        permitNumber: 'CAAV-2026-01',
        permitAuthority: 'Cục Tác chiến',
        validFrom: '2026-06-01T07:00:00',
        validUntil: '2026-06-01T12:00:00',
        maxAltitudeMeters: 120,
        status: 'SUBMITTED',
    },
} as Mission;

describe('MissionPermitCard', () => {
    afterEach(cleanup);

    it('renders permit summary, opens upsert editor, saves updated permit, and handles verification actions', async () => {
        const onUpsert = vi.fn(async () => undefined);
        const onVerify = vi.fn(async () => undefined);

        render(
            <MissionPermitCard
                mission={baseMission}
                onUpsertPermit={onUpsert}
                onVerifyPermit={onVerify}
            />,
        );

        expect(screen.getByText('CAAV-2026-01')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'permit.actions.edit'}));
        fireEvent.click(screen.getByRole('button', {name: 'permit.actions.saveSubmit'}));
        await waitFor(() => expect(onUpsert).toHaveBeenCalledWith(expect.objectContaining({
            permitNumber: 'CAAV-2026-01',
            permitAuthority: 'Cục Tác chiến',
            maxAltitudeMeters: 120,
        })));

        fireEvent.click(screen.getByRole('button', {name: 'permit.verify.approve'}));
        await waitFor(() => expect(onVerify).toHaveBeenCalledWith({approved: true, note: null}));
    });
});
