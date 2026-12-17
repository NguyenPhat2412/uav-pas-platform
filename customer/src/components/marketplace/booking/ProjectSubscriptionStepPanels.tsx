'use client';

import {useState} from 'react';
import {Check, MapPin, Plus} from 'lucide-react';
import {LocationPicker} from '@/components/mission/customer/LocationPicker';
import {ProvinceSelect} from '@/components/shared/ProvinceSelect';
import {OptionalMark, RequiredMark} from '@/components/shared/RequiredMark';
import {formatVndCompact} from '@/forms/marketplace-forms';
import {PROJECT_SCHEDULE_TYPES} from '@/forms/project-form';
import {useI18n} from '@/providers/I18nContext';
import type {MarketplaceListing} from '@/types/marketplace.types';
import type {FlightPlanInput} from '@/types/flight-plan.types';
import type {CustomerProject, ProjectScheduleType} from '@/types/project.types';

export function ProjectStepPanel({
    existingProjects,
    effectiveMode,
    selectedProjectId,
    newName,
    newProvince,
    newNote,
    onModeChange,
    onSelectProject,
    onNewNameChange,
    onNewProvinceChange,
    onNewNoteChange,
}: {
    existingProjects: CustomerProject[];
    isLoading: boolean;
    effectiveMode: 'existing' | 'new';
    selectedProjectId: number | null;
    newName: string;
    newProvince: string;
    newNote: string;
    onModeChange: (mode: 'existing' | 'new') => void;
    onSelectProject: (id: number) => void;
    onNewNameChange: (val: string) => void;
    onNewProvinceChange: (val: string) => void;
    onNewNoteChange: (val: string) => void;
}) {
    const {t} = useI18n();

    return (
        <div className="space-y-[0.875rem]">
            {existingProjects.length > 0 && (
                <div className="grid grid-cols-2 gap-[0.25rem] rounded-control bg-slate-100 p-[0.25rem]">
                    <button
                        type="button"
                        aria-pressed={effectiveMode === 'existing'}
                        onClick={() => onModeChange('existing')}
                        className={`min-h-[2.25rem] cursor-pointer rounded-control px-[0.75rem] text-[0.8125rem] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ab2523] ${
                            effectiveMode === 'existing'
                                ? 'bg-white text-[#ab2523] shadow-xs ring-1 ring-[#ab2523]/20'
                                : 'text-muted hover:text-foreground'
                        }`}
                    >
                        {t('marketplaceShop.chooseExistingProject')}
                    </button>
                    <button
                        type="button"
                        aria-pressed={effectiveMode === 'new'}
                        onClick={() => onModeChange('new')}
                        className={`inline-flex min-h-[2.25rem] cursor-pointer items-center justify-center gap-[0.375rem] rounded-control px-[0.75rem] text-[0.8125rem] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ab2523] ${
                            effectiveMode === 'new'
                                ? 'bg-white text-[#ab2523] shadow-xs ring-1 ring-[#ab2523]/20'
                                : 'text-muted hover:text-foreground'
                        }`}
                    >
                        <Plus size={14} aria-hidden="true"/>
                        <span>{t('marketplaceShop.createNewProject')}</span>
                    </button>
                </div>
            )}

            {effectiveMode === 'existing' && existingProjects.length > 0 ? (
                <div className="grid gap-[0.5rem]">
                    {existingProjects.map(proj => {
                        const active = (selectedProjectId ?? existingProjects[0]?.id) === proj.id;
                        return (
                            <button
                                key={proj.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => onSelectProject(proj.id)}
                                className={`flex w-full cursor-pointer items-center justify-between gap-[0.75rem] rounded-panel border px-[0.875rem] py-[0.75rem] text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ab2523] ${
                                    active
                                        ? 'border-2 border-[#ab2523] bg-[#fdf2f2] ring-2 ring-[#ab2523]/12'
                                        : 'border-border bg-card hover:border-slate-300 hover:bg-slate-50/70'
                                }`}
                            >
                                <div className="min-w-0">
                                    <strong className={`block truncate text-[0.875rem] font-semibold ${active ? 'text-[#8c1715]' : 'text-foreground'}`}>
                                        {proj.name}
                                    </strong>
                                    <span className={`mt-[0.125rem] inline-flex items-center gap-[0.25rem] truncate text-[0.75rem] ${active ? 'text-[#ab2523]/80' : 'text-muted'}`}>
                                        <MapPin size={12} className="shrink-0" aria-hidden="true"/>
                                        <span>{proj.province}</span>
                                    </span>
                                </div>
                                {active ? (
                                    <span className="inline-flex h-[1.375rem] w-[1.375rem] shrink-0 items-center justify-center rounded-full bg-[#ab2523] text-white" aria-hidden="true">
                                        <Check size={13} strokeWidth={3}/>
                                    </span>
                                ) : (
                                    <span className="h-[1.25rem] w-[1.25rem] shrink-0 rounded-full border-2 border-slate-300 bg-white" aria-hidden="true"/>
                                )}
                            </button>
                        );
                    })}
                </div>
            ) : (
                <div className="space-y-3">
                    <label className="block space-y-1 text-xs font-semibold text-slate-800">
                        <span>{t('marketplaceShop.projectName')}<RequiredMark/></span>
                        <input
                            type="text"
                            value={newName}
                            onChange={e => onNewNameChange(e.target.value)}
                            placeholder={t('marketplaceShop.projectNamePlaceholder')}
                            className="h-9 w-full rounded-control border border-border-input bg-card px-3 text-[0.8125rem] font-normal text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/20"
                        />
                    </label>
                    <label className="block space-y-1 text-xs font-semibold text-slate-800">
                        <span>{t('marketplaceShop.projectProvince')}<RequiredMark/></span>
                        <ProvinceSelect
                            required
                            value={newProvince}
                            onChange={onNewProvinceChange}
                            placeholder={t('marketplaceShop.projectProvince')}
                        />
                    </label>
                    <label className="block space-y-1 text-xs font-semibold text-slate-800">
                        <span>{t('marketplaceShop.projectNote')}<OptionalMark/></span>
                        <textarea
                            rows={2}
                            value={newNote}
                            onChange={e => onNewNoteChange(e.target.value)}
                            placeholder={t('marketplaceShop.projectNotePlaceholder')}
                            className="w-full rounded-control border border-border-input bg-card px-3 py-2 text-[0.8125rem] font-normal text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/20"
                        />
                    </label>
                </div>
            )}
        </div>
    );
}

