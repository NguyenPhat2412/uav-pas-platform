'use client';

import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {AlertTriangle, ArrowUp, Ban, ChevronLeft, ChevronRight, Eye, HelpCircle, MapPin, PlaneTakeoff, Umbrella, Wind} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';
import {useMapConfig} from '@/lib/map-config';
import {cn} from '@/lib/utils';
import {useForecastTimeline} from '@/hooks/useWeather';
import {WeatherIcon} from '@/components/weather/WeatherIcon';
import {
    WEATHER_MAX_DAY_OFFSET,
    WEATHER_MIN_DAY_OFFSET,
    clampDayOffset,
    dateAtDayOffset,
    weatherTimelineForDay,
} from '@/utils/flight-window';
import {CLEARANCE_TONE} from '@/utils/clearance';
import {conditionOf, isDaytime, rainLevel, visibilityLevel, windLevel, type Level} from '@/utils/conditions';
import type {FlightClearanceLevel} from '@/types/weather.types';

const QUICK_DAYS = [
    {offset: -1, key: 'yesterday'},
    {offset: 0, key: 'today'},
    {offset: 1, key: 'tomorrowDay'},
] as const;

// Verdict colours come from CLEARANCE_TONE so the home widget matches every other weather view.
const VERDICT: Record<FlightClearanceLevel, { icon: ReactNode; tone: string }> = {
    GO: {icon: <PlaneTakeoff size={15}/>, tone: CLEARANCE_TONE.GO},
    CAUTION: {icon: <AlertTriangle size={15}/>, tone: CLEARANCE_TONE.CAUTION},
    NO_GO: {icon: <Ban size={15}/>, tone: CLEARANCE_TONE.NO_GO},
    UNAVAILABLE: {icon: <HelpCircle size={15}/>, tone: CLEARANCE_TONE.UNAVAILABLE},
};
const LEVEL_TONE: Record<Level, string> = {good: 'text-foreground', fair: 'text-amber-800', poor: 'text-danger'};

