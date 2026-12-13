'use client';

import {Award, CheckCircle2, Edit3, Phone, PlaneTakeoff, Trash2, Wrench} from 'lucide-react';
import {normalizeUavStatusCardKey, sanitizeEntityName, sanitizeMarketplaceText} from '@/forms/marketplace-forms';
import {useI18n} from '@/providers/I18nContext';
import type {ProviderPilot, ProviderPilotStatus} from '@/types/marketplace.types';

export interface ProviderPilotCardProps {
    pilot: ProviderPilot;
    disabled?: boolean;
    onStatusChange: (status: ProviderPilotStatus) => void;
    onEdit: () => void;
    onDelete: () => void;
}

export function ProviderPilotCard({pilot, disabled = false, onStatusChange, onEdit, onDelete}: ProviderPilotCardProps) {
    const {t} = useI18n();
    const stateKey = normalizeUavStatusCardKey(pilot.status);
    const StateIcon =
        stateKey === 'FLYING'
            ? PlaneTakeoff
            : stateKey === 'MAINTENANCE'
              ? Wrench
              : CheckCircle2;

    return (
        <article className="flex flex-col justify-between rounded-panel border border-border bg-card p-[1rem]">
            <div className="space-y-[0.625rem]">
                <div className="flex items-start justify-between gap-[0.75rem]">
                    <div className="flex items-start gap-[0.625rem] min-w-0">
                        <span
                            className={`flex h-[2.25rem] w-[2.25rem] shrink-0 items-center justify-center rounded-control border ${
                                stateKey === 'FLYING'
                                    ? 'border-primary/20 bg-primary/10 text-primary'
                                    : stateKey === 'MAINTENANCE'
                                      ? 'border-amber-200 bg-amber-50 text-warning'
                                      : 'border-border bg-slate-100 text-slate-700'
                            }`}
                        >
                            <StateIcon size={16} aria-hidden="true"/>
                        </span>
                        <div className="min-w-0">
                            <h3 className="m-0 line-clamp-2 text-[0.875rem] font-semibold text-foreground">
                                {sanitizeMarketplaceText(pilot.fullName)}
                            </h3>
                            {pilot.specialization && (
                                <p className="m-0 mt-[0.125rem] line-clamp-2 break-words text-[0.75rem] text-muted">
                                    {sanitizeMarketplaceText(pilot.specialization)}
                                </p>
                            )}
                        </div>
                    </div>
                    <span
                        className={`shrink-0 rounded-badge border px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold whitespace-nowrap ${
                            stateKey === 'FLYING'
                                ? 'border-primary/20 bg-primary/10 text-primary'
                                : stateKey === 'MAINTENANCE'
                                  ? 'border-amber-200 bg-amber-50 text-warning'
                                  : 'border-border bg-slate-100 text-foreground'
                        }`}
                    >
                        {t(`opsMarketplace.fleet.status.${stateKey}`)}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-[0.5rem] text-[0.75rem] text-muted">
                    {pilot.licenseNumber && (
                        <span className="inline-flex items-center gap-[0.25rem] rounded-badge border border-border bg-background px-[0.5rem] py-[0.125rem] font-mono whitespace-nowrap text-foreground">
                            <Award size={12} className="text-muted" aria-hidden="true"/>
                            {pilot.licenseNumber}
                        </span>
                    )}
                    {pilot.phone && (
                        <span className="inline-flex items-center gap-[0.25rem] whitespace-nowrap">
                            <Phone size={12} className="text-muted" aria-hidden="true"/>
                            {pilot.phone}
                        </span>
                    )}
                    {pilot.assignedUavModel && (
                        <span className="inline-flex items-center gap-[0.25rem] rounded-badge border border-border bg-background px-[0.5rem] py-[0.125rem] font-medium whitespace-nowrap text-foreground">
                            <PlaneTakeoff size={12} aria-hidden="true"/>
                            {sanitizeEntityName(pilot.assignedUavModel)}
                        </span>
                    )}
                </div>
            </div>

            <div className="mt-[0.875rem] flex flex-wrap items-center justify-between gap-[0.5rem] border-t border-border/80 pt-[0.625rem]">
                <div className="flex items-center gap-1">
                    {([
                        {code: 'AVAILABLE' as const, key: 'READY' as const},
                        {code: 'IN_FLIGHT' as const, key: 'FLYING' as const},
                        {code: 'MAINTENANCE' as const, key: 'MAINTENANCE' as const},
                    ]).map(btn => (
                        <button
                            key={btn.code}
                            type="button"
                            disabled={disabled}
                            onClick={() => onStatusChange(btn.code)}
                            className={`min-h-8 rounded-control px-2 text-xs font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                stateKey === btn.key
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            {t(`opsMarketplace.fleet.status.${btn.key}`)}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={onEdit}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-control text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label={t('opsMarketplace.common.edit')}
                        title={t('opsMarketplace.common.edit')}
                    >
                        <Edit3 size={14} aria-hidden="true"/>
                    </button>
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={onDelete}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-control text-slate-400 hover:bg-rose-50 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label={t('opsMarketplace.common.delete')}
                        title={t('opsMarketplace.common.delete')}
                    >
                        <Trash2 size={14} aria-hidden="true"/>
                    </button>
                </div>
            </div>
        </article>
    );
}
