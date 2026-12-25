'use client';
import {type FormEvent, useEffect, useRef, useState} from 'react';
import {Bell, Mail, Pencil, Phone, ShieldCheck, UserRound} from 'lucide-react';
import {displayLabel} from "@/lib/presentation";
import {Button, Field} from "@/components/customer/CustomerUi";
import {Badge, ModalDialog, OptionalMark, PageSkeleton} from "@/components/ui";
import {useAuth} from '@/providers/AuthContext';
import {type CustomerProfile, profileError, type ProfileErrors, type ProfileFields} from "@/forms/profile-form";
import {useOwnProfile, useUpdateProfile} from '@/hooks/useProfile';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import {BankAccountsCard} from '@/components/profile/BankAccountsCard';
import {EnterpriseProfilePanel} from '@/components/profile/EnterpriseProfilePanel';
import {AvatarEditor} from '@/components/profile/AvatarEditor';
import {AccountDeletionCard} from '@/components/profile/AccountDeletionCard';
import {PasswordChangeCard} from '@/components/profile/PasswordChangeCard';
import {TwoFactorSettingsCard} from '@/components/profile/TwoFactorSettingsCard';
import {CustomerSellerDossierCard} from '@/components/profile/CustomerSellerDossierCard';
import {UserNotificationPreferencesCard} from '@/components/notification/policy/UserNotificationPreferencesCard';
import {readableErrorText} from '@/lib/api';

type ProfileTab = 'info' | 'security' | 'notifications';

export function CustomerProfilePage() {
    const {user} = useAuth();
    return <Profile key={user?.id}/>;
}

