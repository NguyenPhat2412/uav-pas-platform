'use client';

import {useRef, useState} from 'react';
import {Camera, ImagePlus, Trash2} from 'lucide-react';
import {Avatar} from '@/components/shared/Avatar';
import {Button, Card, CardContent, CardHeader, CardTitle} from '@/components/ui';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {AVATAR_TYPES, avatarFileError} from '@/utils/avatar';
import {useAvatarMutations} from '@/hooks/useProfile';
import type {AvatarUploadStatus as Status} from '@/types/profile.types';

export function AvatarEditor({name, variant = 'card'}: { name: string; variant?: 'card' | 'facebook' }) {
    const {user, refreshUser} = useAuth();
    const {t} = useI18n();
    const input = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);
    const [status, setStatus] = useState<Status>(null);

    const avatar = useAvatarMutations();
    const run = async (kind: 'upload' | 'remove', action: () => Promise<unknown>, success: string) => {
        setBusy(kind);
        setStatus(null);
        try {
            await action();
            await refreshUser();
            setStatus({kind: 'success', key: success});
        } catch {
            setStatus({kind: 'error', key: kind === 'upload' ? 'avatar.uploadFailed' : 'avatar.removeFailed'});
        } finally {
            setBusy(null);
            if (input.current) input.current.value = '';
        }
    };

    const choose = (file: File | undefined) => {
        if (!file) return;
        const problem = avatarFileError(file);
        if (problem) {
            setStatus({kind: 'error', key: problem === 'type' ? 'avatar.wrongType' : 'avatar.tooLarge'});
            if (input.current) input.current.value = '';
            return;
        }
        void run('upload', () => avatar.upload.mutateAsync(file), 'avatar.saved');
    };

    const uploadLabel = busy === 'upload' ? t('avatar.uploading') : user?.avatarUrl ? t('avatar.change') : t('avatar.upload');
    const removeLabel = busy === 'remove' ? t('avatar.removing') : t('avatar.remove');

    if (variant === 'facebook') {
        return (
            <div className="flex flex-col items-start gap-2">
                <div className="relative inline-block">
                    <Avatar
                        name={name}
                        avatarUrl={user?.avatarUrl}
                        size={116}
                        className="border-4 border-white bg-slate-900 text-3xl shadow-md"
                    />
                    <input
                        ref={input}
                        type="file"
                        accept={AVATAR_TYPES.join(',')}
                        className="sr-only"
                        id="ops-officer-avatar-file"
                        onChange={event => choose(event.target.files?.[0])}
                        disabled={busy !== null}
                    />
                    <button
                        type="button"
                        aria-label={uploadLabel}
                        title={uploadLabel}
                        onClick={() => input.current?.click()}
                        disabled={busy !== null}
                        className="absolute right-1 bottom-1 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-slate-100 text-slate-800 shadow-sm ring-2 ring-white transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <Camera size={16} aria-hidden="true"/>
                    </button>
                    {user?.avatarUrl && (
                        <button
                            type="button"
                            aria-label={removeLabel}
                            title={removeLabel}
                            disabled={busy !== null}
                            onClick={() => void run('remove', () => avatar.remove.mutateAsync(), 'avatar.removed')}
                            className="absolute top-1 right-1 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-0 bg-white/95 text-slate-600 shadow-sm ring-2 ring-white transition-colors hover:bg-red-50 hover:text-danger disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            <Trash2 size={13} aria-hidden="true"/>
                        </button>
                    )}
                </div>
                {status && (
                    <p
                        role={status.kind === 'error' ? 'alert' : 'status'}
                        className={`m-0 text-xs font-semibold ${status.kind === 'error' ? 'text-danger' : 'text-slate-700'}`}
                    >
                        {t(status.key)}
                    </p>
                )}
            </div>
        );
    }

    return (
        <Card className="rounded-none bg-white" aria-labelledby="ops-avatar-editor-title">
            <CardHeader className="flex-row items-center gap-2 space-y-0">
                <ImagePlus size={17} className="text-primary" aria-hidden="true"/>
                <CardTitle id="ops-avatar-editor-title" className="text-[0.9375rem] font-bold text-slate-900">
                    {t('avatar.title')}
                </CardTitle>
            </CardHeader>
            <CardContent>
                <div className="flex flex-wrap items-center gap-4">
                    <Avatar name={name} avatarUrl={user?.avatarUrl} size={72} className="ring-4 ring-primary/10"/>
                    <div className="grid min-w-0 flex-1 gap-3">
                        <p className="m-0 text-xs text-slate-500">{t('avatar.hint')}</p>
                        <div className="flex flex-wrap gap-2.5">
                            <input
                                ref={input}
                                type="file"
                                accept={AVATAR_TYPES.join(',')}
                                className="sr-only"
                                id="ops-officer-avatar-file"
                                onChange={event => choose(event.target.files?.[0])}
                                disabled={busy !== null}
                            />
                            <Button
                                type="button"
                                size="sm"
                                className="h-9 w-9 p-0"
                                aria-label={busy === 'upload' ? t('avatar.uploading') : user?.avatarUrl ? t('avatar.change') : t('avatar.upload')}
                                title={busy === 'upload' ? t('avatar.uploading') : user?.avatarUrl ? t('avatar.change') : t('avatar.upload')}
                                onClick={() => input.current?.click()}
                                disabled={busy !== null}
                            >
                                <Camera size={15} aria-hidden="true"/>
                            </Button>
                            {user?.avatarUrl && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-9 w-9 border-0 bg-transparent p-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                                    aria-label={busy === 'remove' ? t('avatar.removing') : t('avatar.remove')}
                                    title={busy === 'remove' ? t('avatar.removing') : t('avatar.remove')}
                                    disabled={busy !== null}
                                    onClick={() => void run('remove', () => avatar.remove.mutateAsync(), 'avatar.removed')}
                                >
                                    <Trash2 size={15} aria-hidden="true"/>
                                </Button>
                            )}
                        </div>
                        {status && (
                            <p
                                role={status.kind === 'error' ? 'alert' : 'status'}
                                className={`m-0 text-xs font-semibold ${status.kind === 'error' ? 'text-danger' : 'text-slate-800'}`}
                            >
                                {t(status.key)}
                            </p>
                        )}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
