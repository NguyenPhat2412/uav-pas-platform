import {vi} from 'vitest';
import {authUser} from './fixtures';

/** Mutable auth state for `vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'))`. */
export const authState = {
    user: authUser as Record<string, unknown> | null,
    denied: new Set<string>(),
    activePortal: 'operations' as string,
};

const value = () => ({
    status: authState.user ? 'signed-in' : 'signed-out',
    user: authState.user,
    permissions: [],
    permissionsReady: true,
    can: (code: string) => !authState.denied.has(code),
    activePortal: authState.activePortal,
    switchPortal: vi.fn(async () => undefined),
    login: vi.fn(async () => ({})),
    loginWithGoogle: vi.fn(async () => ({})),
    loginWithApple: vi.fn(async () => ({})),
    completeAuth: vi.fn(async () => undefined),
    logout: vi.fn(async () => undefined),
    retry: vi.fn(),
    refreshUser: vi.fn(async () => undefined),
});

export const useAuth = () => value();
export const useOptionalAuth = () => value();
export const AuthProvider = ({children}: {children: unknown}) => children;

export function resetAuth() {
    authState.user = authUser;
    authState.denied = new Set();
    authState.activePortal = 'operations';
}