function Profile() {
    const {user} = useAuth();
    const {t} = useI18n();
    const query = useOwnProfile();
    const update = useUpdateProfile();
    const [tab, setTab] = useState<ProfileTab>(() =>
        typeof window !== 'undefined' && window.location.hash === '#notifications' ? 'notifications' : 'info',
    );
    const [draft, setDraft] = useState<{ fields: ProfileFields; revision: string } | null>(null);
    const [errors, setErrors] = useState<ProfileErrors>({});
    const [failure, setFailure] = useState<ReturnType<typeof profileError> | null>(null);
    const [reloading, setReloading] = useState(false);
    const firstInput = useRef<HTMLInputElement>(null);
    const message = useRef<HTMLDivElement>(null);
    const profile = query.data?.id === user?.id ? query.data : undefined;
    const busy = update.isPending || reloading;
    const editing = !!draft;

    useEffect(() => {
        const onHash = () => {
            if (window.location.hash === '#notifications') setTab('notifications');
        };
        window.addEventListener('hashchange', onHash);
        return () => window.removeEventListener('hashchange', onHash);
    }, []);

    useEffect(() => {
        if (!editing) return;
        const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [editing]);

    function edit(value: CustomerProfile) {
        setDraft({fields: {fullName: value.fullName ?? '', phoneNumber: value.phoneNumber ?? ''}, revision: value.revision});
        setErrors({});
        setFailure(null);
        requestAnimationFrame(() => firstInput.current?.focus());
    }

    function cancel() {
        setDraft(null);
        setErrors({});
        setFailure(null);
    }

    async function reload() {
        if (draft && !(await confirmDialog({description: t('profile.reloadConfirm'), variant: 'primary'}))) return;
        setReloading(true);
        try {
            const result = await query.refetch();
            if (result.error || !result.data) throw result.error;
            edit(result.data);
        } catch {
            setFailure({kind: failure?.kind ?? 'other', message: t('profile.reloadError')});
        } finally {
            setReloading(false);
        }
    }

    async function save(event: FormEvent) {
        event.preventDefault();
        if (!draft || busy || failure?.kind === 'conflict' || failure?.kind === 'uncertain') return;
        setErrors({});
        setFailure(null);
        try {
            await update.mutateAsync(draft);
            setDraft(null);
            toast.success(t('profile.saved'));
        } catch (error) {
            const next = profileError(error, t);
            if (next.fields) {
                setErrors(next.fields);
                requestAnimationFrame(() => document.getElementById(next.fields?.fullName ? 'profile-name' : 'profile-phone')?.focus());
                return;
            }
            setFailure(next);
            toast.error(next.message);
            if (next.kind === 'phone') setErrors({phoneNumber: next.message});
            requestAnimationFrame(() => message.current?.focus());
        }
    }

    const displayName = profile?.fullName || user?.fullName || user?.username || '';
    const tabs: { id: ProfileTab; label: string; icon: typeof UserRound }[] = [
        {id: 'info', label: t('profile.personalInfo'), icon: UserRound},
        {id: 'security', label: t('admin.profile.password.title'), icon: ShieldCheck},
        {id: 'notifications', label: t('nav.notifications'), icon: Bell},
    ];

    return (
        <div className="flex flex-1 flex-col bg-slate-50/50">
            <header className="overflow-hidden border-b border-slate-200 bg-white">
                <div className="relative h-28 w-full bg-gradient-to-r from-[#8c1715] via-[#ab2523] to-[#cf352e] sm:h-36">
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 opacity-20"
                        style={{
                            backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.45) 1px, transparent 0)',
                            backgroundSize: '20px 20px',
                        }}
                    />
                </div>
                <div className="px-4 pb-4 sm:px-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-5">
                            <div className="-mt-12 shrink-0 sm:-mt-14">
                                <AvatarEditor name={displayName} variant="facebook"/>
                            </div>
                            <div className="min-w-0 pb-0.5">
                                {!profile && !query.isError ? (
                                    <PageSkeleton label={t('profile.loading')} rows={1} className="w-48 p-0"/>
                                ) : (
                                    <>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <strong className="truncate text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                                                {profile?.fullName || t('profile.notUpdated')}
                                            </strong>
                                            {user?.status && (
                                                <Badge variant="outline" size="sm">{displayLabel(user.status)}</Badge>
                                            )}
                                        </div>
                                        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                                            {user?.username && <span className="font-mono text-slate-600">@{user.username}</span>}
                                            {user?.email && (
                                                <span className="inline-flex items-center gap-1 break-all">
                                                    <Mail size={12} aria-hidden="true"/>{user.email}
                                                </span>
                                            )}
                                            <span className="inline-flex items-center gap-1 tabular-nums">
                                                <Phone size={12} aria-hidden="true"/>{profile?.phoneNumber || t('profile.notUpdated')}
                                            </span>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pb-1">
                            {profile && (
                                <button
                                    type="button"
                                    onClick={() => edit(profile)}
                                    aria-label={t('profile.edit')}
                                    title={t('profile.edit')}
                                    className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-control bg-primary px-3.5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary-hover"
                                >
                                    <Pencil size={14} aria-hidden="true"/>
                                    <span>{t('profile.edit')}</span>
                                </button>
                            )}
                            <PasswordChangeCard variant="button"/>
                        </div>
                    </div>
                </div>
            </header>

            {query.isError && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-200 bg-rose-50 px-5 py-2.5 text-[0.8125rem] text-danger" role="alert">
                    <span>{t('profile.loadError')}</span>
                    <Button variant="secondary" onClick={() => void query.refetch()} disabled={query.isFetching}>{t('common.retry')}</Button>
                </div>
            )}

            <nav aria-label={t('profile.personalInfo')} className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-3 sm:px-5">
                {tabs.map(item => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setTab(item.id)}
                            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-2.5 py-2.5 text-xs font-bold transition-colors sm:px-3 ${
                                active
                                    ? 'border-primary text-primary'
                                    : 'border-transparent text-slate-500 hover:text-slate-900'
                            }`}
                        >
                            <Icon size={14} aria-hidden="true"/>
                            <span>{item.label}</span>
                        </button>
                    );
                })}
            </nav>

            {tab === 'info' && (
                <div className="divide-y divide-slate-200">
                    <EnterpriseProfilePanel hideTwoFactor/>
                    <div id="bank-accounts" className="[&>*]:rounded-none [&>*]:border-0">
                        <BankAccountsCard/>
                    </div>
                    <div className="[&>*]:rounded-none [&>*]:border-0">
                        <CustomerSellerDossierCard/>
                    </div>
                </div>
            )}

            {tab === 'security' && (
                <div className="divide-y divide-slate-200 bg-white">
                    <div className="bg-white [&>*]:rounded-none [&>*]:border-0">
                        <TwoFactorSettingsCard/>
                    </div>
                    <div className="bg-white [&>*]:rounded-none [&>*]:border-0">
                        <AccountDeletionCard/>
                    </div>
                </div>
            )}

            {tab === 'notifications' && (
                <UserNotificationPreferencesCard/>
            )}

            <ModalDialog
                open={Boolean(draft)}
                onClose={() => { if (!busy) cancel(); }}
                title={t('profile.personalInfo')}
                closeLabel={t('common.close')}
                maxWidth="md"
            >
                {draft && (
                    <form onSubmit={save} noValidate aria-label={t('profile.editLabel')}>
                        {failure && (
                            <div className="mb-4 rounded-control bg-rose-50 px-3.5 py-3 text-[0.8125rem] text-danger" role="alert" tabIndex={-1} ref={message}>
                                {readableErrorText(failure.message)}
                            </div>
                        )}
                        {profile && profile.revision !== draft.revision && !failure && (
                            <p className="mb-4 rounded-control border border-border bg-slate-50 px-3.5 py-3 text-[0.8125rem] text-slate-800" role="status">
                                {t('profile.newerVersion')}
                            </p>
                        )}
                        <fieldset disabled={busy} className="m-0 grid grid-cols-1 gap-4 border-0 p-0 disabled:opacity-65">
                            <div className="grid gap-2 text-[0.8125rem] font-bold text-slate-900">
                                <label htmlFor="profile-name">{t('profile.fullName')}<OptionalMark/></label>
                                <input
                                    id="profile-name"
                                    ref={firstInput}
                                    autoComplete="name"
                                    value={draft.fields.fullName}
                                    aria-invalid={!!errors.fullName}
                                    aria-describedby={errors.fullName ? 'profile-name-error' : undefined}
                                    onChange={e => setDraft({...draft, fields: {...draft.fields, fullName: e.target.value}})}
                                    className={`w-full rounded-control border bg-card px-3 py-2.5 text-base font-normal text-card-foreground focus:border-primary focus:outline-none ${errors.fullName ? 'border-danger' : 'border-border-input'}`}
                                />
                                {errors.fullName && <p className="mt-1.5 mb-0 text-sm font-normal text-danger" id="profile-name-error">{errors.fullName}</p>}
                            </div>
                            <div>
                                <Field
                                    id="profile-phone"
                                    label={t('profile.phone')}
                                    type="tel"
                                    autoComplete="tel"
                                    required
                                    value={draft.fields.phoneNumber}
                                    aria-invalid={!!errors.phoneNumber}
                                    aria-describedby={errors.phoneNumber ? 'profile-phone-error' : undefined}
                                    onChange={e => setDraft({...draft, fields: {...draft.fields, phoneNumber: e.target.value}})}
                                />
                                {errors.phoneNumber && <p className="mt-1.5 mb-0 text-sm font-normal text-danger" id="profile-phone-error">{errors.phoneNumber}</p>}
                            </div>
                        </fieldset>
                        {(failure?.kind === 'conflict' || failure?.kind === 'uncertain' || (profile && profile.revision !== draft.revision)) && (
                            <div className="mt-4">
                                <Button type="button" variant="secondary" disabled={busy} onClick={() => void reload()}>{t('profile.loadLatest')}</Button>
                            </div>
                        )}
                        <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
                            <Button type="button" variant="secondary" onClick={cancel} disabled={busy}>{t('profile.cancelEdit')}</Button>
                            <Button type="submit" disabled={busy || failure?.kind === 'conflict' || failure?.kind === 'uncertain' || (!!profile && profile.revision !== draft.revision)}>
                                {update.isPending ? t('profile.saving') : t('profile.saveChanges')}
                            </Button>
                        </div>
                    </form>
                )}
            </ModalDialog>
        </div>
    );
}
