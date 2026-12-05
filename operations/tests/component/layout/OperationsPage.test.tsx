// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {OperationsPage, OperationsPortalFrame} from '@/components/layout/OperationsPage';

const replace = vi.fn();
const retryAuth = vi.fn();
const authState = {
    user: {id: 1, role: 'ROLE_OPERATOR'} as { id: number; role: string } | null,
    isAuthenticated: true,
    isLoading: false,
    isUnreachable: false,
    permissionsReady: true,
    perms: new Set<string>(['MISSION_VIEW']),
};

vi.mock('next/navigation', () => ({
    useRouter: () => ({replace}),
    usePathname: () => '/operations/dispatch/missions',
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        isAuthenticated: authState.isAuthenticated,
        isLoading: authState.isLoading,
        isUnreachable: authState.isUnreachable,
        permissionsReady: authState.permissionsReady,
        retryAuth,
        can: (code: string) => authState.perms.has(code),
    }),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (key: string) => key}),
}));

vi.mock('@/components/layout/AppShell', () => ({
    AppShell: ({activeResource, children}: { activeResource?: string; children: ReactNode }) => (
        <div data-testid="app-shell" data-resource={activeResource}>{children}</div>
    ),
    OperationsShellHost: ({children}: { children: ReactNode }) => (
        <div data-testid="ops-shell-host">{children}</div>
    ),
}));

vi.mock('@/components/data/WorkspaceState', () => ({
    PermissionGate: ({code, children}: { code: string; children: ReactNode }) =>
        authState.perms.has(code) ? <>{children}</> : <div role="alert">DENIED:{code}</div>,
}));

describe('components/layout/OperationsPage (RBAC & portal gate)', () => {
    beforeEach(() => {
        replace.mockReset();
        retryAuth.mockReset();
        authState.user = {id: 1, role: 'ROLE_OPERATOR'};
        authState.isAuthenticated = true;
        authState.isLoading = false;
        authState.isUnreachable = false;
        authState.permissionsReady = true;
        authState.perms = new Set(['MISSION_VIEW']);
    });

    afterEach(cleanup);

    it('renders children inside AppShell and enforces PermissionGate for authorized operations roles', () => {
        render(
            <OperationsPage permission="MISSION_VIEW" activeResource="dispatch-missions">
                <div>Dispatch Workspace</div>
            </OperationsPage>,
        );
        expect(screen.getByText('Dispatch Workspace')).toBeTruthy();
        expect(screen.getByTestId('app-shell').getAttribute('data-resource')).toBe('dispatch-missions');

        cleanup();
        authState.perms = new Set();
        render(
            <OperationsPage permission="UAV_MAINTENANCE_MANAGE" activeResource="maintenance">
                <div>Secret Maintenance</div>
            </OperationsPage>,
        );
        expect(screen.queryByText('Secret Maintenance')).toBeNull();
        expect(screen.getByRole('alert').textContent).toBe('DENIED:UAV_MAINTENANCE_MANAGE');
    });

    it('redirects unauthenticated visitors to login and blocks non-operations roles from mounting children', () => {
        authState.isAuthenticated = false;
        authState.user = null;
        render(
            <OperationsPage permission={null} activeResource="overview">
                <div>Protected Content</div>
            </OperationsPage>,
        );
        expect(screen.queryByText('Protected Content')).toBeNull();
        expect(replace).toHaveBeenCalledWith(expect.stringContaining('auth=login'));

        cleanup();
        replace.mockReset();
        authState.isAuthenticated = true;
        authState.user = {id: 2, role: 'ROLE_PILOT'};
        render(
            <OperationsPortalFrame>
                <div>Ops Shell Content</div>
            </OperationsPortalFrame>,
        );
        expect(screen.queryByText('Ops Shell Content')).toBeNull();
        expect(replace).toHaveBeenCalled();
    });

    it('renders unreachable fallback alert with retry action when backend is temporarily unreachable', () => {
        authState.isAuthenticated = false;
        authState.isUnreachable = true;
        authState.user = null;

        render(
            <OperationsPortalFrame>
                <div>Ops Shell Content</div>
            </OperationsPortalFrame>,
        );

        expect(screen.getByRole('alert')).toBeTruthy();
        expect(screen.getByText('errorPage.serverTitle')).toBeTruthy();
        expect(replace).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', {name: 'errorPage.retry'}));
        expect(retryAuth).toHaveBeenCalledTimes(1);
    });
});
