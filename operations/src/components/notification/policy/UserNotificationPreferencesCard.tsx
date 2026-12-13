'use client';

import React, {useState} from 'react';
import {Bell, ChevronDown, ChevronUp, Lock, SlidersHorizontal} from 'lucide-react';
import {Alert, Badge, Button, Card, Switch} from '@/components/ui';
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

function readDesktopPermission(): 'granted' | 'denied' | 'default' | 'unsupported' {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
}

export function UserNotificationPreferencesCard() {
    const {t, locale} = useI18n();
    const [expanded, setExpanded] = useState(false);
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
        if (updatePreference.isPending) return;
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

    const rows = query.data ?? [];

    return (
        <Card variant="machined" className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-uav-red-light text-primary">
                        <Bell size={16} aria-hidden="true"/>
                    </span>
                    <span className="text-sm font-bold text-on-surface">
                        {t('notificationCenter.prefsTitle')}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {desktopPerm === 'default' && (
                        <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            leftIcon={<Bell size={14}/>}
                            onClick={() => void requestDesktop()}
                        >
                            {t('notificationCenter.desktopEnableBtn')}
                        </Button>
                    )}
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        leftIcon={<SlidersHorizontal size={14}/>}
                        rightIcon={expanded ? <ChevronUp size={14}/> : <ChevronDown size={14}/>}
                        onClick={() => setExpanded(prev => !prev)}
                    >
                        {expanded
                            ? t('notificationCenter.prefsHide')
                            : t('notificationCenter.prefsExpand')}
                    </Button>
                </div>
            </div>

            {expanded && (
                <div className="mt-3 border-t border-border pt-3">
                    {query.isPending ? (
                        <div role="status" aria-busy="true" className="space-y-2">
                            {[0, 1, 2].map(i => (
                                <div key={i} className="h-10 animate-pulse rounded-control bg-slate-100"/>
                            ))}
                        </div>
                    ) : query.isError ? (
                        <Alert variant="error">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span>{t('notificationsShared.loadError')}</span>
                                <Button type="button" size="sm" variant="outline" onClick={() => void query.refetch()}>
                                    {t('common.retry')}
                                </Button>
                            </div>
                        </Alert>
                    ) : (
                        <div className="divide-y divide-border rounded-panel border border-border bg-card">
                            {rows.map(row => {
                                const copy = pickLocalizedModuleCopy(row, locale);
                                const disabled = !row.moduleEnabled || row.mandatory || updatePreference.isPending;
                                return (
                                    <div
                                        key={row.moduleCode}
                                        className="flex items-center justify-between gap-4 px-3.5 py-3"
                                    >
                                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                                            <span className="text-[13px] font-semibold text-on-surface">
                                                {copy.name}
                                            </span>
                                            {row.mandatory && (
                                                <Badge variant="error" size="sm">
                                                    <Lock size={11} className="mr-1 inline"/>
                                                    {t('notificationCenter.mandatoryBadge')}
                                                </Badge>
                                            )}
                                            {!row.moduleEnabled && (
                                                <Badge variant="secondary" size="sm">
                                                    {t('notificationCenter.disabledByAdmin')}
                                                </Badge>
                                            )}
                                        </div>
                                        <Switch
                                            checked={!row.muted && row.moduleEnabled}
                                            disabled={disabled}
                                            onCheckedChange={checked => toggleRow(row, checked)}
                                            aria-label={copy.name}
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </Card>
    );
}
