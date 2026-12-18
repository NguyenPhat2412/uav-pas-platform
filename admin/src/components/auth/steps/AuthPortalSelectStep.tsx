'use client';

import React from 'react';
import {ArrowRight, Briefcase, Radar, ShieldCheck} from 'lucide-react';
import {Button} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import type {Portal} from '@/types/auth.types';

export interface AuthPortalSelectStepProps {
    portals: Portal[];
    onSelectPortal: (destination: string) => void;
}

const resolveLabel = (translated: string, key: string, fallback: string) =>
    translated === key ? fallback : translated;

export function AuthPortalSelectStep({portals, onSelectPortal}: AuthPortalSelectStepProps) {
    const {t} = useI18n();
    const title = resolveLabel(t('auth.portalSelect.title'), 'auth.portalSelect.title', 'Chọn cổng truy cập');
    const adminLabel = resolveLabel(t('auth.portalSelect.admin'), 'auth.portalSelect.admin', 'Cổng Quản trị (Admin)');
    const operationsLabel = resolveLabel(t('auth.portalSelect.operations'), 'auth.portalSelect.operations', 'Cổng Điều hành (Operations)');
    const customerLabel = resolveLabel(t('auth.portalSelect.customer'), 'auth.portalSelect.customer', 'Cổng Khách hàng (Customer)');

    return (
        <div className="space-y-4">
            <h2 id="auth-modal-title" className="text-center text-lg font-semibold tracking-tight text-slate-900">
                {title}
            </h2>

            <div className="space-y-2.5">
                {portals.includes('admin') && (
                    <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={() => onSelectPortal('/admin/dashboard')}
                        className="group h-auto w-full justify-between gap-3 overflow-hidden whitespace-normal border-slate-200 bg-slate-50/70 px-3.5 py-3 text-left font-normal hover:border-primary hover:bg-uav-red-light/40"
                    >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-primary text-white">
                                <ShieldCheck size={18}/>
                            </span>
                            <span className="truncate text-xs font-semibold uppercase tracking-wider text-slate-900">
                                {adminLabel}
                            </span>
                        </div>
                        <ArrowRight size={16} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"/>
                    </Button>
                )}

                {portals.includes('operations') && (
                    <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={() => onSelectPortal('/operations/overview')}
                        className="group h-auto w-full justify-between gap-3 overflow-hidden whitespace-normal border-slate-200 bg-slate-50/70 px-3.5 py-3 text-left font-normal hover:border-uav-blue hover:bg-uav-blue-light/40"
                    >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-uav-blue text-white">
                                <Radar size={18}/>
                            </span>
                            <span className="truncate text-xs font-semibold uppercase tracking-wider text-slate-900">
                                {operationsLabel}
                            </span>
                        </div>
                        <ArrowRight size={16} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-uav-blue"/>
                    </Button>
                )}

                {portals.includes('customer') && (
                    <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={() => onSelectPortal('/customer/dashboard')}
                        className="group h-auto w-full justify-between gap-3 overflow-hidden whitespace-normal border-slate-200 bg-slate-50/70 px-3.5 py-3 text-left font-normal hover:border-primary hover:bg-uav-red-light/40"
                    >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-slate-300 bg-white text-primary">
                                <Briefcase size={18}/>
                            </span>
                            <span className="truncate text-xs font-semibold uppercase tracking-wider text-slate-900">
                                {customerLabel}
                            </span>
                        </div>
                        <ArrowRight size={16} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"/>
                    </Button>
                )}
            </div>
        </div>
    );
}
