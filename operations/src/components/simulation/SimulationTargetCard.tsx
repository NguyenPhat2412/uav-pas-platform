'use client';

import React from 'react';
import {FastForward, Play} from 'lucide-react';
import {Alert, Button, Card, CardContent, CardHeader, OptionalMark, RequiredMark, Select} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';

export interface SimulationTargetCardProps {
    fleet: ReadonlyArray<{id: number; serialNumber: string; model: string}>;
    isLoadingUavs: boolean;
    uavId: number | null;
    onSelectUav: (id: number) => void;
    canViewMissions: boolean;
    missions: ReadonlyArray<{id: number; code: string; title: string}>;
    selectedMissionId: number | '';
    onSelectMission: (id: number | '') => void;
    onRehearseMission: () => void;
    canFly: boolean;
    busy: boolean;
}

/**
 * Sidebar target selector: picks the simulated aircraft from the fleet and optionally launches a one-click
 * rehearsal from an existing operational mission plan.
 */
export function SimulationTargetCard({
    fleet,
    isLoadingUavs,
    uavId,
    onSelectUav,
    canViewMissions,
    missions,
    selectedMissionId,
    onSelectMission,
    onRehearseMission,
    canFly,
    busy,
}: SimulationTargetCardProps) {
    const {t} = useI18n();

    return (
        <>
            <Card>
                <CardHeader className="flex-row items-center justify-between px-4 py-2.5">
                    <label
                        htmlFor="sim-uav"
                        className="text-xs font-semibold text-foreground"
                    >
                        UAV
                        <RequiredMark/>
                    </label>
                </CardHeader>
                <CardContent className="p-4">
                    <Select
                        id="sim-uav"
                        value={uavId ?? ''}
                        onChange={e => onSelectUav(Number(e.target.value))}
                        className="h-9 text-sm"
                    >
                        {fleet.map(u => (
                            <option key={u.id} value={u.id}>
                                {u.serialNumber} · {u.model}
                            </option>
                        ))}
                    </Select>
                    {!isLoadingUavs && !fleet.length && (
                        <Alert variant="warning" className="mt-3 px-3 py-2 text-xs">
                            {t('simulation.noUav')}
                        </Alert>
                    )}
                </CardContent>
            </Card>

            {canViewMissions && missions.length > 0 && (
                <Card>
                    <CardHeader className="flex-row items-center justify-between px-4 py-2.5">
                        <label
                            htmlFor="sim-mission-rehearse"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground"
                        >
                            <FastForward size={13} className="text-uav-blue" aria-hidden="true"/>
                            <span>
                                {t('simulation.rehearseTitle')}
                                <OptionalMark/>
                            </span>
                        </label>
                    </CardHeader>
                    <CardContent className="space-y-2.5 p-4">
                        <Select
                            id="sim-mission-rehearse"
                            value={selectedMissionId}
                            onChange={e => onSelectMission(e.target.value ? Number(e.target.value) : '')}
                            className="h-9 text-xs"
                        >
                            <option value="">{t('simulation.rehearseSelectPlaceholder')}</option>
                            {missions.map(m => (
                                <option key={m.id} value={m.id}>
                                    {m.code} · {m.title}
                                </option>
                            ))}
                        </Select>
                        <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            onClick={onRehearseMission}
                            disabled={!canFly || selectedMissionId === '' || busy}
                            leftIcon={<Play size={14} aria-hidden="true"/>}
                            className="w-full bg-uav-blue text-xs font-semibold hover:bg-uav-blue-hover"
                        >
                            {t('simulation.rehearseAction')}
                        </Button>
                    </CardContent>
                </Card>
            )}
        </>
    );
}
