import React, {useEffect, useState} from 'react';
import {useRouter} from 'expo-router';
import {KeyRound, Mail, RotateCw} from 'lucide-react-native';
import {Button, KeyboardAnchor, TextField} from '@/components/ui';
import {AuthLayout} from '@/components/auth/AuthLayout';
import {useAuthFlows} from '@/hooks/useAuthFlows';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {authFieldErrors, type ResetPasswordFormDraft} from '@/shared/forms/auth-form';
import {normalizeCode, RESEND_COOLDOWN_SECONDS, signInErrorText} from '@/forms/sign-in-flow';

/** Step 1 asks for the email; step 2 takes the emailed code and the new password. */
export function ForgotPasswordScreen() {
    const {t} = useI18n();
    const toast = useToast();
    const router = useRouter();
    const {forgotPassword, resetPassword} = useAuthFlows();
    const [email, setEmail] = useState('');
    const [draft, setDraft] = useState<ResetPasswordFormDraft | null>(null);
    const [fields, setFields] = useState<Record<string, string>>({});
    const [cooldown, setCooldown] = useState(0);

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setTimeout(() => setCooldown(seconds => seconds - 1), 1000);
        return () => clearTimeout(timer);
    }, [cooldown]);

    const requestCode = (targetEmail = email) => {
        const trimmed = targetEmail.trim();
        if (!trimmed) {
            toast.show(t('mobile.sync.forgotEmailRequired'), 'error');
            return;
        }
        forgotPassword.mutate(trimmed, {
            onSuccess: challenge => {
                toast.show(challenge.message, 'info');
                setCooldown(RESEND_COOLDOWN_SECONDS);
                setDraft(prev => ({
                    challengeToken: challenge.challengeToken,
                    email: challenge.email || trimmed,
                    code: '',
                    newPassword: prev?.newPassword ?? '',
                    confirmPassword: prev?.confirmPassword ?? '',
                }));
            },
            onError: failure => toast.show(signInErrorText(failure, t), 'error'),
        });
    };

    const reset = () => {
        if (!draft) return;
        setFields({});
        resetPassword.mutate(draft, {
            onSuccess: result => {
                toast.show(result.message || t('mobile.auth.passwordReset'), 'success');
                router.replace('/login');
            },
            onError: failure => {
                const rejected = authFieldErrors(failure, ['code', 'newPassword', 'confirmPassword']);
                if (rejected) setFields(rejected.fields);
                else toast.show(signInErrorText(failure, t), 'error');
            },
        });
    };

    if (!draft) {
        return (
            <AuthLayout title={t('mobile.auth.forgotTitle')} subtitle={t('mobile.auth.forgotHint')}>
                <TextField label={t('auth.email')} required value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address"
                           autoComplete="email" textContentType="emailAddress" onSubmitEditing={() => requestCode()}/>
                <KeyboardAnchor><Button label={t('mobile.auth.sendCode')} icon={Mail} loading={forgotPassword.isPending} onPress={() => requestCode()}/></KeyboardAnchor>
                <Button tone="ghost" label={t('customerAuth.backToLogin')} onPress={() => router.replace('/login')}/>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout title={t('mobile.auth.newPasswordTitle')} subtitle={t('mobile.auth.emailHint', {email: draft.email})}>
            <TextField label={t('mobile.auth.code')} required value={draft.code} keyboardType="number-pad" textContentType="oneTimeCode" maxLength={6}
                       onChangeText={value => setDraft({...draft, code: normalizeCode(value)})} error={fields.code}/>
            <TextField label={t('mobile.auth.newPassword')} required value={draft.newPassword} secureTextEntry textContentType="newPassword"
                       onChangeText={value => setDraft({...draft, newPassword: value})} error={fields.newPassword}/>
            <TextField label={t('mobile.auth.confirmPassword')} required value={draft.confirmPassword} secureTextEntry textContentType="newPassword"
                       onChangeText={value => setDraft({...draft, confirmPassword: value})} error={fields.confirmPassword}/>
            <KeyboardAnchor><Button label={t('mobile.auth.savePassword')} icon={KeyRound} loading={resetPassword.isPending} onPress={reset}/></KeyboardAnchor>
            <Button
                tone="ghost"
                icon={RotateCw}
                disabled={cooldown > 0}
                loading={forgotPassword.isPending}
                label={cooldown > 0 ? t('mobile.auth.resendIn', {seconds: cooldown}) : t('mobile.sync.forgotResendBtn')}
                onPress={() => requestCode(draft.email)}
            />
            <Button tone="ghost" label={t('mobile.sync.forgotBackEmailBtn')} onPress={() => { setDraft(null); setFields({}); }}/>
            <Button tone="ghost" label={t('customerAuth.backToLogin')} onPress={() => router.replace('/login')}/>
        </AuthLayout>
    );
}
