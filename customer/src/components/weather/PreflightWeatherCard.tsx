'use client';

import {useId, type ReactNode} from 'react';
import {Check, ChevronDown, Clock3, Droplets, Eye, Thermometer, Wind} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';
import {cn} from '@/lib/utils';
import {CLEARANCE_TONE, compassPoint} from '@/utils/clearance';
import {conditionOf, isDaytime} from '@/utils/conditions';
import {isHistoricalWeatherTime} from '@/utils/flight-window';
import {WeatherIcon} from '@/components/weather/WeatherIcon';
import {SystemTable, SystemTableBody, SystemTableRow, SystemTableTd} from '@/components/ui';
import type {FlightClearanceLevel, WeatherAssessment} from '@/types/weather.types';

interface PreflightWeatherCardProps {
    assessment?: WeatherAssessment | null;
    isPending?: boolean;
    isError?: boolean;
    /** Shown when no location is known yet (e.g. before a point is picked on the map). */
    emptyMessage?: string;
    /** When given, each recommended window gets a button that applies its start time (local ISO). */
    onSelectWindow?: (startTime: string) => void;
    /** Removes outer panel chrome when rendered inside an existing card. */
    embedded?: boolean;
    className?: string;
}

export function ClearanceBadge({clearance, className}: { clearance: FlightClearanceLevel; className?: string }) {
    const {t} = useI18n();
    return (
        <span className={cn('inline-flex items-center whitespace-nowrap rounded-badge border px-2 py-0.5 text-xs font-bold', CLEARANCE_TONE[clearance], className)}>
            {t(`weather.preflight.clearance.${clearance}`)}
        </span>
    );
}

/**
 * Compact, plain-language flight weather card: instant GO / CAUTION / NO-GO verdict,
 * 4 essential flight metrics, collapsible technical details, and compact window table.
 */
