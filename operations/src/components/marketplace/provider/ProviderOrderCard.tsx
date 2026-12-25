'use client';

import Link from 'next/link';
import {
    Calendar,
    CheckCircle2,
    ExternalLink,
    Gamepad2,
    MapPin,
    PlaneTakeoff,
    UserCheck,
    XCircle,
} from 'lucide-react';
import {Alert, Button, OptionalMark, RequiredMark} from '@/components/ui';
import {ProviderOrderInFlightSection} from '@/components/marketplace/provider/ProviderOrderInFlightSection';
import {ProviderUavSelectField} from '@/components/marketplace/provider/ProviderUavSelectField';
import {
    formatVndCompact,
    sanitizeEntityName,
    sanitizeMarketplaceText,
    type SellerOrderTab,
} from '@/forms/marketplace-forms';
import {permitFilingDeadline} from '@/lib/credential-expiry';
import {useI18n} from '@/providers/I18nContext';
import type {ProviderUav} from '@/types/marketplace.types';
import type {Mission} from '@/types/mission.types';

const INPUT_CLASS =
    'h-[2.25rem] w-full rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20';

type PilotRef = {
    id: number;
    userId?: number | null;
    pilotUserId?: number | null;
    fullName?: string | null;
    licenseNumber?: string | null;
    status?: string | null;
};

/** A mission's operatorId may hold the pilot record id or either of its user ids. */
export function matchPilot<P extends PilotRef>(pilots: P[], id: number | null | undefined): P | undefined {
    if (id == null) return undefined;
    return pilots.find(p => p.id === id || p.userId === id || p.pilotUserId === id);
}

export interface ProviderOrderCardProps {
    mission: Mission;
    tab: SellerOrderTab;
    uavs: ProviderUav[];
    pilots: PilotRef[];
    selectedUavId: number | '';
    selectedPilotId: number | '';
    /** Backend 409 on the pilotId field (OPERATOR_TIME_CONFLICT, PILOT_NOT_AVAILABLE…). */
    pilotError?: string;
    hasAssignmentChanged: boolean;
    rejecting: boolean;
    rejectReason: string;
    handoverNote: string;
    handoverNoteError?: string;
    equipmentCondition: string;
    uploading: boolean;
    uploadedNames: string[];
    responding: boolean;
    assigning: boolean;
    starting: boolean;
    completing: boolean;
    onSelectUav: (uavId: number | '') => void;
    onSelectPilot: (pilotId: number | '') => void;
    onToggleReject: () => void;
    onRejectReasonChange: (value: string) => void;
    onRespond: (accept: boolean) => void;
    onAssign: () => void;
    onStartSimulation: () => void;
    onHandoverNoteChange: (value: string) => void;
    onEquipmentConditionChange: (value: string) => void;
    onUploadDeliverable: (file: File) => void;
    onComplete: () => void;
}

