'use client';

import React, {useEffect, useState} from 'react';
import {Check, Lock, Send} from 'lucide-react';
import {Badge, Button, Input, Select, Switch} from '@/components/ui';
import {cn} from '@/lib/utils';
import {
    pickLocalizedModuleCopy,
    toUpdateModulePolicyPayload,
} from '@/forms/notification-policy-form';
import {
    notificationSeverities,
    type NotificationModuleCode,
    type NotificationModulePolicy,
    type NotificationSeverity,
    type UpdateNotificationModulePolicyInput,
} from '@/types/notification.types';
import {useI18n} from '@/providers/I18nContext';

interface NotificationModuleRowCardProps {
    policy: NotificationModulePolicy;
    canEdit: boolean;
    busy: boolean;
    testing: boolean;
    onUpdate: (
        moduleCode: NotificationModuleCode,
        payload: UpdateNotificationModulePolicyInput,
    ) => void;
    onTest: (moduleCode: NotificationModuleCode) => void;
}

const SEVERITY_SELECT_TONE: Record<NotificationSeverity, string> = {
    CRITICAL: 'border-red-200 bg-red-50/70 text-red-700 font-semibold',
    ACTION: 'border-amber-200 bg-amber-50/70 text-amber-800 font-medium',
    INFO: 'border-slate-200 bg-white text-slate-700',
};

