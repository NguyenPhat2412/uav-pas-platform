// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    usePlatformSettings,
    useSaveSetting,
    useSettingHistory,
    useSystemHealth,
} from '@/hooks/useSettings';
import {
    useAdminI18nMutations,
    useAdminI18nNamespaces,
    useAdminTranslations,
} from '@/hooks/useAdminI18n';
import {
    useSecurityActions,
    useSecurityPolicy,
    useSecuritySecrets,
    useSecuritySessions,
} from '@/hooks/useSecurity';
import {
    useAccountDeletionPolicy,
    useAvatarMutations,
    useBillingProfile,
    useChangePassword,
    useDeleteOwnAccount,
    useDisableTwoFactor,
    useEnableTwoFactor,
    useOwnProfile,
    useTwoFactorSetup,
    useTwoFactorStatus,
    useUpdateBillingProfile,
    useUpdateProfile,
} from '@/hooks/useProfile';

const authState = vi.hoisted(() => ({
    user: {id: 1, role: 'ROLE_ADMIN'} as {id: number; role: string} | null,
    permissionsReady: true,
    allowed: new Set<string>(['USER_PERMISSION_MANAGE', 'USER_MANAGE']),
}));

const notifyI18nMock = vi.hoisted(() => vi.fn());

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        permissionsReady: authState.permissionsReady,
        can: (code: string) => authState.allowed.has(code),
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    notifyI18nCatalogUpdated: () => notifyI18nMock(),
}));

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('useSettings, useAdminI18n, useSecurity, and useProfile hooks', () => {
    let qc: QueryClient;
    let wrapper: ({children}: {children: ReactNode}) => ReactNode;

    beforeEach(() => {
        authState.user = {id: 1, role: 'ROLE_ADMIN'};
        authState.permissionsReady = true;
        authState.allowed = new Set(['USER_PERMISSION_MANAGE', 'USER_MANAGE']);
        notifyI18nMock.mockReset();
        qc = new QueryClient({defaultOptions: {queries: {retry: false}}});
        wrapper = ({children}) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
        document.cookie = 'XSRF-TOKEN=csrf-sys';
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('loads settings, history, system health (gated), and i18n catalog + notifies catalog updates on mutation', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({items: [], content: [], namespaces: ['admin'], status: 'UP'})));

        authState.allowed = new Set();
        const deniedHealth = renderHook(() => useSystemHealth(), {wrapper});
        const deniedI18n = renderHook(() => useAdminTranslations({page: 0}), {wrapper});
        expect(deniedHealth.result.current.fetchStatus).toBe('idle');
        expect(deniedI18n.result.current.fetchStatus).toBe('idle');
        deniedHealth.unmount();
        deniedI18n.unmount();

        authState.allowed = new Set(['USER_PERMISSION_MANAGE', 'USER_MANAGE']);
        const settings = renderHook(() => usePlatformSettings(), {wrapper});
        const history = renderHook(() => useSettingHistory('app.name'), {wrapper});
        const health = renderHook(() => useSystemHealth(), {wrapper});
        const translations = renderHook(() => useAdminTranslations({namespace: 'admin', page: 0}), {wrapper});
        const namespaces = renderHook(() => useAdminI18nNamespaces(), {wrapper});

        await waitFor(() => {
            expect(settings.result.current.isSuccess).toBe(true);
            expect(history.result.current.isSuccess).toBe(true);
            expect(health.result.current.isSuccess).toBe(true);
            expect(translations.result.current.isSuccess).toBe(true);
            expect(namespaces.result.current.isSuccess).toBe(true);
        });

        const saveSetting = renderHook(() => useSaveSetting(), {wrapper});
        const i18nMut = renderHook(() => useAdminI18nMutations(), {wrapper});

        await act(async () => {
            await saveSetting.result.current.save.mutateAsync({key: 'app.name', value: 'UAV PAS'});
            await saveSetting.result.current.refresh();
            await i18nMut.result.current.upsert.mutateAsync({namespace: 'admin', key: 'title', locale: 'vi', value: 'Quản trị'} as never);
            await i18nMut.result.current.remove.mutateAsync(12);
        });
        expect(notifyI18nMock).toHaveBeenCalledTimes(2);
    });

    it('gates security queries on USER_PERMISSION_MANAGE and runs session revoke / 2FA reset actions', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({affected: 2, content: []})));

        authState.allowed = new Set();
        const blocked = renderHook(() => useSecurityPolicy(), {wrapper});
        expect(blocked.result.current.fetchStatus).toBe('idle');
        blocked.unmount();

        authState.allowed = new Set(['USER_PERMISSION_MANAGE']);
        const policy = renderHook(() => useSecurityPolicy(), {wrapper});
        const secrets = renderHook(() => useSecuritySecrets(), {wrapper});
        const sessions = renderHook(() => useSecuritySessions({page: 0} as never), {wrapper});
        await waitFor(() => {
            expect(policy.result.current.isSuccess).toBe(true);
            expect(secrets.result.current.isSuccess).toBe(true);
            expect(sessions.result.current.isSuccess).toBe(true);
        });

        const onSuccess = vi.fn();
        const actions = renderHook(() => useSecurityActions({onSuccess}), {wrapper});
        await act(async () => {
            await actions.result.current.revokeUser.mutateAsync(8);
            await actions.result.current.revokeAll.mutateAsync();
            await actions.result.current.resetTwoFactor.mutateAsync({id: 8, revoke: true});
        });
        expect(onSuccess).toHaveBeenCalledTimes(3);
    });

    it('runs profile, billing profile, 2FA, avatar, password, and account deletion hooks', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({
            id: 1,
            fullName: 'Admin',
            enabled: true,
            message: 'ok',
            url: 'https://r2.example.com/avatar',
            mediaId: 77,
        })));

        const own = renderHook(() => useOwnProfile(), {wrapper});
        const billing = renderHook(() => useBillingProfile(), {wrapper});
        const tfa = renderHook(() => useTwoFactorStatus(), {wrapper});
        const delPolicy = renderHook(() => useAccountDeletionPolicy(), {wrapper});

        await waitFor(() => {
            expect(own.result.current.isSuccess).toBe(true);
            expect(billing.result.current.isSuccess).toBe(true);
            expect(tfa.result.current.isSuccess).toBe(true);
            expect(delPolicy.result.current.isSuccess).toBe(true);
        });

        const updProfile = renderHook(() => useUpdateProfile(), {wrapper});
        const chgPwd = renderHook(() => useChangePassword(), {wrapper});
        const avatar = renderHook(() => useAvatarMutations(), {wrapper});
        const updBilling = renderHook(() => useUpdateBillingProfile(), {wrapper});
        const setup2fa = renderHook(() => useTwoFactorSetup(), {wrapper});
        const enable2fa = renderHook(() => useEnableTwoFactor(), {wrapper});
        const disable2fa = renderHook(() => useDisableTwoFactor(), {wrapper});
        const delAccount = renderHook(() => useDeleteOwnAccount(), {wrapper});

        await act(async () => {
            await updProfile.result.current.mutateAsync({fields: {fullName: 'New Name', phoneNumber: '0901234567'}, revision: 'a'.repeat(64)});
            await chgPwd.result.current.mutateAsync({current: 'Old1!', next: 'New1!', confirm: 'New1!'});
            await avatar.result.current.upload.mutateAsync(new File(['img'], 'a.png', {type: 'image/png'}));
            await avatar.result.current.remove.mutateAsync();
            await updBilling.result.current.mutateAsync({fields: {companyName: 'UAV Co'} as never, version: 1});
            await setup2fa.result.current.mutateAsync('TOTP' as never);
            await enable2fa.result.current.mutateAsync({code: '123456'} as never);
            await disable2fa.result.current.mutateAsync('Old1!');
            await delAccount.result.current.mutateAsync({password: 'Old1!'} as never);
        });
        await waitFor(() => expect(delAccount.result.current.isSuccess).toBe(true));
    });
});
