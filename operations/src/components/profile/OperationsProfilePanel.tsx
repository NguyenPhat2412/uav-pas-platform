'use client';

import {useState, type FormEvent} from 'react';
import {AtSign, Mail, Save, ShieldCheck, UserRound} from 'lucide-react';
import {OperationsPage} from '@/components/layout/OperationsPage';
import {QueryState} from '@/components/data/WorkspaceState';
import {Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, FormField, Input} from '@/components/ui';
import {AvatarEditor} from '@/components/profile/AvatarEditor';
import {PasswordChangeCard} from '@/components/profile/PasswordChangeCard';
import {TwoFactorSettingsCard} from '@/components/profile/TwoFactorSettingsCard';
import {AccountDeletionCard} from '@/components/profile/AccountDeletionCard';
import {profileError} from '@/forms/profile-form';
import {useOwnProfile, useUpdateProfile} from '@/hooks/useProfile';
import {displayLabel, permissionLabel} from '@/lib/presentation';
import {cn} from '@/lib/utils';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import type {ProfileErrors, ProfileFields} from '@/types/profile.types';

export default function OperationsProfilePanel() {
    return (
        <OperationsPage permission={null} activeResource="profile">
            <OperationsProfileWorkspace/>
        </OperationsPage>
    );
}

function OperationsProfileWorkspace() {
    const {user, permissions, refreshUser} = useAuth();
    const {t} = useI18n();
    const tp = (key: string, params?: Record<string, string | number>) => t(key.replace(/^profile\./, 'admin.profile.'), params);
    const profile = useOwnProfile();
    const [fields, setFields] = useState<ProfileFields>({fullName: '', phoneNumber: ''});
    const [errors, setErrors] = useState<ProfileErrors>({});
    const [saved, setSaved] = useState(false);

    const [loadedFrom, setLoadedFrom] = useState(profile.data);
    if (profile.data && profile.data !== loadedFrom) {
        setLoadedFrom(profile.data);
        setFields({fullName: profile.data.fullName ?? '', phoneNumber: profile.data.phoneNumber ?? ''});
    }

    const save = useUpdateProfile();
    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (!profile.data) return;
        setSaved(false);
        setErrors({});
        try {
            await save.mutateAsync({fields, revision: profile.data.revision});
            setSaved(true);
            void refreshUser();
        } catch (error) {
            const found = profileError(error, tp);
            if (found.fields) setErrors(found.fields);
        }
    };

    const saveError = save.error && !profileError(save.error, tp).fields ? profileError(save.error, tp) : null;
    const displayName = profile.data?.fullName || user?.fullName || user?.username || '';
    const permissionList = [...(permissions ?? [])].sort((a, b) => a.localeCompare(b));

    return (
        <div className="w-full space-y-[1rem]">
            {/* Profile Cover + Overlapping Avatar + Quick Actions */}
            <section className="overflow-hidden rounded-panel border border-border bg-card">
                <div className="relative h-[7.5rem] w-full bg-gradient-to-r from-[#8c1715] via-[#ab2523] to-[#cf352e] sm:h-[9rem]">
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 opacity-20"
                        style={{
                            backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.45) 1px, transparent 0)',
                            backgroundSize: '20px 20px',
                        }}
                    />
                    <div className="absolute right-[1.25rem] bottom-[0.75rem] hidden items-center gap-[0.375rem] rounded-badge bg-black/30 px-[0.625rem] py-[0.25rem] text-[0.6875rem] font-semibold tracking-wide text-white/85 backdrop-blur-xs sm:inline-flex">
                        UAV PAS · {displayLabel(user?.role)}
                    </div>
                </div>

                <div className="px-[1.25rem] pb-[1.25rem] sm:px-[1.5rem]">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-5">
                            <div className="-mt-14 shrink-0 sm:-mt-16">
                                <AvatarEditor name={displayName} variant="facebook"/>
                            </div>
                            <div className="min-w-0 pb-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="m-0 truncate text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                                        {displayName}
                                    </h1>
                                    <Badge variant="primary">{displayLabel(user?.role)}</Badge>
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                                    {user?.username && (
                                        <span className="inline-flex items-center gap-1 font-mono text-slate-600">
                                            <AtSign size={12} aria-hidden="true"/>{user.username}
                                        </span>
                                    )}
                                    {user?.email && (
                                        <span className="inline-flex items-center gap-1 break-all">
                                            <Mail size={12} aria-hidden="true"/>{user.email}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pb-1">
                            <PasswordChangeCard variant="button"/>
                        </div>
                    </div>
                </div>
            </section>

            {/* 2-Column Content: Left Intro + Right Security & Permissions */}
            <div className="grid items-start gap-[1rem] lg:grid-cols-12">
                <Card className="rounded-panel border-border bg-card lg:col-span-5" aria-labelledby="ops-profile-title">
                    <CardHeader className="flex-row items-center gap-[0.5rem] space-y-0 border-b border-border/80">
                        <UserRound size={16} className="text-muted" aria-hidden="true"/>
                        <CardTitle id="ops-profile-title" className="text-[0.9375rem] font-semibold text-foreground">
                            {t('admin.profile.title')}
                        </CardTitle>
                    </CardHeader>
                    <QueryState query={profile}>
                        {profile.data && (
                            <CardContent className="space-y-[1rem]">
                                <ul className="m-0 list-none space-y-[0.5rem] border-b border-border/80 pb-[0.875rem] text-[0.8125rem]">
                                    <li className="flex items-center gap-2.5 text-slate-700">
                                        <AtSign size={15} className="shrink-0 text-slate-400" aria-hidden="true"/>
                                        <span className="text-slate-500">{t('admin.profile.username')}:</span>
                                        <span className="font-mono font-semibold text-slate-900">{user?.username}</span>
                                    </li>
                                    <li className="flex items-center gap-2.5 text-slate-700">
                                        <Mail size={15} className="shrink-0 text-slate-400" aria-hidden="true"/>
                                        <span className="text-slate-500">{t('admin.profile.email')}:</span>
                                        <span className="min-w-0 break-all font-medium text-slate-900">{user?.email}</span>
                                    </li>
                                    <li className="flex items-center gap-2.5 text-slate-700">
                                        <ShieldCheck size={15} className="shrink-0 text-slate-400" aria-hidden="true"/>
                                        <span className="text-slate-500">{t('admin.profile.role')}:</span>
                                        <Badge variant="primary" size="sm">{displayLabel(user?.role)}</Badge>
                                    </li>
                                </ul>

                                <form className="space-y-4" onSubmit={e => void submit(e)} noValidate>
                                    <FormField id="ops-profile-fullname" label={t('admin.profile.fullName')} optional error={errors.fullName}>
                                        <Input
                                            id="ops-profile-fullname"
                                            value={fields.fullName}
                                            aria-invalid={Boolean(errors.fullName)}
                                            onChange={e => setFields(f => ({...f, fullName: e.target.value}))}
                                            className={cn(errors.fullName && 'border-danger')}
                                        />
                                    </FormField>

                                    <FormField id="ops-profile-phone" label={t('admin.profile.phone')} required error={errors.phoneNumber}>
                                        <Input
                                            id="ops-profile-phone"
                                            type="tel"
                                            required
                                            value={fields.phoneNumber}
                                            aria-invalid={Boolean(errors.phoneNumber)}
                                            onChange={e => setFields(f => ({...f, phoneNumber: e.target.value}))}
                                            className={cn(errors.phoneNumber && 'border-danger')}
                                        />
                                    </FormField>

                                    {saveError && (
                                        <Alert variant="error">
                                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                                <span>{saveError.message}</span>
                                                {saveError.kind === 'conflict' && (
                                                    <Button type="button" size="sm" variant="outline" onClick={() => void profile.refetch()}>
                                                        {t('admin.profile.reload')}
                                                    </Button>
                                                )}
                                            </div>
                                        </Alert>
                                    )}

                                    {saved && <Alert variant="success">{t('admin.profile.saved')}</Alert>}

                                    <Button type="submit" size="sm" className="w-full sm:w-auto" isLoading={save.isPending} leftIcon={<Save size={15} aria-hidden="true"/>}>
                                        {t('admin.profile.save')}
                                    </Button>
                                </form>
                            </CardContent>
                        )}
                    </QueryState>
                </Card>

                <div className="space-y-[1rem] lg:col-span-7">
                    <div className="overflow-hidden rounded-panel border border-border bg-card">
                        <TwoFactorSettingsCard/>
                    </div>

                    {permissionList.length > 0 && (
                        <Card className="rounded-panel border-border bg-card" aria-labelledby="ops-permissions-title">
                            <CardContent className="p-[1rem]">
                                <details>
                                    <summary id="ops-permissions-title" className="flex cursor-pointer list-none items-center justify-between gap-[0.5rem] text-[0.875rem] font-semibold text-foreground">
                                        <span className="inline-flex items-center gap-[0.5rem]">
                                            <ShieldCheck size={15} className="text-muted" aria-hidden="true"/>
                                            {t('publicSite.profileHub.opsPermissionsTitle')} ({permissionList.length})
                                        </span>
                                        <Badge variant="outline" size="sm">{permissionList.length}</Badge>
                                    </summary>
                                    <div className="mt-[0.75rem] flex max-h-[11rem] flex-wrap gap-[0.375rem] overflow-auto border-t border-border/80 pt-[0.75rem]">
                                        {permissionList.map(code => (
                                            <Badge key={code} variant="outline" title={code}>{permissionLabel(code)}</Badge>
                                        ))}
                                    </div>
                                </details>
                            </CardContent>
                        </Card>
                    )}

                    <div className="overflow-hidden rounded-panel border border-border bg-card">
                        <AccountDeletionCard/>
                    </div>
                </div>
            </div>
        </div>
    );
}