export function ProviderOrderCard({
    mission,
    tab,
    uavs,
    pilots,
    selectedUavId,
    selectedPilotId,
    pilotError,
    hasAssignmentChanged,
    rejecting,
    rejectReason,
    handoverNote,
    handoverNoteError,
    equipmentCondition,
    uploading,
    uploadedNames,
    responding,
    assigning,
    starting,
    completing,
    onSelectUav,
    onSelectPilot,
    onToggleReject,
    onRejectReasonChange,
    onRespond,
    onAssign,
    onStartSimulation,
    onHandoverNoteChange,
    onEquipmentConditionChange,
    onUploadDeliverable,
    onComplete,
}: ProviderOrderCardProps) {
    const {t, formatDate} = useI18n();
    const deadline = permitFilingDeadline(mission.startTime);
    // Respond is only accepted by the backend while the order awaits this provider.
    const awaitingResponse = mission.providerResponseStatus === 'PENDING_PROVIDER';
    // An accepted order may still be handed back before the flight starts.
    const canDecline = awaitingResponse || mission.providerResponseStatus === 'ACCEPTED';
    const showAssignment = tab === 'WAITING_FLIGHT' || (tab === 'PENDING_ACCEPT' && awaitingResponse);
    // Only AVAILABLE pilots can be picked; keep the current one visible so the select never goes blank.
    const pickablePilots = pilots.filter(p => p.status === 'AVAILABLE' || p.id === selectedPilotId);
    const pilotHintId = `pilot-hint-${mission.id}`;
    const pilotErrorId = `pilot-error-${mission.id}`;

    return (
        <article className="rounded-panel border border-border bg-card p-[1rem]">
            <div className="flex flex-wrap items-start justify-between gap-[0.75rem] border-b border-border/80 pb-[0.75rem]">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-badge bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold whitespace-nowrap text-slate-800">
                            {t('opsMarketplace.orders.card.code', {code: mission.code || mission.id})}
                        </span>
                        <span className="rounded-full bg-uav-red-light px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-primary">
                            {t(`opsMarketplace.orders.tabs.${tab}`)}
                        </span>
                    </div>
                    <h3 className="m-0 mt-1.5 line-clamp-2 text-base font-semibold text-slate-900">
                        {sanitizeMarketplaceText(mission.title)}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 break-words">
                            <MapPin size={13} className="shrink-0 text-primary" aria-hidden="true"/>
                            <span>{sanitizeMarketplaceText(mission.locationName)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <Calendar size={13} className="shrink-0" aria-hidden="true"/>
                            {mission.requestedDate}
                        </span>
                    </div>
                </div>

                <div className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                        <strong className="text-base font-bold text-primary tabular-nums">
                            {formatVndCompact(mission.quotedSubtotalVnd)}
                        </strong>
                    </div>
                    <Link
                        href={`/operations/missions/${mission.id}`}
                        aria-label={t('opsMarketplace.orders.card.openDetail')}
                        title={t('opsMarketplace.orders.card.openDetail')}
                        className="mt-1 inline-flex h-8 w-8 items-center justify-center rounded-control border border-border bg-card text-muted hover:border-primary hover:text-primary"
                    >
                        <ExternalLink size={14} aria-hidden="true"/>
                    </Link>
                </div>
            </div>

            {/* Khu vực Chọn UAV 2 dòng + Kỹ sư (cho tab Chờ nhận & Chờ bay) */}
            {showAssignment && (
                <div className="mt-3.5 grid grid-cols-1 items-start gap-3 rounded-control bg-[#fafafa] p-3.5 sm:grid-cols-2">
                    <div className="grid gap-1 text-xs font-semibold text-slate-700">
                        <span>
                            {t('opsMarketplace.orders.card.selectUav')}
                            <RequiredMark/>
                        </span>
                        <ProviderUavSelectField
                            uavs={uavs}
                            value={selectedUavId}
                            onChange={onSelectUav}
                            unassignedLabel={t('opsMarketplace.orders.card.unassigned')}
                            ariaLabel={t('opsMarketplace.orders.card.selectUav')}
                        />
                    </div>

                    <div className="grid gap-1 text-xs font-semibold text-slate-700">
                        <label className="grid gap-1">
                            <span>
                                {t('opsMarketplace.orders.card.selectPilot')}
                                <OptionalMark/>
                            </span>
                            <select
                                className={INPUT_CLASS}
                                value={selectedPilotId}
                                aria-invalid={pilotError ? true : undefined}
                                aria-describedby={pilotError ? `${pilotHintId} ${pilotErrorId}` : pilotHintId}
                                onChange={e => onSelectPilot(e.target.value ? Number(e.target.value) : '')}
                            >
                                <option value="">{t('opsMarketplace.orders.card.ownerPilot')}</option>
                                {pickablePilots.map(p => (
                                    <option key={p.id} value={p.id}>
                                        {sanitizeEntityName(p.fullName)}
                                        {p.licenseNumber ? ` · ${p.licenseNumber}` : ''}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <span id={pilotHintId} className="font-normal text-slate-500">
                            {t('opsMarketplace.orders.card.ownerPilotHint')}
                        </span>
                        {pilotError && (
                            <span id={pilotErrorId} role="alert" className="text-danger">{pilotError}</span>
                        )}
                    </div>
                </div>
            )}

            {showAssignment && mission.permit && mission.permit.status !== 'NOT_REQUIRED' && mission.permit.status !== 'VERIFIED' && (
                <Alert variant="warning" className="mt-3 py-2.5 text-xs">
                    {t('permit.title')}: {t(`permit.status.${mission.permit.status}`)}.{' '}
                    {deadline && t(deadline.late ? 'permit.filing.late' : 'permit.filing.due', {date: formatDate(deadline.date, {dateStyle: 'medium'})})}{' '}
                    <Link href={`/operations/missions/${mission.id}`} className="font-semibold underline">
                        {t('opsMarketplace.orders.card.openDetail')}
                    </Link>
                </Alert>
            )}

            {/* Hành động ở tab Chờ nhận */}
            {tab === 'PENDING_ACCEPT' && canDecline && (
                <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={responding}
                        onClick={onToggleReject}
                        className="min-h-10 border-border bg-card text-xs whitespace-nowrap text-foreground hover:border-primary hover:text-primary"
                    >
                        <XCircle size={14} className="mr-1 inline" aria-hidden="true"/>
                        {t('opsMarketplace.orders.card.reject')}
                    </Button>
                    {awaitingResponse && (
                        <Button
                            type="button"
                            disabled={responding}
                            onClick={() => onRespond(true)}
                            className="min-h-10 text-xs whitespace-nowrap"
                        >
                            <CheckCircle2 size={14} className="mr-1 inline" aria-hidden="true"/>
                            {t('opsMarketplace.orders.card.accept')}
                        </Button>
                    )}
                </div>
            )}

            {/* Ô nhập lý do từ chối */}
            {tab === 'PENDING_ACCEPT' && canDecline && rejecting && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border bg-[#fafafa] px-3 py-3">
                    <input
                        className="h-10 flex-1 rounded-control border border-border-input bg-card px-3 text-xs text-foreground outline-none focus:border-primary"
                        value={rejectReason}
                        onChange={e => onRejectReasonChange(e.target.value)}
                        placeholder={t('opsMarketplace.orders.card.rejectReasonPlaceholder')}
                    />
                    <Button type="button" variant="danger" disabled={responding} onClick={() => onRespond(false)}>
                        {t('opsMarketplace.orders.card.confirmReject')}
                    </Button>
                </div>
            )}

            {/* Hành động Lưu phân công (outline, disabled khi chưa đổi) + Bắt đầu bay mô phỏng (1 nút chính duy nhất) */}
            {tab === 'WAITING_FLIGHT' && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                    <Link
                        href={`/operations/simulation?missionId=${mission.id}${selectedUavId ? `&uavId=${selectedUavId}` : ''}`}
                        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold whitespace-nowrap text-slate-600 hover:text-primary"
                    >
                        <Gamepad2 size={15} aria-hidden="true"/>
                        {t('opsMarketplace.orders.card.openSimulation')}
                    </Link>
                    <div className="flex flex-wrap items-center justify-end gap-2.5">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={!hasAssignmentChanged || !selectedUavId || assigning}
                            onClick={onAssign}
                            className="min-h-11 border-border bg-card text-xs whitespace-nowrap text-foreground hover:border-primary hover:text-primary"
                        >
                            <UserCheck size={14} className="mr-1.5 inline" aria-hidden="true"/>
                            {t('opsMarketplace.orders.card.assign')}
                        </Button>
                        <Button
                            type="button"
                            disabled={starting}
                            onClick={onStartSimulation}
                            className="min-h-11 text-xs whitespace-nowrap"
                        >
                            <PlaneTakeoff size={15} className="mr-1.5 inline" aria-hidden="true"/>
                            {t('opsMarketplace.orders.card.startSimulation')}
                        </Button>
                    </div>
                </div>
            )}

            {/* Tab Đang bay: Màn bay mô phỏng + Hoàn thành kèm tài liệu bàn giao */}
            {tab === 'IN_FLIGHT' && (
                <ProviderOrderInFlightSection
                    mission={mission}
                    uploading={uploading}
                    completing={completing}
                    uploadedNames={uploadedNames}
                    handoverNote={handoverNote}
                    handoverNoteError={handoverNoteError}
                    equipmentCondition={equipmentCondition}
                    onHandoverNoteChange={onHandoverNoteChange}
                    onEquipmentConditionChange={onEquipmentConditionChange}
                    onUploadDeliverable={onUploadDeliverable}
                    onComplete={onComplete}
                />
            )}

            {/* Tab Đã bàn giao */}
            {tab === 'DELIVERED' && mission.completionNote && (
                <div className="mt-3 rounded-control bg-[#fafafa] px-3.5 py-2.5 text-xs text-slate-700">
                    <strong>{t('opsMarketplace.orders.card.handoverNote')}:</strong> {mission.completionNote}
                </div>
            )}
        </article>
    );
}
