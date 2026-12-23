'use client';

import type {ReactNode, RefObject} from 'react';
import Link from 'next/link';
import {ArrowLeft, CheckCircle2, Info, Play, Radio} from 'lucide-react';
import {MissionMonitoring} from '@/components/mission/customer/MissionMonitoring';
import {MissionRequestDetails} from '@/components/mission/MissionRequestDetails';
import {Alert, Button, Card, CardContent, CardFooter, CardHeader, CardTitle, StatusBadge} from '@/components/ui';
import {sanitizeEntityName} from '@/forms/marketplace-forms';
import type {useMissionWorkflow} from '@/hooks/useMissionWorkflow';
import {displayLabel, formatDate, missionHint} from '@/lib/presentation';
import {useI18n} from '@/providers/I18nContext';
import type {Mission, MissionConfirmationKind, MissionDetailSection} from '@/types/mission.types';
import type {missionControls} from '@/utils/presentation';

// A closed order no longer waits for a fleet, so it gets no dispatch badge.
const CLOSED_STATUSES = new Set(['CANCELLED', 'REJECTED', 'FAILED', 'COMPLETED']);

export interface OperationsMissionOverviewSectionProps {
    mission: Mission;
    missions: ReturnType<typeof useMissionWorkflow>;
    backHref: string;
    controls: ReturnType<typeof missionControls>;
    disabled: boolean;
    busy: boolean;
    uploading: boolean;
    stale: boolean;
    errorText: string;
    mutationErrorRef: RefObject<HTMLDivElement | null>;
    sectionErrors: MissionDetailSection[];
    canRehearse: boolean;
    rehearsing: boolean;
    weatherSlot?: ReactNode;
    confirmSlot?: ReactNode;
    /** When true, hides legacy anchor pills and map block so the 3-step wizard renders them in Step 1. */
    steppedMode?: boolean;
    onAction: (run: () => Promise<Mission>) => Promise<void>;
    onOpenConfirmation: (kind: MissionConfirmationKind) => void;
    onRehearse: () => void;
    onReloadStale: () => void;
    onRetrySections: () => void;
}

