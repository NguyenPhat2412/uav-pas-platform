// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {MissionPermitCard} from '@/components/mission/MissionPermitCard';
import type {Mission, MissionMedia} from '@/types/mission.types';

const authState = {
    user: {id: 1} as { id: number } | null,
    perms: new Set<string>(['MISSION_VIEW', 'MISSION_CONFIRM', 'MISSION_MEDIA_UPLOAD', 'MEDIA_VIEW']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        can: (code: string) => authState.perms.has(code),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        t: (key: string) => key,
        formatDate: (iso: string) => iso,
        formatDateTime: (iso: string) => iso,
        formatNumber: (n: number) => String(n),
    }),
}));

const baseMission: Mission = {
    id: 42,
    code: 'MS-042',
    title: 'Khảo sát cầu Rồng',
    status: 'CONFIRMED',
    customerId: 99,
    startTime: '2026-06-10T08:00:00Z',
    expectedEndTime: '2026-06-10T10:00:00Z',
    permit: {
        status: 'PENDING',
        permitRequired: true,
    },
} as unknown as Mission;

describe('components/mission/MissionPermitCard', () => {
    beforeEach(() => {
        authState.user = {id: 1};
        authState.perms = new Set(['MISSION_VIEW', 'MISSION_CONFIRM', 'MISSION_MEDIA_UPLOAD', 'MEDIA_VIEW']);
    });

    afterEach(cleanup);

    it('renders pending guidance, opens upsert form, submits permit, and handles save error', async () => {
        const onUpsertPermit = vi.fn()
            .mockRejectedValueOnce(new Error('Permit conflict'))
            .mockResolvedValueOnce({});

        render(
            <MissionPermitCard
                mission={baseMission}
                onUpsertPermit={onUpsertPermit}
            />,
        );

        expect(screen.getByText(/permit\.guidance\.PENDING/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /permit\.actions\.submitNew/}));

        const numberInput = screen.getByLabelText(/permit\.fields\.permitNumber/);
        const authorityInput = screen.getByLabelText(/permit\.fields\.permitAuthority/);
        fireEvent.change(numberInput, {target: {value: 'GP-2026-99'}});
        fireEvent.change(authorityInput, {target: {value: 'Cục Tác chiến'}});

        // First save fails -> displays inline error alert and keeps editor open
        fireEvent.click(screen.getByRole('button', {name: /permit\.actions\.saveSubmit/}));
        await waitFor(() => expect(screen.getByText('Permit conflict')).toBeTruthy());

        // Second save succeeds -> closes editor
        fireEvent.click(screen.getByRole('button', {name: /permit\.actions\.saveSubmit/}));
        await waitFor(() => expect(onUpsertPermit).toHaveBeenCalledTimes(2));
        expect(onUpsertPermit).toHaveBeenLastCalledWith(expect.objectContaining({
            permitNumber: 'GP-2026-99',
            permitAuthority: 'Cục Tác chiến',
        }));
        await waitFor(() => expect(screen.queryByRole('button', {name: /permit\.actions\.saveSubmit/})).toBeNull());
    });

    it('uploads permit scan, downloads attached document, and verifies (approves/rejects) submitted permits', async () => {
        const onUploadScan = vi.fn().mockResolvedValue({
            media: {id: 77, originalName: 'scan.pdf', type: 'DOCUMENT'},
            mediaRole: 'DOCUMENT',
        } as unknown as MissionMedia);
        const onVerifyPermit = vi.fn()
            .mockResolvedValueOnce({})
            .mockRejectedValueOnce(new Error('Verify failed'));
        const onDownloadMedia = vi.fn();

        const submittedMission: Mission = {
            ...baseMission,
            permit: {
                status: 'SUBMITTED',
                permitRequired: true,
                permitNumber: 'GP-123',
                permitAuthority: 'Bộ Quốc phòng',
                permitMediaId: 77,
            },
        } as unknown as Mission;

        const mediaItems = [{
            id: 1,
            mediaRole: 'DOCUMENT',
            media: {id: 77, originalName: 'scan.pdf', type: 'DOCUMENT'},
        }] as unknown as MissionMedia[];

        const view = render(
            <MissionPermitCard
                mission={submittedMission}
                mediaItems={mediaItems}
                onUpsertPermit={vi.fn().mockResolvedValue({})}
                onVerifyPermit={onVerifyPermit}
                onUploadScan={onUploadScan}
                onDownloadMedia={onDownloadMedia}
            />,
        );

        expect(screen.getByText('GP-123')).toBeTruthy();

        // Download attached document
        fireEvent.click(screen.getByRole('button', {name: /permit\.actions\.downloadScan/i}));
        expect(onDownloadMedia).toHaveBeenCalledWith(77);

        // Verify approve
        const noteInput = screen.getByLabelText(/permit\.verify\.noteLabel/i);
        fireEvent.change(noteInput, {target: {value: 'Hợp lệ'}});
        fireEvent.click(screen.getByRole('button', {name: /permit\.verify\.approve/}));
        await waitFor(() => expect(onVerifyPermit).toHaveBeenCalledWith({approved: true, note: 'Hợp lệ'}));

        // Verify reject fails -> displays error
        fireEvent.click(screen.getByRole('button', {name: /permit\.verify\.reject/}));
        await waitFor(() => expect(screen.getByText('Verify failed')).toBeTruthy());

        // Open edit form and upload scan
        fireEvent.click(screen.getByRole('button', {name: /permit\.actions\.edit/}));
        const fileInput = view.container.querySelector('input[type="file"]') as HTMLInputElement;
        fireEvent.change(fileInput, {
            target: {files: [new File(['pdf'], 'new-permit.pdf', {type: 'application/pdf'})]},
        });
        await waitFor(() => expect(onUploadScan).toHaveBeenCalledTimes(1));
    });

    it('hides edit and verify controls when user lacks permissions', () => {
        authState.perms = new Set(['MISSION_VIEW']);
        render(
            <MissionPermitCard
                mission={baseMission}
                onUpsertPermit={vi.fn()}
                onVerifyPermit={vi.fn()}
            />,
        );
        expect(screen.queryByRole('button', {name: /permit\.actions\.submitNew/})).toBeNull();
        expect(screen.queryByRole('button', {name: /permit\.actions\.approve/})).toBeNull();
    });
});
