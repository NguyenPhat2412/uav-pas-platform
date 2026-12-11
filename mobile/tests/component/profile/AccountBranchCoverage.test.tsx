import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Alert} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {AccountRow, AccountScreen, AvatarButton} from '@/components/profile/AccountScreen';
import {Settings} from 'lucide-react-native';
import {renderWithProviders} from '../_setup/render';
import {m} from '../_setup/query';
import {authUser} from '../_setup/fixtures';
import {router} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    upload: {} as ReturnType<typeof m>,
    remove: {} as ReturnType<typeof m>,
    unreadCount: 0,
    topInset: 0,
}));

vi.mock('react-native-safe-area-context', () => ({
    SafeAreaProvider: ({children}: { children?: React.ReactNode }) => React.createElement('div', null, children),
    SafeAreaView: ({children}: { children?: React.ReactNode }) => React.createElement('div', null, children),
    useSafeAreaInsets: () => ({top: h.topInset, right: 0, bottom: 0, left: 0}),
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useProfile', () => ({
    useAvatarMutations: () => ({upload: h.upload, remove: h.remove}),
}));
vi.mock('@/hooks/usePublicSupportMobile', () => ({
    usePublicSupportSession: () => ({unreadCount: h.unreadCount}),
}));
vi.mock('@/components/home/OrderStatusBarCard', () => ({
    OrderStatusBarCard: () => React.createElement('div', {'data-testid': 'order-bar'}),
}));
vi.mock('@/components/profile/AccountQuickGrid', () => ({
    AccountQuickGrid: () => React.createElement('div', {'data-testid': 'quick-grid'}),
}));
vi.mock('@/components/profile/PushDeviceCard', () => ({
    PushDeviceCard: () => React.createElement('div', {'data-testid': 'push-card'}),
}));
vi.mock('@/components/profile/AccountFooterActions', () => ({
    AccountFooterActions: () => React.createElement('div', {'data-testid': 'footer-actions'}),
}));
vi.mock('@/components/profile/UserAvatar', () => ({
    UserAvatar: () => React.createElement('div', {'data-testid': 'user-avatar'}),
}));

describe('AccountScreen & AvatarButton branch coverage', () => {
    beforeEach(() => {
        resetAuth();
        h.unreadCount = 0;
        h.topInset = 0;
        h.upload = {
            ...m(),
            mutate: vi.fn((_v: unknown, opts?: { onSuccess?: () => void; onError?: () => void }) => {
                opts?.onSuccess?.();
                opts?.onError?.();
            }),
        };
        h.remove = {
            ...m(),
            mutate: vi.fn((_v: unknown, opts?: { onSuccess?: () => void; onError?: () => void }) => {
                opts?.onSuccess?.();
                opts?.onError?.();
            }),
        };
        toast.show.mockClear();
        router.push.mockClear();
        router.replace.mockClear();
    });

    test('AccountRow covers normal and danger modes', () => {
        const onPress = vi.fn();
        renderWithProviders(
            <>
                <AccountRow icon={Settings} label="Cài đặt" onPress={onPress} right={React.createElement('span', null, 'R')}/>
                <AccountRow icon={Settings} label="Đăng xuất" onPress={onPress} danger/>
            </>,
        );
        fireEvent.click(screen.getByLabelText('Cài đặt'));
        fireEvent.click(screen.getByLabelText('Đăng xuất'));
        expect(onPress).toHaveBeenCalledTimes(2);
    });

    test('AvatarButton covers camera denied, canceled, wrong type, too large, valid upload, library fallback, remove, and busy state', async () => {
        authState.user = {...authUser, avatarUrl: 'https://cdn.example/a.jpg'};
        let alertButtons: Array<{ text?: string; onPress?: () => void }> = [];
        vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
            alertButtons = (buttons ?? []) as typeof alertButtons;
        });

        const {unmount} = renderWithProviders(<AvatarButton/>);
        fireEvent.click(screen.getByRole('button'));
        expect(alertButtons.length).toBe(4);

        // 1) Camera permission denied
        vi.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({granted: false} as never);
        alertButtons[0].onPress?.();
        await waitFor(() => expect(toast.show).toHaveBeenCalled());

        // 2) Camera canceled
        vi.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({granted: true} as never);
        vi.mocked(ImagePicker.launchCameraAsync).mockResolvedValueOnce({canceled: true, assets: []} as never);
        alertButtons[0].onPress?.();

        // 3) Camera wrong mime type
        vi.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({granted: true} as never);
        vi.mocked(ImagePicker.launchCameraAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///a.pdf', mimeType: 'application/pdf', fileSize: 100}],
        } as never);
        alertButtons[0].onPress?.();

        // 4) Camera file too large
        vi.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({granted: true} as never);
        vi.mocked(ImagePicker.launchCameraAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///big.jpg', mimeType: 'image/jpeg', fileSize: 6_000_000}],
        } as never);
        alertButtons[0].onPress?.();

        // 5) Camera valid upload
        vi.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({granted: true} as never);
        vi.mocked(ImagePicker.launchCameraAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///ok.png', mimeType: 'image/png', fileName: 'ok.png', fileSize: 500}],
        } as never);
        alertButtons[0].onPress?.();
        await waitFor(() => expect(h.upload.mutate).toHaveBeenCalledTimes(1));

        // 6) Library upload with undefined mimeType/fileName/fileSize
        vi.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValueOnce({granted: true} as never);
        vi.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///lib.jpg', mimeType: undefined, fileName: undefined, fileSize: undefined}],
        } as never);
        alertButtons[1].onPress?.();
        await waitFor(() => expect(h.upload.mutate).toHaveBeenCalledTimes(2));

        // 7) Remove avatar
        alertButtons[2].onPress?.();
        expect(h.remove.mutate).toHaveBeenCalled();
        unmount();

        // 8) Busy state & no avatarUrl
        authState.user = {...authUser, avatarUrl: null};
        h.upload = {...h.upload, isPending: true};
        renderWithProviders(<AvatarButton/>);
    });

    test('AccountScreen covers signed-out guest rows, signed-in ops switch, unread badges 5 & 99+, top inset guard, and row navigations', async () => {
        // 1) Signed out
        authState.user = null;
        const {unmount: uGuest} = renderWithProviders(<AccountScreen/>);
        for (const b of screen.getAllByRole('button')) fireEvent.click(b);
        expect(router.push).toHaveBeenCalledWith('/customer/support');
        expect(router.push).toHaveBeenCalledWith('/customer/account-more');
        uGuest();

        // 2) Signed-in ROLE_ADMIN with unreadCount=120 ('99+') and topInset=44
        authState.user = {...authUser, role: 'ROLE_ADMIN', fullName: '', username: 'ops1'};
        h.unreadCount = 120;
        h.topInset = 44;
        const {unmount: uAdmin} = renderWithProviders(<AccountScreen/>);
        expect(screen.getByText('99+')).toBeTruthy();
        for (const b of screen.getAllByRole('button')) fireEvent.click(b);
        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/operations/missions'));
        expect(router.push).toHaveBeenCalledWith('/customer/provider');
        expect(router.push).toHaveBeenCalledWith('/customer/support');
        expect(router.push).toHaveBeenCalledWith('/customer/account-more');
        uAdmin();

        // 3) Signed-in CUSTOMER without role, unreadCount=7
        authState.user = {...authUser, role: undefined as never, fullName: 'Khách hàng'};
        h.unreadCount = 7;
        h.topInset = 0;
        renderWithProviders(<AccountScreen/>);
        expect(screen.getByText('7')).toBeTruthy();
    });
});
