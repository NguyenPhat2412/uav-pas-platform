import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {authService} from '@/api/auth.api';
import {useAuthFlows} from '@/hooks/useAuthFlows';
import type {AuthResponse} from '@/shared/types/auth.types';
import {act, cleanupHooks, renderHook} from './_helpers/renderHook';

vi.mock('@/api/auth.api', () => ({
    authService: {
        registerWithOtp: vi.fn(),
        verifyEmail: vi.fn(),
        verify2fa: vi.fn(),
        resendOtp: vi.fn(),
        forgotPassword: vi.fn(),
        resetPassword: vi.fn(),
    },
}));

describe('useAuthFlows', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('dispatches register, verify (register vs 2fa), resend, forgotPassword, and resetPassword', async () => {
        vi.mocked(authService.registerWithOtp).mockResolvedValue({challengeToken: 'ch-1'} as unknown as Awaited<ReturnType<typeof authService.registerWithOtp>>);
        vi.mocked(authService.verifyEmail).mockResolvedValue({accessToken: 'tok-reg'} as unknown as AuthResponse);
        vi.mocked(authService.verify2fa).mockResolvedValue({accessToken: 'tok-2fa'} as unknown as AuthResponse);
        vi.mocked(authService.resendOtp).mockResolvedValue({message: 'resent'} as unknown as Awaited<ReturnType<typeof authService.resendOtp>>);
        vi.mocked(authService.forgotPassword).mockResolvedValue({message: 'sent'} as unknown as Awaited<ReturnType<typeof authService.forgotPassword>>);
        vi.mocked(authService.resetPassword).mockResolvedValue({message: 'reset'} as unknown as Awaited<ReturnType<typeof authService.resetPassword>>);

        const {result} = await renderHook(() => useAuthFlows());

        await act(async () => {
            await result.current.register.mutateAsync({
                username: '  pilot1 ',
                email: ' pilot@example.com ',
                phoneNumber: ' 0900123456 ',
                password: 'Password1!',
                confirmPassword: 'Password1!',
            });
        });
        expect(authService.registerWithOtp).toHaveBeenCalledWith(
            expect.objectContaining({
                username: 'pilot1',
                email: 'pilot@example.com',
                phoneNumber: '0900123456',
                role: 'ROLE_PILOT',
            }),
        );

        await act(async () => {
            await result.current.verify.mutateAsync({
                params: {
                    purpose: 'register',
                    challengeToken: 'ch-1',
                    email: 'pilot@example.com',
                    maskedEmail: 'p***@example.com',
                    method: 'EMAIL',
                },
                code: ' 123456 ',
            });
        });
        expect(authService.verifyEmail).toHaveBeenCalledWith({
            challengeToken: 'ch-1',
            email: 'pilot@example.com',
            code: '123456',
            method: 'EMAIL',
        });
        expect(authService.verify2fa).not.toHaveBeenCalled();

        await act(async () => {
            await result.current.verify.mutateAsync({
                params: {
                    purpose: 'login',
                    challengeToken: 'ch-2',
                    email: 'pilot@example.com',
                    maskedEmail: 'p***@example.com',
                    method: 'TOTP',
                },
                code: '654321',
            });
        });
        expect(authService.verify2fa).toHaveBeenCalledTimes(1);

        await act(async () => {
            await result.current.resend.mutateAsync({
                params: {
                    purpose: 'register',
                    challengeToken: 'ch-1',
                    email: 'pilot@example.com',
                    maskedEmail: 'p***@example.com',
                    method: 'EMAIL',
                },
                purpose: 'REGISTER_VERIFY',
            });
        });
        expect(authService.resendOtp).toHaveBeenCalledWith({
            challengeToken: 'ch-1',
            email: 'pilot@example.com',
            purpose: 'REGISTER_VERIFY',
        });

        await act(async () => {
            await result.current.forgotPassword.mutateAsync(' user@test.com ');
        });
        expect(authService.forgotPassword).toHaveBeenCalledWith({email: 'user@test.com'});

        await act(async () => {
            await result.current.resetPassword.mutateAsync({
                challengeToken: 'ch-reset',
                email: ' user@test.com ',
                code: ' 999888 ',
                newPassword: 'NewPassword1!',
                confirmPassword: 'NewPassword1!',
            });
        });
        expect(authService.resetPassword).toHaveBeenCalledWith({
            challengeToken: 'ch-reset',
            email: 'user@test.com',
            code: '999888',
            newPassword: 'NewPassword1!',
            confirmPassword: 'NewPassword1!',
        });
    });
});