export function AreaStepPanel({areaGeoJson, province, flightPlan, onFlightPlanChange}: {
    areaGeoJson: string; province?: string; flightPlan: FlightPlanInput; onFlightPlanChange: (next: FlightPlanInput) => void;
}) {
    const {t} = useI18n();

    return (
        <div className="space-y-2.5">
            {areaGeoJson && (
                <div className="flex justify-end">
                    <span className="inline-flex items-center gap-1 rounded-badge bg-uav-red-light px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-primary">
                        <MapPin size={12} aria-hidden="true"/>
                        {t('marketplaceShop.areaReady')}
                    </span>
                </div>
            )}
            <LocationPicker province={province} plan={flightPlan} onChange={nextPlan => onFlightPlanChange(nextPlan)}/>
        </div>
    );
}

export function ScheduleStepPanel({
    listing,
    projectName,
    scheduleType,
    startDate,
    units,
    minUnits,
    unitLabel,
    subtotal,
    onScheduleTypeChange,
    onStartDateChange,
    onUnitsChange,
}: {
    listing: MarketplaceListing;
    projectName: string;
    scheduleType: ProjectScheduleType;
    startDate: string;
    units: number;
    minUnits: number;
    unitLabel: string;
    subtotal: number;
    onScheduleTypeChange: (val: ProjectScheduleType) => void;
    onStartDateChange: (val: string) => void;
    onUnitsChange: (val: number) => void;
}) {
    const {t} = useI18n();
    const [unitsDraft, setUnitsDraft] = useState<string | null>(null);
    const displayUnits = unitsDraft ?? String(units);
    const scheduleLabel = (kind: ProjectScheduleType) => {
        if (kind === 'WEEKLY') return t('marketplaceShop.scheduleWeekly');
        if (kind === 'MONTHLY') return t('marketplaceShop.scheduleMonthly');
        return t('marketplaceShop.scheduleOnce');
    };

    return (
        <div className="space-y-4">
            <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-800">
                    {t('marketplaceShop.scheduleType')}<RequiredMark/>
                </span>
                <div className="grid grid-cols-3 gap-2">
                    {PROJECT_SCHEDULE_TYPES.map(kind => {
                        const active = scheduleType === kind;
                        return (
                            <button
                                key={kind}
                                type="button"
                                aria-pressed={active}
                                onClick={() => onScheduleTypeChange(kind)}
                                className={`min-h-[2.25rem] cursor-pointer rounded-control border px-[0.5rem] text-[0.75rem] font-semibold whitespace-nowrap transition-colors ${
                                    active
                                        ? 'border-[#ab2523] bg-[#ab2523] text-white shadow-xs'
                                        : 'border-border bg-card text-foreground hover:bg-slate-50'
                                }`}
                            >
                                {scheduleLabel(kind)}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs font-semibold text-slate-800">
                    <span>{t('marketplaceShop.startDate')}<RequiredMark/></span>
                    <input
                        type="date"
                        value={startDate}
                        onChange={e => onStartDateChange(e.target.value)}
                        className="h-9 w-full rounded-control border border-border-input bg-card px-3 text-[0.8125rem] font-normal text-foreground tabular-nums outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/20"
                    />
                </label>
                <label className="block space-y-1 text-xs font-medium text-foreground">
                    <span>{t('marketplaceShop.unitsLabel')} ({unitLabel})<RequiredMark/></span>
                    <input
                        type="number"
                        min={minUnits}
                        step="0.5"
                        value={displayUnits}
                        onChange={e => {
                            setUnitsDraft(e.target.value);
                            const parsed = Number(e.target.value);
                            if (e.target.value.trim() !== '' && Number.isFinite(parsed) && parsed >= minUnits) onUnitsChange(parsed);
                        }}
                        onBlur={() => {
                            const parsed = Number(unitsDraft);
                            if (unitsDraft !== null && (unitsDraft.trim() === '' || !Number.isFinite(parsed) || parsed < minUnits)) onUnitsChange(minUnits);
                            setUnitsDraft(null);
                        }}
                        className="h-9 w-full rounded-control border border-border-input bg-card px-3 text-[0.8125rem] font-semibold text-foreground tabular-nums outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/20"
                    />
                </label>
            </div>

            <dl className="m-0 flex flex-col gap-2 rounded-control bg-slate-900/[0.03] p-4 text-xs tabular-nums">
                <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted">{t('marketplaceShop.stepProject')}</dt>
                    <dd className="m-0 truncate font-semibold text-foreground">{projectName}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted">{t('missionCreate.service')}</dt>
                    <dd className="m-0 truncate font-semibold text-foreground">{listing.title}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted">Đơn giá × Khối lượng</dt>
                    <dd className="m-0 font-medium text-foreground">
                        {formatVndCompact(listing.basePriceVnd)} × {Math.max(units, minUnits)} {unitLabel}
                    </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
                    <dt className="font-semibold text-foreground">
                        Tổng thanh toán ký quỹ (VietQR)
                    </dt>
                    <dd className="m-0 text-base font-semibold text-primary">
                        {formatVndCompact(subtotal)}
                    </dd>
                </div>
                {Number(listing.securityDepositVnd) > 0 && (
                    <div className="flex items-center justify-between gap-2 text-[0.7188rem]">
                        <dt className="text-muted">Tiền cọc thiết bị (thu riêng khi bàn giao)</dt>
                        <dd className="m-0 font-medium text-slate-700">{formatVndCompact(listing.securityDepositVnd)}</dd>
                    </div>
                )}
                <p className="m-0 pt-1 text-[0.6875rem] leading-relaxed text-muted">
                    Sau khi xác nhận, hệ thống phát hành ngay hóa đơn VietQR ký quỹ — chỉ giải ngân cho đội bay sau khi bạn nghiệm thu kết quả.
                </p>
            </dl>
        </div>
    );
}
