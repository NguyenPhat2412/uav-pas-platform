'use client';

import {Circle as CircleIcon, Crosshair, Hexagon, MapPin, Trash2, Undo2} from 'lucide-react';
import {Alert, Badge, Button, Card, FormField, Input} from '@/components/ui';
import {cn} from '@/lib/utils';
import {useI18n} from '@/providers/I18nContext';
import {radiusLimits, type FlightPlanInput} from '@/types/flight-plan.types';
import type {PlannerTool} from '@/types/mission.types';

export interface LocationPickerToolbarProps {
    current: FlightPlanInput;
    tool: PlannerTool;
    locating: boolean;
    onLocate: () => void;
    onChooseTool: (next: PlannerTool) => void;
    onUndoVertex: () => void;
    onClearArea: () => void;
    onRadiusChange: (radiusMeters: number) => void;
}

export function LocationPickerToolbar({
    current,
    tool,
    locating,
    onLocate,
    onChooseTool,
    onUndoVertex,
    onClearArea,
    onRadiusChange,
}: LocationPickerToolbarProps) {
    const {t} = useI18n();
    const tools: { id: PlannerTool; icon: typeof MapPin; label: string }[] = [
        {id: 'takeoff', icon: MapPin, label: t('planner.tool.takeoff')},
        {id: 'POLYGON', icon: Hexagon, label: t('planner.tool.polygon')},
        {id: 'CIRCLE', icon: CircleIcon, label: t('planner.tool.circle')},
    ];

    return (
        <>
            <div className="flex flex-wrap items-center gap-2">
                <div
                    className="inline-flex overflow-hidden rounded-control border border-border bg-card"
                    role="radiogroup"
                    aria-label={t('planner.toolLabel')}
                    onKeyDown={e => {
                        const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
                        if (!step) return;
                        const idx = tools.findIndex(item => item.id === tool);
                        const nextIdx = (Math.max(0, idx) + step + tools.length) % tools.length;
                        e.preventDefault();
                        onChooseTool(tools[nextIdx].id);
                        e.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="radio"]')[nextIdx]?.focus();
                    }}
                >
                    {tools.map(({id, icon: Icon, label}) => (
                        <Button
                            key={id}
                            type="button"
                            role="radio"
                            aria-checked={tool === id}
                            tabIndex={tool === id ? 0 : -1}
                            variant={tool === id ? 'primary' : 'ghost'}
                            size="sm"
                            leftIcon={<Icon size={14} aria-hidden="true"/>}
                            onClick={() => onChooseTool(id)}
                            className={cn(
                                'rounded-none px-3 text-xs font-semibold',
                                tool !== id && 'text-slate-600 hover:bg-slate-50',
                            )}
                        >
                            {label}
                        </Button>
                    ))}
                </div>

                {tool === 'POLYGON' && current.areaType === 'POLYGON' && current.vertices.length > 0 && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        leftIcon={<Undo2 size={14} aria-hidden="true"/>}
                        onClick={onUndoVertex}
                        className="border-border bg-card px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                        {t('planner.undo')}
                    </Button>
                )}

                {current.areaType !== 'POINT' && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        leftIcon={<Trash2 size={14} aria-hidden="true"/>}
                        onClick={onClearArea}
                        className="border-border bg-card px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                        {t('planner.clearArea')}
                    </Button>
                )}

                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    leftIcon={<Crosshair size={14} aria-hidden="true"/>}
                    onClick={onLocate}
                    disabled={locating}
                    className="ml-auto h-8 px-2 text-xs font-semibold text-primary hover:bg-uav-red-light"
                >
                    {locating ? t('map.locating') : t('planner.takeoffHere')}
                </Button>
            </div>

            {tool === 'CIRCLE' && (
                <FormField
                    id="planner-radius"
                    label={t('planner.radius')}
                    className="sm:flex-row sm:items-center sm:gap-3"
                    labelClassName="shrink-0 text-slate-600"
                >
                    <div className="flex flex-1 items-center gap-3">
                        <div className="flex-1">
                            <Input
                                id="planner-radius"
                                type="range"
                                min={radiusLimits.min}
                                max={radiusLimits.max}
                                step={50}
                                value={current.radiusMeters ?? 300}
                                onChange={e => onRadiusChange(Number(e.target.value))}
                                className="h-2 border-0 bg-transparent px-0 accent-primary focus:outline-none"
                            />
                        </div>
                        <span className="w-16 text-right text-xs font-semibold tabular-nums text-foreground">
                            {current.radiusMeters ?? 300} m
                        </span>
                    </div>
                </FormField>
            )}
        </>
    );
}

export interface LocationPickerSummaryProps {
    activeZoneCount: number;
    areaSquareMeters: number | null;
    perimeterMeters: number | null;
    locateError: '' | 'unsupported' | 'failed';
}

export function LocationPickerSummary({
    activeZoneCount,
    areaSquareMeters,
    perimeterMeters,
    locateError,
}: LocationPickerSummaryProps) {
    const {t, formatNumber} = useI18n();
    const hasMetrics = areaSquareMeters != null || perimeterMeters != null;

    return (
        <>
            {hasMetrics && (
                <div className="flex flex-wrap items-center gap-3 rounded-control border border-border bg-slate-50/70 px-3 py-2 text-xs tabular-nums">
                    {areaSquareMeters != null && (
                        <span>
                            <span className="text-slate-500">{t('planner.area')}: </span>
                            <strong className="font-semibold text-foreground">
                                {formatNumber(Math.round(areaSquareMeters))} m² ({formatNumber(Math.round(areaSquareMeters / 100) / 100)} ha)
                            </strong>
                        </span>
                    )}
                    {perimeterMeters != null && (
                        <span>
                            <span className="text-slate-500">{t('planner.perimeter')}: </span>
                            <strong className="font-semibold text-foreground">
                                {formatNumber(Math.round(perimeterMeters))} m
                            </strong>
                        </span>
                    )}
                </div>
            )}

            {activeZoneCount > 0 && (
                <Card
                    variant="surface"
                    className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-border bg-slate-50/70 px-3 py-2 text-xs text-slate-600"
                    aria-label={t('airspace.legend.label')}
                >
                    <Badge variant="error" size="sm" className="font-medium normal-case tracking-normal">
                        <span className="h-2 w-2 rounded-badge border border-red-700 bg-red-600/30" aria-hidden="true"/>
                        {t('airspace.zoneType.PROHIBITED')}
                    </Badge>
                    <Badge variant="warning" size="sm" className="font-medium normal-case tracking-normal">
                        <span className="h-2 w-2 rounded-badge border border-amber-600 bg-amber-500/30" aria-hidden="true"/>
                        {t('airspace.zoneType.RESTRICTED')}
                    </Badge>
                    <Badge variant="outline" size="sm" className="border-slate-300 bg-slate-100 font-medium normal-case tracking-normal text-slate-700">
                        <span className="h-2 w-2 rounded-badge border border-slate-500 bg-slate-400/30" aria-hidden="true"/>
                        {t('airspace.zoneType.WARNING')}
                    </Badge>
                </Card>
            )}

            {locateError && (
                <Alert variant="error" className="px-3 py-2 text-xs">
                    {t(locateError === 'unsupported' ? 'map.unsupported' : 'map.locateFailed')}
                </Alert>
            )}
        </>
    );
}
