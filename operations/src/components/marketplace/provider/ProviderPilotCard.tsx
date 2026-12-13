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
        <article className="flex flex-col justify-between rounded-panel border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                        <span
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control ${
                                stateKey === 'FLYING'
                                    ? 'bg-primary text-white'
                                    : stateKey === 'MAINTENANCE'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-uav-red-light text-primary'
                            }`}
                        >
                            <StateIcon size={20} aria-hidden="true"/>
                        </span>
                        <div className="min-w-0">
                            <h3 className="m-0 line-clamp-2 text-base font-semibold text-slate-900">
                                {sanitizeMarketplaceText(pilot.fullName)}
                            </h3>
                            {pilot.specialization && (
                                <p className="m-0 mt-0.5 line-clamp-2 break-words text-xs text-slate-500">
                                    {sanitizeMarketplaceText(pilot.specialization)}
                                </p>
                            )}
                        </div>
                    </div>
                    <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
                            stateKey === 'FLYING'
                                ? 'bg-primary text-white'
                                : stateKey === 'MAINTENANCE'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-800'
                        }`}
                    >
                        {t(`opsMarketplace.fleet.status.${stateKey}`)}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    {pilot.licenseNumber && (
                        <span className="inline-flex items-center gap-1 rounded-badge bg-slate-100 px-2 py-0.5 font-mono whitespace-nowrap">
                            <Award size={12} className="text-primary" aria-hidden="true"/>
                            {pilot.licenseNumber}
                        </span>
                    )}
                    {pilot.phone && (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <Phone size={12} className="text-slate-400" aria-hidden="true"/>
                            {pilot.phone}
                        </span>
                    )}
                    {pilot.assignedUavModel && (
                        <span className="inline-flex items-center gap-1 rounded-badge bg-uav-red-light px-2 py-0.5 font-semibold whitespace-nowrap text-primary">
                            <PlaneTakeoff size={12} aria-hidden="true"/>
                            {sanitizeEntityName(pilot.assignedUavModel)}
                        </span>
                    )}
                </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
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
                    >
                        <Edit3 size={14} aria-hidden="true"/>
                    </button>
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={onDelete}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-control text-slate-400 hover:bg-rose-50 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label={t('opsMarketplace.common.delete')}
                    >
                        <Trash2 size={14} aria-hidden="true"/>
                    </button>
                </div>
            </div>
        </article>
    );
}