export function NotificationModuleRowCard({
    policy,
    canEdit,
    busy,
    testing,
    onUpdate,
    onTest,
}: NotificationModuleRowCardProps) {
    const {t, locale} = useI18n();
    const copy = pickLocalizedModuleCopy(policy, locale);
    const [cooldownDraft, setCooldownDraft] = useState(String(policy.cooldownSeconds ?? 0));

    useEffect(() => {
        setCooldownDraft(String(policy.cooldownSeconds ?? 0));
    }, [policy.cooldownSeconds]);

    const applyPatch = (patch: Partial<UpdateNotificationModulePolicyInput>) => {
        onUpdate(policy.moduleCode, toUpdateModulePolicyPayload(policy, patch));
    };

    const parsedCooldown = Number.parseInt(cooldownDraft, 10);
    const cooldownChanged =
        Number.isFinite(parsedCooldown) && parsedCooldown !== policy.cooldownSeconds;

    const channelMutedClass = policy.enabled ? '' : 'opacity-45';

    return (
        <tr
            className={cn(
                'align-middle transition-colors hover:bg-slate-50/80',
                !policy.enabled && 'bg-slate-50/50',
            )}
        >
            <td className="max-w-[270px] py-3 pl-4 pr-3">
                <div className="flex items-center gap-1.5">
                    <span
                        className={cn(
                            'truncate text-[13px] font-semibold text-on-surface',
                            !policy.enabled && 'text-slate-400',
                        )}
                        title={copy.name}
                    >
                        {copy.name}
                    </span>
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                        {policy.moduleCode}
                    </span>
                    {policy.mandatory && (
                        <Badge variant="error" size="sm" className="shrink-0">
                            <Lock size={10} className="mr-0.5 inline"/>
                            {t('notificationCenter.mandatoryBadge')}
                        </Badge>
                    )}
                </div>
                {copy.description && (
                    <p
                        className="mt-0.5 mb-0 truncate text-xs text-slate-500"
                        title={copy.description}
                    >
                        {copy.description}
                    </p>
                )}
            </td>

            <td className="px-2 py-3 text-center">
                <div className="flex justify-center">
                    <Switch
                        checked={policy.enabled}
                        disabled={!canEdit || busy}
                        onCheckedChange={checked => applyPatch({enabled: checked})}
                        aria-label={`${copy.name} — ${t('notificationCenter.receiveModule')}`}
                        title={t('notificationCenter.receiveModule')}
                    />
                </div>
            </td>

            <td className={cn('border-l border-slate-100 px-1.5 py-3 text-center', channelMutedClass)}>
                <div
                    className="inline-flex items-center justify-center gap-1"
                    title={
                        policy.mandatory
                            ? t('notificationCenter.lockedByMandatory')
                            : t('notificationCenter.channelInApp')
                    }
                >
                    <Switch
                        checked={policy.inAppEnabled}
                        disabled={!canEdit || busy || !policy.enabled || policy.mandatory}
                        onCheckedChange={checked => applyPatch({inAppEnabled: checked})}
                        aria-label={`${copy.name} — ${t('notificationCenter.channelInApp')}`}
                        title={
                            policy.mandatory
                                ? t('notificationCenter.lockedByMandatory')
                                : t('notificationCenter.channelInApp')
                        }
                    />
                    {policy.mandatory && (
                        <Lock size={11} className="shrink-0 text-red-400" aria-hidden="true"/>
                    )}
                </div>
            </td>

            <td className={cn('px-1.5 py-3 text-center', channelMutedClass)}>
                <div
                    className="inline-flex items-center justify-center gap-1"
                    title={
                        policy.mandatory
                            ? t('notificationCenter.lockedByMandatory')
                            : t('notificationCenter.channelScreenPopup')
                    }
                >
                    <Switch
                        checked={policy.screenPopupEnabled}
                        disabled={!canEdit || busy || !policy.enabled || policy.mandatory}
                        onCheckedChange={checked => applyPatch({screenPopupEnabled: checked})}
                        aria-label={`${copy.name} — ${t('notificationCenter.channelScreenPopup')}`}
                        title={
                            policy.mandatory
                                ? t('notificationCenter.lockedByMandatory')
                                : t('notificationCenter.channelScreenPopup')
                        }
                    />
                    {policy.mandatory && (
                        <Lock size={11} className="shrink-0 text-red-400" aria-hidden="true"/>
                    )}
                </div>
            </td>

            <td className={cn('px-1.5 py-3 text-center', channelMutedClass)}>
                <div className="flex justify-center">
                    <Switch
                        checked={policy.desktopOsEnabled}
                        disabled={!canEdit || busy || !policy.enabled}
                        onCheckedChange={checked => applyPatch({desktopOsEnabled: checked})}
                        aria-label={`${copy.name} — ${t('notificationCenter.channelDesktopOs')}`}
                        title={t('notificationCenter.channelDesktopOs')}
                    />
                </div>
            </td>

            <td className={cn('px-1.5 py-3 text-center', channelMutedClass)}>
                <div className="flex justify-center">
                    <Switch
                        checked={policy.mobilePushEnabled}
                        disabled={!canEdit || busy || !policy.enabled}
                        onCheckedChange={checked => applyPatch({mobilePushEnabled: checked})}
                        aria-label={`${copy.name} — ${t('notificationCenter.channelMobilePush')}`}
                        title={t('notificationCenter.channelMobilePush')}
                    />
                </div>
            </td>

            <td className={cn('border-r border-slate-100 px-1.5 py-3 text-center', channelMutedClass)}>
                <div className="flex justify-center">
                    <Switch
                        checked={policy.emailEnabled}
                        disabled={!canEdit || busy || !policy.enabled}
                        onCheckedChange={checked => applyPatch({emailEnabled: checked})}
                        aria-label={`${copy.name} — ${t('notificationCenter.channelEmail')}`}
                        title={t('notificationCenter.channelEmail')}
                    />
                </div>
            </td>

            <td className={cn('px-3 py-3', channelMutedClass)}>
                <Select
                    id={`severity-${policy.moduleCode}`}
                    aria-label={t('notificationCenter.severityLabel')}
                    value={policy.severity}
                    disabled={!canEdit || busy}
                    onChange={e =>
                        applyPatch({severity: e.target.value as NotificationSeverity})
                    }
                    className={cn('h-8 text-xs', SEVERITY_SELECT_TONE[policy.severity])}
                >
                    {notificationSeverities.map(sev => (
                        <option key={sev} value={sev}>
                            {t(`notificationCenter.severity${sev}`)}
                        </option>
                    ))}
                </Select>
            </td>

            <td className={cn('px-2.5 py-3', channelMutedClass)}>
                <div className="flex items-center gap-1">
                    <div className="relative w-20">
                        <Input
                            id={`cooldown-${policy.moduleCode}`}
                            aria-label={t('notificationCenter.cooldownLabel')}
                            type="number"
                            min={0}
                            max={86400}
                            value={cooldownDraft}
                            disabled={!canEdit || busy}
                            onChange={e => setCooldownDraft(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter' && canEdit && cooldownChanged && !busy) {
                                    applyPatch({cooldownSeconds: parsedCooldown});
                                }
                            }}
                            className="h-8 w-full pr-6 font-mono text-xs tabular-nums"
                        />
                        <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[11px] font-medium text-slate-400">
                            s
                        </span>
                    </div>
                    {canEdit && cooldownChanged && (
                        <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={busy}
                            aria-label={t('notificationCenter.saveCooldown')}
                            title={t('notificationCenter.saveCooldown')}
                            onClick={() => applyPatch({cooldownSeconds: parsedCooldown})}
                            className="h-8 w-8 shrink-0 px-0"
                        >
                            <Check size={14} aria-hidden="true"/>
                        </Button>
                    )}
                </div>
            </td>

            <td className="px-2 py-3 text-center">
                <div className="flex justify-center">
                    <Switch
                        checked={policy.mandatory}
                        disabled={!canEdit || busy}
                        onCheckedChange={checked => applyPatch({mandatory: checked})}
                        aria-label={`${copy.name} — ${t('notificationCenter.mandatoryToggle')}`}
                        title={t('notificationCenter.mandatoryToggle')}
                    />
                </div>
            </td>

            <td className="py-3 pl-2 pr-4 text-center">
                {canEdit && (
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={!policy.enabled || testing}
                        aria-label={t('notificationCenter.testPopupBtn')}
                        title={t('notificationCenter.testPopupBtn')}
                        onClick={() => onTest(policy.moduleCode)}
                        className="h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground"
                    >
                        <Send size={13} aria-hidden="true"/>
                    </Button>
                )}
            </td>
        </tr>
    );
}
