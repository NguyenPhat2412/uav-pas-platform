'use client';
import {useRef, useState} from 'react';
import {Camera, Trash2} from 'lucide-react';
import {Avatar} from '@/components/shared/Avatar';
import {Button, Panel} from '@/components/customer/CustomerUi';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {AVATAR_TYPES, avatarFileError} from '@/utils/avatar';
import {useAvatarMutations} from '@/hooks/useProfile';
import type {AvatarUploadStatus as Status} from '@/types/profile.types';

/** Upload, replace or remove the signed-in user's avatar; the account refreshes so every avatar updates. */
export function AvatarEditor({name, compact = false, variant}: { name: string; compact?: boolean; variant?: 'default' | 'facebook' }) {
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
                        id="avatar-file"
                        onChange={event => choose(event.target.files?.[0])}
                        disabled={busy !== null}
                    />
                    <button
                        type="button"
                        onClick={() => input.current?.click()}
                        disabled={busy !== null}
                        aria-label={uploadLabel}
                        title={uploadLabel}
                        className="absolute right-1 bottom-1 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-slate-100 text-slate-800 shadow-sm ring-2 ring-white transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <Camera size={16} aria-hidden="true"/>
                    </button>
                    {user?.avatarUrl && (
                        <button
                            type="button"
                            disabled={busy !== null}
                            aria-label={removeLabel}
                            title={removeLabel}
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
                        className={`m-0 text-xs font-medium ${status.kind === 'error' ? 'text-danger' : 'text-uav-blue'}`}
                    >
                        {t(status.key)}
                    </p>
                )}
            </div>
        );
    }

    const controls = (
        <div className={compact ? 'flex items-center gap-3' : 'flex flex-wrap items-center gap-4'}>
            <div className="relative shrink-0">
                <Avatar name={name} avatarUrl={user?.avatarUrl} size={compact ? 56 : 72} className="ring-2 ring-primary/15"/>
                <input ref={input} type="file" accept={AVATAR_TYPES.join(',')} className="sr-only" id="avatar-file"
                       onChange={event => choose(event.target.files?.[0])} disabled={busy !== null}/>
            </div>
            <div className="grid min-w-0 gap-1.5">
                <div className="flex items-center gap-1.5">
                    <Button type="button" onClick={() => input.current?.click()} disabled={busy !== null}
                            aria-label={uploadLabel} title={uploadLabel} className="h-8 w-8 p-0">
                        <Camera size={14} aria-hidden="true"/>
                    </Button>
                    {user?.avatarUrl && <Button type="button" variant="ghost" disabled={busy !== null}
                                                aria-label={removeLabel} title={removeLabel} className="h-8 w-8 border-0 p-0 text-slate-500 hover:bg-rose-50 hover:text-danger"
                                                onClick={() => void run('remove', () => avatar.remove.mutateAsync(), 'avatar.removed')}>
                        <Trash2 size={14} aria-hidden="true"/>
                    </Button>}
                </div>
                {status && <p role={status.kind === 'error' ? 'alert' : 'status'}
                              className={`m-0 text-xs font-medium ${status.kind === 'error' ? 'text-danger' : 'text-uav-blue'}`}>{t(status.key)}</p>}
            </div>
        </div>
    );

    return compact ? controls : <Panel title={t('avatar.title')} className="h-full border-0">{controls}</Panel>;
}
