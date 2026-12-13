'use client';

import React, {useState} from 'react';
import Link from 'next/link';
import {
    ArrowLeft,
    Bell,
    BellRing,
    Info,
    Lock,
    Mail,
    Monitor,
    MonitorSmartphone,
    Radio,
    Smartphone,
} from 'lucide-react';
import {Button, KpiCard} from '@/components/ui';
import {QueryState} from '@/components/data/WorkspaceState';
import {
    useNotificationModuleActions,
    useNotificationModules,
} from '@/hooks/useNotifications';
import {NotificationModuleRowCard} from './NotificationModuleRowCard';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';

function readDesktopPermission(): 'granted' | 'denied' | 'default' | 'unsupported' {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
}

export function NotificationModulesAdminPanel() {
    const {can, user} = useAuth();
    const {t} = useI18n();
    const canEdit =
        can('SETTINGS_MANAGE') ||
        can('USER_MANAGE') ||
        user?.role === 'SUPER_ADMIN' ||
        user?.role === 'SYSTEM_ADMIN';
    const query = useNotificationModules();
    const {updateModule, testModule} = useNotificationModuleActions();
    const [desktopPerm, setDesktopPerm] = useState<'granted' | 'denied' | 'default' | 'unsupported'>(
        () => readDesktopPermission(),
    );

    const modules = query.data ?? [];
    const activeCount = modules.filter(m => m.enabled).length;
    const mandatoryCount = modules.filter(m => m.mandatory).length;
    const popupCount = modules.filter(m => m.enabled && m.screenPopupEnabled).length;
    const osCount = modules.filter(m => m.enabled && m.desktopOsEnabled).length;

    const requestDesktop = async () => {
        if (typeof window === 'undefined' || !('Notification' in window)) {
            setDesktopPerm('unsupported');
            return;
        }
        const next = await window.Notification.requestPermission();
        setDesktopPerm(next);
    };

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="m-0 text-base font-bold text-on-surface">
                        {t('notificationCenter.adminTitle')}
                    </h2>
                    <p className="mt-1 mb-0 text-xs text-slate-500">
                        {t('notificationCenter.adminSubtitle')}
                    </p>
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
                    <Link
                        href="/admin/notifications"
                        aria-label={t('notificationCenter.backToInbox')}
                        title={t('notificationCenter.backToInbox')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border bg-card px-3 text-xs font-semibold text-on-surface transition-colors duration-150 hover:bg-slate-50"
                    >
                        <ArrowLeft size={14} aria-hidden="true"/>
                        <span>{t('notificationCenter.backToInbox')}</span>
                    </Link>
                </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <KpiCard
                    label={t('notificationCenter.kpiActiveModules')}
                    value={`${activeCount}/${modules.length || 9}`}
                    icon={<Radio size={18}/>}
                />
                <KpiCard
                    label={t('notificationCenter.kpiMandatory')}
                    value={String(mandatoryCount)}
                    icon={<Lock size={18}/>}
                />
                <KpiCard
                    label={t('notificationCenter.kpiScreenPopup')}
                    value={`${popupCount}/${modules.length || 9}`}
                    icon={<BellRing size={18}/>}
                />
                <KpiCard
                    label={t('notificationCenter.kpiDesktopOs')}
                    value={`${osCount}/${modules.length || 9}`}
                    icon={<MonitorSmartphone size={18}/>}
                />
            </div>

            <QueryState query={query}>
                <div className="overflow-hidden bg-transparent">
                    <div className="max-h-[calc(100dvh-310px)] overflow-auto">
                        <table className="w-full min-w-[960px] border-collapse bg-transparent text-left text-[13px]">
                            <thead className="sticky top-0 z-10 border-y border-border bg-background text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                <tr>
                                    <th className="min-w-[230px] py-3 pl-4 pr-3">
                                        {t('notificationCenter.colModule')}
                                    </th>
                                    <th className="w-[68px] px-2 py-3 text-center">
                                        {t('notificationCenter.colEnabled')}
                                    </th>
                                    <th
                                        className="w-[74px] border-l border-slate-200/80 px-1.5 py-3 text-center"
                                        title={t('notificationCenter.channelInApp')}
                                    >
                                        <span className="inline-flex flex-col items-center gap-1">
                                            <Bell size={13} aria-hidden="true"/>
                                            <span>{t('notificationCenter.channelShortInApp')}</span>
                                        </span>
                                    </th>
                                    <th
                                        className="w-[74px] px-1.5 py-3 text-center"
                                        title={t('notificationCenter.channelScreenPopup')}
                                    >
                                        <span className="inline-flex flex-col items-center gap-1">
                                            <BellRing size={13} aria-hidden="true"/>
                                            <span>{t('notificationCenter.channelShortPopup')}</span>
                                        </span>
                                    </th>
                                    <th
                                        className="w-[74px] px-1.5 py-3 text-center"
                                        title={t('notificationCenter.channelDesktopOs')}
                                    >
                                        <span className="inline-flex flex-col items-center gap-1">
                                            <Monitor size={13} aria-hidden="true"/>
                                            <span>{t('notificationCenter.channelShortDesktop')}</span>
                                        </span>
                                    </th>
                                    <th
                                        className="w-[74px] px-1.5 py-3 text-center"
                                        title={t('notificationCenter.channelMobilePush')}
                                    >
                                        <span className="inline-flex flex-col items-center gap-1">
                                            <Smartphone size={13} aria-hidden="true"/>
                                            <span>{t('notificationCenter.channelShortMobile')}</span>
                                        </span>
                                    </th>
                                    <th
                                        className="w-[74px] border-r border-slate-200/80 px-1.5 py-3 text-center"
                                        title={t('notificationCenter.channelEmail')}
                                    >
                                        <span className="inline-flex flex-col items-center gap-1">
                                            <Mail size={13} aria-hidden="true"/>
                                            <span>{t('notificationCenter.channelEmail')}</span>
                                        </span>
                                    </th>
                                    <th className="w-[132px] px-3 py-3">
                                        {t('notificationCenter.severityLabel')}
                                    </th>
                                    <th
                                        className="w-[122px] px-2.5 py-3"
                                        title={t('notificationCenter.cooldownLabel')}
                                    >
                                        {t('notificationCenter.colCooldown')}
                                    </th>
                                    <th
                                        className="w-[76px] px-2 py-3 text-center"
                                        title={t('notificationCenter.mandatoryToggle')}
                                    >
                                        {t('notificationCenter.colMandatory')}
                                    </th>
                                    <th className="w-[62px] py-3 pl-2 pr-4 text-center">
                                        {t('notificationCenter.colTest')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/70">
                                {modules.map(policy => (
                                    <NotificationModuleRowCard
                                        key={policy.moduleCode}
                                        policy={policy}
                                        canEdit={canEdit}
                                        busy={
                                            updateModule.isPending &&
                                            updateModule.variables?.moduleCode === policy.moduleCode
                                        }
                                        testing={
                                            testModule.isPending &&
                                            testModule.variables === policy.moduleCode
                                        }
                                        onUpdate={(moduleCode, payload) =>
                                            updateModule.mutate(
                                                {moduleCode, payload},
                                                {
                                                    onSuccess: () =>
                                                        toast.success(
                                                            t('notificationCenter.savedModule', {
                                                                module: moduleCode,
                                                            }),
                                                        ),
                                                    onError: err =>
                                                        toast.error(
                                                            err instanceof Error
                                                                ? err.message
                                                                : 'Update failed',
                                                        ),
                                                },
                                            )
                                        }
                                        onTest={moduleCode =>
                                            testModule.mutate(moduleCode, {
                                                onSuccess: () =>
                                                    toast.info(
                                                        t('notificationCenter.testFired', {
                                                            module: moduleCode,
                                                        }),
                                                    ),
                                                onError: err =>
                                                    toast.error(
                                                        err instanceof Error ? err.message : 'Test failed',
                                                    ),
                                            })
                                        }
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="flex items-center gap-2 border-t border-border bg-transparent px-1 py-2.5 text-xs text-slate-500">
                        <Info size={14} className="shrink-0 text-slate-400" aria-hidden="true"/>
                        <span>{t('notificationCenter.tableFootnote')}</span>
                    </div>
                </div>
            </QueryState>
        </div>
    );
}
