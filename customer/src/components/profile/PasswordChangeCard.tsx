'use client';

import {useState, type FormEvent} from 'react';
import {KeyRound, LogOut} from 'lucide-react';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {ErrorNotice} from '@/components/data/WorkspaceState';
import {Alert, Button, Card, CardContent, CardHeader, CardTitle, FormField, ModalDialog, PasswordInput} from '@/components/ui';
import {cn} from '@/lib/utils';
import {useChangePassword} from '@/hooks/useProfile';
import {
    canSubmitPasswordChange,
    emptyPasswordChangeDraft,
    passwordChangeFieldErrors,
    toPasswordChangePayload,
    type PasswordChangeDraft,
} from '@/forms/profile-form';

export function PasswordChangeCard({variant = 'card'}: { variant?: 'card' | 'button' } = {}) {
    const {logout} = useAuth();
    const {t} = useI18n();
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<PasswordChangeDraft>(emptyPasswordChangeDraft);
    const [done, setDone] = useState(false);
    const change = useChangePassword();
    const fieldErrors = passwordChangeFieldErrors(change.error);

    const handleClose = () => {
        if (change.isPending) return;
        setOpen(false);
    };

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (change.isPending) return;
        try {
            await change.mutateAsync(toPasswordChangePayload(draft));
            setDraft(emptyPasswordChangeDraft());
            setDone(true);
        } catch {
            /* Shown below. */
        }
    };

    const openDialog = () => {
        setDone(false);
        setOpen(true);
    };

    return (
        <>
            {variant === 'button' ? (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<KeyRound size={15} aria-hidden="true"/>}
                    onClick={openDialog}
                >
                    {t('admin.profile.password.submit')}
                </Button>
            ) : (
                <Card className="rounded-none border-0 bg-white" aria-labelledby="password-title">
                    <CardHeader className="flex-row items-center justify-between gap-3 space-y-0 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
                        <div className="flex items-center gap-2">
                            <KeyRound size={16} className="text-primary" aria-hidden="true"/>
                            <CardTitle id="password-title" className="text-sm font-bold text-slate-900">
                                {t('admin.profile.password.title')}
                            </CardTitle>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            leftIcon={<KeyRound size={14} aria-hidden="true"/>}
                            onClick={openDialog}
                        >
                            {t('admin.profile.password.submit')}
                        </Button>
                    </CardHeader>
                    {done && !open && (
                        <CardContent className="pt-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <Alert variant="success" className="flex-1">{t('admin.profile.password.done')}</Alert>
                                <Button
                                    type="button"
                                    size="sm"
                                    leftIcon={<LogOut size={15} aria-hidden="true"/>}
                                    onClick={() => void logout()}
                                >
                                    {t('admin.profile.password.signInAgain')}
                                </Button>
                            </div>
                        </CardContent>
                    )}
                </Card>
            )}

            <ModalDialog
                open={open}
                onClose={handleClose}
                title={t('admin.profile.password.title')}
                closeLabel={t('common.close')}
                maxWidth="sm"
            >
                {done ? (
                    <div className="space-y-4">
                        <Alert variant="success">{t('admin.profile.password.done')}</Alert>
                        <div className="flex justify-end gap-2.5">
                            <Button type="button" variant="outline" size="sm" onClick={handleClose}>
                                {t('common.close')}
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                leftIcon={<LogOut size={15} aria-hidden="true"/>}
                                onClick={() => void logout()}
                            >
                                {t('admin.profile.password.signInAgain')}
                            </Button>
                        </div>
                    </div>
                ) : (
                    <form className="space-y-4" onSubmit={e => void submit(e)} noValidate>
                        <FormField id="password-current" label={t('admin.profile.password.current')} required error={fieldErrors?.currentPassword}>
                            <PasswordInput
                                id="password-current"
                                required
                                aria-required
                                aria-invalid={Boolean(fieldErrors?.currentPassword)}
                                autoComplete="current-password"
                                value={draft.currentPassword}
                                onChange={e => setDraft({...draft, currentPassword: e.target.value})}
                                className={cn('text-sm', fieldErrors?.currentPassword && 'border-danger')}
                            />
                        </FormField>

                        <FormField id="password-new" label={t('admin.profile.password.new')} required error={fieldErrors?.newPassword}>
                            <PasswordInput
                                id="password-new"
                                required
                                aria-required
                                aria-invalid={Boolean(fieldErrors?.newPassword)}
                                autoComplete="new-password"
                                value={draft.newPassword}
                                onChange={e => setDraft({...draft, newPassword: e.target.value})}
                                className={cn('text-sm', fieldErrors?.newPassword && 'border-danger')}
                            />
                        </FormField>

                        <FormField id="password-confirm" label={t('admin.profile.password.confirm')} required error={fieldErrors?.confirmPassword}>
                            <PasswordInput
                                id="password-confirm"
                                required
                                aria-required
                                aria-invalid={Boolean(fieldErrors?.confirmPassword)}
                                autoComplete="new-password"
                                value={draft.confirmPassword}
                                onChange={e => setDraft({...draft, confirmPassword: e.target.value})}
                                className={cn('text-sm', fieldErrors?.confirmPassword && 'border-danger')}
                            />
                        </FormField>

                        <p className="m-0 text-xs text-slate-500">{t('admin.profile.password.hint')}</p>
                        {change.error && !fieldErrors && <ErrorNotice error={change.error}/>}

                        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                            <Button type="button" variant="outline" size="sm" onClick={handleClose} disabled={change.isPending}>
                                {t('common.cancel')}
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                isLoading={change.isPending}
                                disabled={!canSubmitPasswordChange(draft)}
                                leftIcon={<KeyRound size={15} aria-hidden="true"/>}
                            >
                                {t('admin.profile.password.submit')}
                            </Button>
                        </div>
                    </form>
                )}
            </ModalDialog>
        </>
    );
}