export function OperationsMissionOverviewSection({
    mission,
    missions,
    backHref,
    controls,
    disabled,
    busy,
    uploading,
    stale,
    errorText,
    mutationErrorRef,
    sectionErrors,
    canRehearse,
    rehearsing,
    weatherSlot,
    confirmSlot,
    steppedMode = false,
    onAction,
    onOpenConfirmation,
    onRehearse,
    onReloadStale,
    onRetrySections,
}: OperationsMissionOverviewSectionProps) {
    const {t} = useI18n();
    const showMap = Boolean(mission.flightPlan || (mission.latitude != null && mission.longitude != null));
    const showPreflightNav = !['DRAFT', 'PENDING_CONFIRMATION', 'CANCELLED', 'REJECTED'].includes(mission.status);
    const awaitingAcceptance = ['CONFIRMED', 'RESOURCE_RESERVED', 'READY'].includes(mission.status) && !mission.operatorAccepted;
    const navPillClass =
        'inline-flex min-h-[2rem] items-center rounded-control border border-border-input bg-card px-[0.75rem] py-[0.25rem] text-[0.75rem] font-semibold text-muted transition-colors hover:bg-slate-50 hover:text-foreground';

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                    href={backHref}
                    className="inline-flex min-h-[2rem] w-fit items-center gap-[0.375rem] text-[0.8125rem] font-semibold text-foreground hover:underline"
                >
                    <ArrowLeft size={15} aria-hidden="true" />
                    {t('opsMissions.detail.backToList')}
                </Link>
                {awaitingAcceptance && (
                    <span
                        role="status"
                        title={t('opsMissions.detail.awaitingAcceptance.body')}
                        className="inline-flex items-center gap-1.5 rounded-badge border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted"
                    >
                        <Info size={13} className="shrink-0 text-slate-500" aria-hidden="true" />
                        <span>{t('opsMissions.detail.awaitingAcceptance.title')}</span>
                    </span>
                )}
            </div>

            <Card className="min-w-0" id="overview" role="region" aria-labelledby="mission-title">
                <CardContent className="p-[1.25rem]">
                    <div className="flex flex-col-reverse items-start justify-between gap-[0.75rem] md:flex-row md:gap-[1rem]">
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-[0.5rem]">
                                <p className="m-0 text-[0.75rem] font-semibold tracking-wide text-muted">{mission.code}</p>
                                {mission.providerDisplayName ? (
                                    <span className="rounded-badge border border-border bg-slate-100 px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold text-foreground">
                                        {t('opsMarketplace.orders.sourcePlatformFleet', {name: sanitizeEntityName(mission.providerDisplayName)})}
                                    </span>
                                ) : mission.providerResponseStatus && mission.providerResponseStatus !== 'NOT_APPLICABLE' ? (CLOSED_STATUSES.has(mission.status) ? null : (
                                    <span className="rounded-badge bg-amber-50 px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-semibold text-warning">
                                        {t('opsMarketplace.orders.sourcePlatformPending')}
                                    </span>
                                )) : (
                                    <span className="rounded-badge bg-slate-100 px-[0.5rem] py-[0.125rem] text-[0.6875rem] font-medium text-muted">
                                        {t('opsMarketplace.orders.sourceInternal')}
                                    </span>
                                )}
                            </div>
                            <h1
                                id="mission-title"
                                className="my-[0.375rem] break-words text-base font-semibold leading-snug tracking-tight text-foreground sm:text-lg"
                            >
                                {sanitizeEntityName(mission.title)}
                            </h1>
                            <p className="m-0 text-[0.8125rem] leading-relaxed text-muted">{sanitizeEntityName(mission.locationName)}</p>
                        </div>
                        <StatusBadge status={mission.status} />
                    </div>

                    <dl className="m-0 mt-[1rem] grid grid-cols-2 gap-[0.875rem] md:grid-cols-4">
                        <OverviewFact label={t('opsMissions.detail.facts.type')} value={displayLabel(mission.missionType)} />
                        <OverviewFact label={t('opsMissions.detail.facts.start')} value={formatDate(mission.startTime)} />
                        <OverviewFact label={t('opsMissions.detail.facts.end')} value={formatDate(mission.expectedEndTime)} />
                        <OverviewFact label={t('opsMissions.detail.facts.priority')} value={displayLabel(mission.priority)} />
                    </dl>

                    {!steppedMode && mission.description && (
                        <p className="m-0 mt-[0.875rem] text-[0.8125rem] leading-relaxed text-muted">{mission.description}</p>
                    )}

                    {!steppedMode && <MissionRequestDetails mission={mission} />}
                </CardContent>

                {weatherSlot}

                <CardFooter className="flex-col items-stretch justify-between gap-[0.75rem] bg-[#fafafa] px-[1.25rem] py-[0.75rem] md:flex-row md:items-center">
                    <p className="m-0 max-w-[70ch] text-sm text-muted">{missionHint(mission.status)}</p>
                    <div className="flex w-full flex-wrap items-center gap-2.5 md:w-auto">
                        {controls.submit && (
                            <Button disabled={disabled} onClick={() => void onAction(() => missions.submit(mission.id))}>
                                {t('opsMissions.detail.actions.submit')}
                            </Button>
                        )}
                        {controls.confirm && (
                            <Button disabled={disabled} onClick={() => void onAction(() => missions.confirm(mission.id))}>
                                {t('opsMissions.detail.actions.confirm')}
                            </Button>
                        )}
                        {controls.ready && (
                            <Button disabled={disabled} onClick={() => void onAction(() => missions.ready(mission.id))}>
                                {t('opsMissions.detail.actions.ready')}
                            </Button>
                        )}
                        {controls.accept && (
                            <Button disabled={disabled} onClick={() => void onAction(() => missions.accept(mission.id, mission.version))}>
                                {t('opsMissions.detail.actions.accept')}
                            </Button>
                        )}
                        {controls.start && (
                            <Button disabled={disabled} leftIcon={<Play size={16} />} onClick={() => void onAction(() => missions.start(mission.id))}>
                                {t('opsMissions.detail.actions.start')}
                            </Button>
                        )}
                        {controls.complete && (
                            <Button disabled={disabled} leftIcon={<CheckCircle2 size={16} />} onClick={() => onOpenConfirmation('complete')}>
                                {t('opsMissions.detail.actions.complete')}
                            </Button>
                        )}
                        {controls.fail && (
                            <Button disabled={disabled} variant="danger" onClick={() => onOpenConfirmation('fail')}>
                                {t('opsMissions.detail.actions.fail')}
                            </Button>
                        )}
                        {controls.forceFail && (
                            <Button disabled={disabled} variant="danger" onClick={() => onOpenConfirmation('forceFail')}>
                                {t('opsMissions.detail.actions.forceFail')}
                            </Button>
                        )}
                        {controls.conflict && (
                            <Button disabled={disabled} variant="outline" onClick={() => onOpenConfirmation('conflict')}>
                                {t('opsMissions.detail.actions.conflict')}
                            </Button>
                        )}
                        {controls.reject && (
                            <Button disabled={disabled} variant="outline" onClick={() => onOpenConfirmation('reject')}>
                                {t('opsMissions.detail.actions.reject')}
                            </Button>
                        )}
                        {controls.cancel && (
                            <Button disabled={disabled} variant="outline" onClick={() => onOpenConfirmation('cancel')}>
                                {t('opsMissions.detail.actions.cancel')}
                            </Button>
                        )}
                        {canRehearse && (
                            <Button disabled={disabled || rehearsing} variant="outline" leftIcon={<Radio size={16} />} onClick={onRehearse}>
                                {t('simulation.rehearseAction')}
                            </Button>
                        )}
                        {busy && (
                            <span role="status" className="text-sm text-muted">
                                {t('opsMissions.detail.actions.processing')}
                            </span>
                        )}
                    </div>
                </CardFooter>
            </Card>

            {confirmSlot}

            {errorText && (
                <div ref={mutationErrorRef} role="alert" tabIndex={-1}>
                    <Alert role="presentation" variant="error">{errorText}</Alert>
                </div>
            )}

            {stale && (
                <Button variant="outline" disabled={busy || uploading} onClick={onReloadStale}>
                    {t('opsMissions.detail.reloadStatus')}
                </Button>
            )}

            {sectionErrors.length > 0 && (
                <Alert variant="warning">
                    {t('opsMissions.detail.sectionsFailed', {
                        sections: sectionErrors.map(name => t(`opsMissions.detail.sections.${name}`)).join(', '),
                    })}{' '}
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="inline-flex h-auto p-0 font-semibold text-amber-950 underline hover:bg-transparent"
                        disabled={busy || uploading}
                        onClick={onRetrySections}
                    >
                        {t('opsMissions.detail.retry')}
                    </Button>
                </Alert>
            )}

            {!steppedMode && (
                <nav className="flex flex-wrap gap-2" aria-label={t('opsMissions.detail.nav.label')}>
                    {showMap && <a className={navPillClass} href="#flight-map">{t('missionMonitor.mapTitle')}</a>}
                    {showPreflightNav && <a className={navPillClass} href="#preflight">{t('capabilities.preflight.title')}</a>}
                    <a className={navPillClass} href="#permit">{t('permit.title')}</a>
                    <a className={navPillClass} href="#resources">{t('opsMissions.detail.nav.resources')}</a>
                    <a className={navPillClass} href="#media">{t('opsMissions.detail.nav.media')}</a>
                    <a className={navPillClass} href="#timeline">{t('opsMissions.detail.nav.timeline')}</a>
                </nav>
            )}

            {!steppedMode && showMap && (
                <Card className="min-w-0" id="flight-map">
                    <CardHeader>
                        <CardTitle>{t('missionMonitor.mapTitle')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <MissionMonitoring mission={mission} />
                    </CardContent>
                </Card>
            )}
        </>
    );
}

function OverviewFact({label, value}: {label: string; value: string}) {
    return (
        <div>
            <dt className="mb-1 text-xs text-muted">{label}</dt>
            <dd className="m-0 break-words text-sm font-semibold text-foreground">{value}</dd>
        </div>
    );
}
