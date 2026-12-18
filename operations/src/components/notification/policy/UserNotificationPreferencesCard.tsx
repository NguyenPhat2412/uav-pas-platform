'use client';

import React, {useState} from 'react';
import {Bell, ChevronUp, Lock, SlidersHorizontal} from 'lucide-react';
import {Alert, Badge, Button, Card, CardHeader, ModalDialog, Switch} from '@/components/ui';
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

export function UserNotificationPreferencesCard({variant = 'card'}: { variant?: 'card' | 'button' } = {}) {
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

    const preferencesList = query.isPending ? (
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
        <div className="divide-y divide-border/70">
            {rows.map(row => {
                const copy = pickLocalizedModuleCopy(row, locale);
                const disabled = !row.moduleEnabled || row.mandatory || updatePreference.isPending;
                return (
                    <div
                        key={row.moduleCode}
                        className="flex items-center justify-between gap-4 px-3 py-2.5"
                    >
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <span className="text-[0.8125rem] font-semibold text-on-surface">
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
    );

    if (variant === 'button') {
        return (
            <div className="inline-flex items-center gap-1.5">
                {desktopPerm === 'default' && (
                    <button
                        type="button"
                        onClick={() => void requestDesktop()}
                        title={t('notificationCenter.desktopEnableBtn')}
                        aria-label={t('notificationCenter.desktopEnableBtn')}
                        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-control border-0 bg-primary/10 text-primary transition-colors hover:bg-primary hover:text-white"
                    >
                        <Bell size={15} aria-hidden="true"/>
                    </button>
                )}
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9 whitespace-nowrap"
                    leftIcon={<SlidersHorizontal size={14} aria-hidden="true"/>}
                    onClick={() => setExpanded(true)}
                    aria-label={t('notificationCenter.prefsExpand')}
                    title={t('notificationCenter.prefsTitle')}
                >
                    {t('notificationCenter.prefsTitle')}
                </Button>
                <ModalDialog
                    open={expanded}
                    onClose={() => setExpanded(false)}
                    title={t('notificationCenter.prefsTitle')}
                    closeLabel={t('opsShared.state.close')}
                    maxWidth="lg"
                >
                    {preferencesList}
                </ModalDialog>
            </div>
        );
    }

    return (
        <Card>
            <CardHeader className={`flex-row flex-wrap items-center justify-between gap-3 ${expanded ? '' : 'border-b-0'}`}>
                <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-uav-red-light text-primary">
                        <Bell size={16} aria-hidden="true"/>
                    </span>
                    <span className="text-sm font-semibold text-foreground">
                        {t('notificationCenter.prefsTitle')}
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    {desktopPerm === 'default' && (
                        <button
                            type="button"
                            onClick={() => void requestDesktop()}
                            title={t('notificationCenter.desktopEnableBtn')}
                            aria-label={t('notificationCenter.desktopEnableBtn')}
                            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control bg-primary text-white transition-colors hover:bg-primary/90"
                        >
                            <Bell size={14} aria-hidden="true"/>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => setExpanded(prev => !prev)}
                        title={expanded ? t('notificationCenter.prefsHide') : t('notificationCenter.prefsExpand')}
                        aria-label={expanded ? t('notificationCenter.prefsHide') : t('notificationCenter.prefsExpand')}
                        aria-expanded={expanded}
                        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground"
                    >
                        {expanded ? <ChevronUp size={15} aria-hidden="true"/> : <SlidersHorizontal size={14} aria-hidden="true"/>}
                    </button>
                </div>
            </CardHeader>

            {expanded && <div className="p-4">{preferencesList}</div>}
        </Card>
    );
}