export function PreflightWeatherCard({assessment, isPending, isError, emptyMessage, onSelectWindow, embedded = false, className}: PreflightWeatherCardProps) {
    const {t, formatNumber, formatDate} = useI18n();
    const num = (value: number | null | undefined, digits = 1) =>
        value == null ? '—' : formatNumber(value, {maximumFractionDigits: digits});
    const time = (value: string) => formatDate(value, {dateStyle: 'short', timeStyle: 'short'});
    const data = assessment ?? null;
    const titleId = useId();
    const timeKey = data?.forecast
        ? 'weather.preflight.forecastAt'
        : isHistoricalWeatherTime(data?.evaluatedTime)
            ? 'weather.preflight.historicalAt'
            : 'weather.preflight.currentAt';

    return (
        <section className={cn('min-w-0 overflow-hidden', embedded ? 'border-t border-border bg-card' : 'rounded-panel border border-border bg-card', className)} aria-labelledby={titleId}>
            <header className="flex items-center justify-between gap-3 border-b border-border bg-[#fafafa] px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                    {data && (
                        <WeatherIcon condition={conditionOf(data.weatherCode)} night={!isDaytime(data.evaluatedTime)} size={28} animated={false}/>
                    )}
                    <div className="min-w-0">
                        <h2 id={titleId} className="m-0 truncate text-sm font-bold text-foreground">
                            {t('weather.preflight.title')}
                        </h2>
                        {data && (
                            <p className="m-0 truncate text-[0.6875rem] text-muted tabular-nums">
                                {t(timeKey, {time: time(data.evaluatedTime)})}
                            </p>
                        )}
                    </div>
                </div>
                {data && (
                    <div className="flex shrink-0 items-center gap-2">
                        <ClearanceBadge clearance={data.clearance}/>
                        {data.clearance !== 'UNAVAILABLE' && (
                            <span className="text-xs font-bold tabular-nums text-slate-700">
                                {t('weather.preflight.score', {score: data.safetyScore})}
                            </span>
                        )}
                    </div>
                )}
            </header>

            <div className="space-y-3 p-4">
                {!data ? (
                    <p className="m-0 text-sm text-muted" role="status">
                        {isPending ? t('common.loading') : isError ? t('weather.preflight.loadError') : emptyMessage ?? t('weather.preflight.noLocation')}
                    </p>
                ) : data.clearance === 'UNAVAILABLE' ? (
                    <p className="m-0 text-sm text-slate-600">
                        {data.reasonCodes.map(code => t(`weather.preflight.reasons.${code}`)).join(' ')}
                    </p>
                ) : (
                    <>
                        {data.reasonCodes.length > 0 && (
                            <ul className="m-0 grid list-none gap-1.5 p-0" aria-label={t('weather.preflight.reasonsLabel')}>
                                {data.reasonCodes.map(code => (
                                    <li key={code} className={cn('rounded-control px-3 py-1.5 text-xs font-medium',
                                        CLEARANCE_TONE[NO_GO_REASONS.has(code) ? 'NO_GO' : 'CAUTION'].replace(/border-\S+/, ''))}>
                                        {t(`weather.preflight.reasons.${code}`)}
                                    </li>
                                ))}
                            </ul>
                        )}

                        <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <MetricTile
                                icon={<Wind size={14}/>}
                                label={t('weather.preflight.windFlight')}
                                value={`${num(data.windSpeed80mMs)} m/s`}
                                sub={t('weather.preflight.limit', {limit: num(data.effectiveMaxWindMs)})}
                                warn={(data.windSpeed80mMs ?? 0) > data.effectiveMaxWindMs}
                            />
                            <MetricTile
                                icon={<Droplets size={14}/>}
                                label={t('weather.preflight.rain')}
                                value={`${num(data.precipitationProbabilityPct, 0)}%`}
                                sub={`${num(data.precipitationMm)} mm`}
                                warn={(data.precipitationMm ?? 0) > 0.5}
                            />
                            <MetricTile
                                icon={<Eye size={14}/>}
                                label={t('weather.preflight.visibility')}
                                value={data.visibilityMeters == null ? '—' : `${num(data.visibilityMeters / 1000)} km`}
                            />
                            <MetricTile
                                icon={<Thermometer size={14}/>}
                                label={t('weather.preflight.temperature')}
                                value={`${num(data.temperatureC)}°C`}
                                sub={`${num(data.humidityPct, 0)}%`}
                            />
                        </dl>

                        <details className="rounded-control bg-[#fafafa] px-3 py-2 text-xs">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold text-slate-600">
                                <span className="truncate tabular-nums">
                                    {t('weather.preflight.gusts')} {num(data.windGustsMs)} m/s · {data.windDirectionDeg == null ? '—' : compassPoint(data.windDirectionDeg)} · {t('weather.preflight.battery')} ×{formatNumber(data.batteryDrainMultiplier, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                                </span>
                                <ChevronDown size={14} className="shrink-0 text-slate-400" aria-hidden="true"/>
                            </summary>
                            <dl className="m-0 mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border/70 pt-2 sm:grid-cols-3">
                                <DetailRow label={t('weather.preflight.wind10m')} value={`${num(data.windSpeed10mMs)} m/s`}/>
                                <DetailRow label={t('weather.preflight.gusts')} value={`${num(data.windGustsMs)} m/s`}/>
                                <DetailRow label={t('weather.preflight.direction')} value={data.windDirectionDeg == null ? '—' : `${compassPoint(data.windDirectionDeg)} · ${num(data.windDirectionDeg, 0)}°`}/>
                                <DetailRow label={t('weather.preflight.kp')} value={num(data.kpIndex)}/>
                                <DetailRow label={t('weather.preflight.battery')} value={`×${formatNumber(data.batteryDrainMultiplier, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`}/>
                            </dl>
                        </details>

                        <div className="space-y-1.5 border-t border-border/70 pt-3">
                            <h3 className="m-0 inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                <Clock3 size={13} aria-hidden="true"/>{t('weather.preflight.windows')}
                            </h3>
                            <SystemTable
                                borderless
                                label={t('weather.preflight.windows')}
                                maxHeightClass="max-h-[10.5rem]"
                                isEmpty={data.recommendedWindows.length === 0}
                                empty={<p className="m-0 text-xs text-muted">{t('weather.preflight.noWindows')}</p>}
                            >
                                <SystemTableBody>
                                    {data.recommendedWindows.map(win => (
                                        <SystemTableRow key={win.startTime}>
                                            <SystemTableTd className="whitespace-nowrap px-2.5 py-1.5 font-semibold tabular-nums text-foreground">
                                                {time(win.startTime)}
                                            </SystemTableTd>
                                            <SystemTableTd className="px-2 py-1.5">
                                                <ClearanceBadge clearance={win.clearance}/>
                                            </SystemTableTd>
                                            <SystemTableTd className="whitespace-nowrap px-2 py-1.5 tabular-nums text-muted">
                                                {t('weather.preflight.windowWind', {wind: num(win.windSpeed80mMs)})}
                                            </SystemTableTd>
                                            <SystemTableTd align="right" className="whitespace-nowrap px-2 py-1.5 font-semibold tabular-nums text-slate-700">
                                                {t('weather.preflight.score', {score: win.safetyScore})}
                                            </SystemTableTd>
                                            {onSelectWindow && (
                                                <SystemTableTd align="right" className="w-9 px-2 py-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => onSelectWindow(win.startTime)}
                                                        title={t('weather.preflight.useWindow')}
                                                        aria-label={t('weather.preflight.useWindow')}
                                                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-control border-0 bg-slate-900/[0.04] text-slate-600 transition-colors hover:bg-primary hover:text-white"
                                                    >
                                                        <Check size={13} aria-hidden="true"/>
                                                    </button>
                                                </SystemTableTd>
                                            )}
                                        </SystemTableRow>
                                    ))}
                                </SystemTableBody>
                            </SystemTable>
                        </div>
                    </>
                )}
            </div>
        </section>
    );
}

const NO_GO_REASONS = new Set(['WIND_LIMIT_EXCEEDED', 'WIND_GUST_EXCEEDED', 'PRECIPITATION_UNSAFE', 'VISIBILITY_TOO_LOW', 'GEOMAGNETIC_STORM']);

function MetricTile({icon, label, value, sub, warn}: { icon: ReactNode; label: string; value: string; sub?: string; warn?: boolean }) {
    return (
        <div className={cn('rounded-control px-2.5 py-2', warn ? 'bg-red-50/70' : 'bg-[#fafafa]')}>
            <dt className="inline-flex items-center gap-1 text-[0.6875rem] font-medium text-muted">
                <span aria-hidden="true">{icon}</span>{label}
            </dt>
            <dd className={cn('m-0 mt-0.5 text-sm font-bold tabular-nums', warn ? 'text-danger' : 'text-foreground')}>{value}</dd>
            {sub && <dd className="m-0 truncate text-[0.6562rem] tabular-nums text-muted">{sub}</dd>}
        </div>
    );
}

function DetailRow({label, value}: { label: string; value: string }) {
    return (
        <div className="min-w-0">
            <dt className="text-[0.6562rem] text-muted">{label}</dt>
            <dd className="m-0 font-semibold tabular-nums text-slate-800">{value}</dd>
        </div>
    );
}