/** Icon plus one or two words; the caption (Gió, Mưa, Tầm nhìn) lives in the tooltip and accessible name. */
function Fact({icon, label, value, level}: { icon: ReactNode; label: string; value: string; level: Level | null }) {
    const tone = level ? LEVEL_TONE[level] : 'text-muted';
    return (
        <div className="flex min-w-0 items-center gap-2" title={label} aria-label={`${label}: ${value}`}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-[#fafafa] text-slate-600" aria-hidden="true">
                {icon}
            </span>
            <span aria-hidden="true" className={cn('line-clamp-2 break-words text-xs font-semibold leading-tight', tone)}>
                {value}
            </span>
        </div>
    );
}

/**
 * Multi-day weather card for portal home pages: supports stepping -7..+14 days (Hôm trước / Hôm nay / Ngày mai)
 * and clicking any hour tile in the 4-slot strip to inspect take-off safety right from the dashboard.
 */
export function HomeWeatherWidget({detailsHref, className}: { detailsHref: string; className?: string }) {
    const {t, formatDate} = useI18n();
    const {config} = useMapConfig();
    const [baseDate] = useState(() => new Date());
    const [dayOffset, setDayOffset] = useState(0);
    const [selectedSlot, setSelectedSlot] = useState<string | undefined>(undefined);

    const times = weatherTimelineForDay(dayOffset, baseDate, selectedSlot);
    const point = {lat: Math.round(config.defaultCenter[0] * 1e4) / 1e4, lng: Math.round(config.defaultCenter[1] * 1e4) / 1e4};
    const results = useForecastTimeline(point, times);
    const headline = results[0];
    const data = headline.data;
    const hour = (value: string) => formatDate(value, {hour: '2-digit', minute: '2-digit'});
    const degrees = (value: number | null | undefined) => value == null ? '—' : `${Math.round(value)}°`;

    const wind = data ? windLevel(data.windSpeed80mMs ?? data.windSpeed10mMs, data.effectiveMaxWindMs) : null;
    const rain = data ? rainLevel(data.precipitationProbabilityPct, data.precipitationMm) : null;
    const sight = data ? visibilityLevel(data.visibilityMeters) : null;
    const verdict = data ? VERDICT[data.clearance] : null;
    const condition = data ? conditionOf(data.weatherCode) : 'unknown';
    const night = data ? !isDaytime(data.evaluatedTime) : false;

    const selectedDate = dateAtDayOffset(dayOffset, baseDate);
    const titleText = dayOffset === 0
        ? t('weather.home.title')
        : dayOffset === -1
            ? t('weather.home.titleYesterday')
            : dayOffset === 1
                ? t('weather.home.titleTomorrow')
                : t('weather.home.titleDate', {date: formatDate(selectedDate, {weekday: 'short', day: '2-digit', month: '2-digit'})});

    const pickDay = (next: number) => {
        setDayOffset(clampDayOffset(next));
        setSelectedSlot(undefined);
    };

    const navBtn = 'inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-control text-slate-600 transition-colors hover:bg-slate-900/[0.06] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35';

    return (
        <section className={cn('overflow-hidden rounded-panel border border-border bg-card', className)} aria-labelledby="home-weather-title">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[#fafafa] px-4 py-2.5">
                <h2 id="home-weather-title" className="m-0 inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                    {titleText}
                    <MapPin size={14} className="text-muted" aria-label={t('weather.workspace.presets.home')}>
                        <title>{t('weather.workspace.presets.home')}</title>
                    </MapPin>
                </h2>

                <div className="flex items-center gap-1.5">
                    <div
                        role="group"
                        aria-label={t('weather.workspace.day')}
                        className="inline-flex items-center gap-0.5 rounded-control bg-slate-900/[0.04] p-0.5"
                    >
                        <button type="button" className={navBtn} disabled={dayOffset <= WEATHER_MIN_DAY_OFFSET}
                                onClick={() => pickDay(dayOffset - 1)} aria-label={t('weather.workspace.prevDay')} title={t('weather.workspace.prevDay')}>
                            <ChevronLeft size={15}/>
                        </button>
                        {QUICK_DAYS.map(item => {
                            const active = dayOffset === item.offset;
                            return (
                                <button key={item.key} type="button" aria-pressed={active} onClick={() => pickDay(item.offset)}
                                        className={cn('cursor-pointer rounded-control px-2 py-1 text-xs font-semibold transition-colors',
                                            active
                                                ? 'bg-slate-900 text-white'
                                                : 'text-slate-600 hover:bg-slate-900/[0.05] hover:text-foreground')}>
                                    {t(`weather.workspace.${item.key}`)}
                                </button>
                            );
                        })}
                        <button type="button" className={navBtn} disabled={dayOffset >= WEATHER_MAX_DAY_OFFSET}
                                onClick={() => pickDay(dayOffset + 1)} aria-label={t('weather.workspace.nextDay')} title={t('weather.workspace.nextDay')}>
                            <ChevronRight size={15}/>
                        </button>
                    </div>

                    <Link href={detailsHref} aria-label={t('weather.home.details')} title={t('weather.home.details')}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-control text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground">
                        <ChevronRight size={17}/>
                    </Link>
                </div>
            </div>

            {headline.isPending ? (
                <div className="flex items-center gap-4 p-4" role="status" aria-label={t('common.loading')}>
                    <span className="h-14 w-14 animate-pulse rounded-panel bg-slate-100"/>
                    <span className="h-5 w-40 animate-pulse rounded-control bg-slate-100"/>
                </div>
            ) : !data ? (
                <p role="alert" className="m-0 p-4 text-sm text-muted">{t('weather.preflight.loadError')}</p>
            ) : (
                <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.3fr)] lg:items-center">
                    <div className="flex items-center gap-4">
                        <WeatherIcon condition={condition} night={night} size={56}/>
                        <div className="min-w-0">
                            <div className="flex items-baseline gap-2">
                                <span className="text-3xl font-semibold leading-none tracking-tight text-foreground tabular-nums">{degrees(data.temperatureC)}</span>
                                <span className="text-sm font-medium text-muted">{t(night && (condition === 'clear' || condition === 'partly') ? `weather.home.conditionsNight.${condition}` : `weather.home.conditions.${condition}`)}</span>
                            </div>
                            {verdict && (
                                <span className={cn('mt-2 inline-flex items-center gap-1.5 rounded-badge border px-2.5 py-0.5 text-xs font-semibold', verdict.tone)}>
                                    {verdict.icon}{t(`weather.home.verdict.${data.clearance}`)}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 lg:grid-cols-1">
                        <Fact label={t('weather.home.wind')} level={wind}
                              value={wind ? t(`weather.home.levels.wind.${wind}`) : '—'}
                              icon={data.windDirectionDeg == null ? <Wind size={16}/>
                                  : <ArrowUp size={16} style={{transform: `rotate(${(data.windDirectionDeg + 180) % 360}deg)`}}/>}/>
                        <Fact label={t('weather.home.rain')} level={rain} icon={<Umbrella size={16}/>}
                              value={rain ? t(`weather.home.levels.rain.${rain}`) : '—'}/>
                        <Fact label={t('weather.home.visibility')} level={sight} icon={<Eye size={16}/>}
                              value={sight ? t(`weather.home.levels.visibility.${sight}`) : '—'}/>
                    </div>

                    <ol className="m-0 grid grid-cols-4 gap-2 p-0" aria-label={t(dayOffset === 0 ? 'weather.home.next' : 'weather.home.daySlots')}>
                        {results.slice(1).map((slot, index) => {
                            const slotIso = times[index + 1]!;
                            const a = slot.data;
                            const activeSlot = selectedSlot === slotIso;
                            return (
                                <li key={slotIso} className="list-none">
                                    <button type="button" aria-pressed={activeSlot}
                                            onClick={() => setSelectedSlot(prev => prev === slotIso ? undefined : slotIso)}
                                            className={cn('flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-control border px-1.5 py-2.5 text-center transition-colors',
                                                activeSlot
                                                    ? 'border-primary bg-card ring-1 ring-primary/25'
                                                    : 'border-transparent bg-[#fafafa] hover:bg-slate-900/[0.04]')}>
                                        <span className="text-[0.6875rem] font-semibold tabular-nums text-muted">{hour(slotIso)}</span>
                                        {a ? <WeatherIcon condition={conditionOf(a.weatherCode)} night={!isDaytime(a.evaluatedTime)} size={24} animated={false}/>
                                            : <span className="h-[1.5rem] w-[1.5rem] animate-pulse rounded-control bg-slate-200"/>}
                                        <span className="text-sm font-semibold tabular-nums text-foreground">{degrees(a?.temperatureC)}</span>
                                        {a && <span className={cn('flex h-5 w-5 items-center justify-center rounded-badge border [&>svg]:h-3 [&>svg]:w-3', VERDICT[a.clearance].tone)}
                                                    title={t(`weather.home.verdict.${a.clearance}`)}>{VERDICT[a.clearance].icon}</span>}
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                </div>
            )}
        </section>
    );
}
