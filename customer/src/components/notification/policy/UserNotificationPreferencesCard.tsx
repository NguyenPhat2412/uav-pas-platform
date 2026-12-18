'use client';

import React, {useState} from 'react';
import {Bell, Lock} from 'lucide-react';
import {Alert, Badge, Button, Switch} from '@/components/ui';
import {
    useUserNotificationPreferenceActions,
    useUserNotificationPreferences,
} from '@/hooks/useNotifications';
import {
    pickLocalizedModuleCopy,
    toUpdateUserPreferencePayload,
} from '@/forms/notification-policy-form';
import type {UserNotificationModulePreference} from '@/types/notification.types';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';

const INTERNAL_ONLY_MODULES = new Set<string>(['STORAGE', 'MAINTENANCE']);

function readDesktopPermission(): 'granted' | 'denied' | 'default' | 'unsupported' {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
}

export function UserNotificationPreferencesCard() {
    const {t, locale} = useI18n();
    const [desktopPerm, setDesktopPerm] = useState<'granted' | 'denied' | 'default' | 'unsupported'>(
        () => readDesktopPermission(),
    );
    const query = useUserNotificationPreferences();
    const {updatePreference} = useUserNotificationPreferenceActions();

    const requestDesktop = async () => {
        if (typeof window === 'undefined' || !('Notification' in window)) {
            setDesktopPerm('unsupported');
            return;
        }
        const next = await window.Notification.requestPermission();
        setDesktopPerm(next);
    };

    const toggleRow = (row: UserNotificationModulePreference, enabled: boolean) => {
        updatePreference.mutate(
            {
                moduleCode: row.moduleCode,
                payload: toUpdateUserPreferencePayload(row, {muted: !enabled}),
            },
            {
                onSuccess: () => toast.success(t('notificationCenter.savedPref')),
                onError: (err) =>
                    toast.error(err instanceof Error ? err.message : t('notificationsShared.loadError')),
            },
        );
    };

    const rows = (query.data ?? []).filter(row => !INTERNAL_ONLY_MODULES.has(row.moduleCode));

    return (
        <section id="notifications" className="bg-white" aria-labelledby="profile-notifications-title">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
                <h3 id="profile-notifications-title" className="m-0 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Bell size={16} className="text-primary" aria-hidden="true"/>
                    {t('nav.notifications')}
                </h3>
                {desktopPerm === 'default' && (
                    <button
                        type="button"
                        onClick={() => void requestDesktop()}
                        title={t('notificationCenter.desktopEnableBtn')}
                        aria-label={t('notificationCenter.desktopEnableBtn')}
                        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control border border-primary/25 bg-uav-red-light text-primary transition-colors hover:bg-primary hover:text-white"
                    >
                        <Bell size={14} aria-hidden="true"/>
                    </button>
                )}
                {desktopPerm === 'granted' && (
                    <Badge variant="outline" size="sm">
                        {t('notificationCenter.desktopGranted')}
                    </Badge>
                )}
                {desktopPerm === 'denied' && (
                    <Badge variant="error" size="sm">
                        {t('notificationCenter.desktopDenied')}
                    </Badge>
                )}
            </header>

            {query.isPending ? (
                <div role="status" aria-busy="true" className="space-y-2 p-4">
                    {[0, 1, 2].map(i => (
                        <div key={i} className="h-10 animate-pulse rounded-control bg-slate-100"/>
                    ))}
                </div>
            ) : query.isError ? (
                <div className="p-4">
                    <Alert variant="error">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span>{t('notificationsShared.loadError')}</span>
                            <Button type="button" size="sm" variant="outline" onClick={() => void query.refetch()}>
                                {t('common.retry')}
                            </Button>
                        </div>
                    </Alert>
                </div>
            ) : rows.length > 0 ? (
                <ul className="m-0 list-none divide-y divide-slate-100 p-0">
                    {rows.map(row => {
                        const copy = pickLocalizedModuleCopy(row, locale);
                        const disabled = !row.moduleEnabled || row.mandatory || updatePreference.isPending;
                        return (
                            <li
                                key={row.moduleCode}
                                className="flex items-center justify-between gap-4 px-4 py-2.5 transition-colors hover:bg-slate-50/70"
                            >
                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                    <span className="text-[0.8125rem] font-medium text-slate-800">
                                        {copy.name}
                                    </span>
                                    {row.mandatory && (
                                        <span className="inline-flex items-center gap-1 rounded-badge border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-slate-600">
                                            <Lock size={10} aria-hidden="true"/>
                                            {t('notificationCenter.mandatoryBadge')}
                                        </span>
                                    )}
                                </div>
                                <Switch
                                    checked={!row.muted && row.moduleEnabled}
                                    disabled={disabled}
                                    onCheckedChange={checked => toggleRow(row, checked)}
                                    aria-label={copy.name}
                                />
                            </li>
                        );
                    })}
                </ul>
            ) : null}
        </section>
    );
}
