// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {ApiError} from '@/lib/api';

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k}),
}));

const refreshUser = vi.fn();
const authState = {
    user: {id: 1, fullName: '', username: 'ops_user', email: 'ops@uav.vn', role: 'OPERATOR'} as Record<string, unknown> | null,
    permissions: ['UAV_VIEW', 'MISSION_VIEW'] as string[] | undefined,
    refreshUser,
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => authState,
}));

const profileQuery = {
    data: undefined as {fullName?: string | null; phoneNumber?: string | null; revision: number} | undefined,
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
};

const saveMut = {
    mutateAsync: vi.fn(),
    isPending: false,
    error: null as unknown,
};

vi.mock('@/hooks/useProfile', () => ({
    useOwnProfile: () => profileQuery,
    useUpdateProfile: () => saveMut,
}));

vi.mock('@/components/layout/OperationsPage', () => ({
    OperationsPage: ({children}: {children: React.ReactNode}) => <div>{children}</div>,
}));

vi.mock('@/components/profile/AvatarEditor', () => ({
    AvatarEditor: ({name}: {name: string}) => <div data-testid="avatar-editor">{name}</div>,
}));

vi.mock('@/components/profile/PasswordChangeCard', () => ({
    PasswordChangeCard: () => <div data-testid="pw-card" />,
}));

vi.mock('@/components/profile/TwoFactorSettingsCard', () => ({
    TwoFactorSettingsCard: () => <div data-testid="2fa-card" />,
}));

vi.mock('@/components/profile/AccountDeletionCard', () => ({
    AccountDeletionCard: () => <div data-testid="del-card" />,
}));

import OperationsProfilePanel from '@/components/profile/OperationsProfilePanel';

describe('OperationsProfilePanel branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authState.user = {id: 1, fullName: '', username: 'ops_user', email: 'ops@uav.vn', role: 'OPERATOR'};
        authState.permissions = ['UAV_VIEW', 'MISSION_VIEW'];
        profileQuery.data = undefined;
        profileQuery.refetch = vi.fn();
        saveMut.mutateAsync = vi.fn().mockResolvedValue({});
        saveMut.error = null;
    });

    afterEach(() => cleanup());

    it('covers profile data arrival sync, phone edit, field error rejection, conflict error reload button, and displayName fallbacks', async () => {
        // Initially no profile.data & no permissions -> falls back to user.username
        authState.permissions = undefined;
        const {rerender} = render(<OperationsProfilePanel />);
        expect(screen.getByTestId('avatar-editor').textContent).toBe('ops_user');

        // Profile arrives with null fullName & null phoneNumber -> syncs fields state
        profileQuery.data = {fullName: null, phoneNumber: null, revision: 1};
        authState.permissions = ['UAV_VIEW'];
        rerender(<OperationsProfilePanel />);

        const phoneInput = screen.getByLabelText(/admin\.profile\.phone/);
        fireEvent.change(phoneInput, {target: {value: '0901234567'}});

        // Submit rejecting with field errors
        saveMut.mutateAsync.mockRejectedValueOnce(
            new ApiError(400, 'Bad Request', 'Invalid', '/me', 'VALIDATION', {
                fullName: 'Name too short',
                phoneNumber: 'Invalid phone',
            }),
        );
        fireEvent.click(screen.getByText('admin.profile.save'));
        await waitFor(() => expect(screen.getByText('Invalid phone')).toBeTruthy());

        // Conflict (409) save.error displays reload button -> clicking calls profile.refetch()
        saveMut.error = new ApiError(409, 'Conflict', 'Stale revision', '/me', 'CONFLICT');
        rerender(<OperationsProfilePanel />);
        fireEvent.click(screen.getByText('admin.profile.reload'));
        expect(profileQuery.refetch).toHaveBeenCalledTimes(1);

        // Generic non-field error on submit
        saveMut.error = null;
        saveMut.mutateAsync.mockRejectedValueOnce(new Error('Network down'));
        fireEvent.click(screen.getByText('admin.profile.save'));

        // Success submit
        saveMut.mutateAsync.mockResolvedValueOnce({});
        fireEvent.click(screen.getByText('admin.profile.save'));
        await waitFor(() => expect(screen.getByText('admin.profile.saved')).toBeTruthy());
        expect(refreshUser).toHaveBeenCalledTimes(1);
    });
});
