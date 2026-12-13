'use client';

import React from 'react';
import {Compass, Radio} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';
import {cn} from '@/lib/utils';
import type {Basemap} from '@/types';

interface MapLayerToolbarProps {
    basemap?: Basemap;
    onBasemapChange?: (next: Basemap) => void;
    onResetView?: () => void;
    showStationRadius?: boolean;
    onToggleStationRadius?: () => void;
    variant?: 'overlay' | 'inline';
    className?: string;
}

const control = 'inline-flex h-8 items-center gap-1.5 rounded-control border px-2.5 text-xs font-semibold transition-colors';

/** Compact map actions: optional station-range toggle and reset view (no basemap clutter). */
export function MapLayerToolbar({
    onResetView,
    showStationRadius,
    onToggleStationRadius,
    variant = 'inline',
    className,
}: MapLayerToolbarProps) {
    const {t} = useI18n();

    if (!onToggleStationRadius && !onResetView) return null;

    return (
        <div
            className={cn(
                'flex items-center gap-1.5 text-xs',
                variant === 'overlay' && 'absolute right-3 top-3 z-[400] rounded-overlay border border-slate-200 bg-white/95 p-1.5 shadow-sm backdrop-blur-sm',
                className,
            )}
            role="toolbar"
            aria-label={t('planner.toolLabel')}
        >
            {onToggleStationRadius && (
                <button
                    type="button"
                    aria-pressed={!!showStationRadius}
                    onClick={onToggleStationRadius}
                    title={t('planner.controls.stationRadius')}
                    className={cn(control, showStationRadius
                        ? 'border-uav-blue bg-uav-blue-light text-uav-blue'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50')}
                >
                    <Radio size={13} aria-hidden="true"/>
                    <span className="hidden sm:inline">{t('planner.controls.stationRadius')}</span>
                </button>
            )}

            {onResetView && (
                <button
                    type="button"
                    onClick={onResetView}
                    title={t('planner.controls.resetView')}
                    aria-label={t('planner.controls.resetView')}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground"
                >
                    <Compass size={14} aria-hidden="true"/>
                </button>
            )}
        </div>
    );
}
