'use client';

import {useState} from 'react';
import {ChevronLeft, ChevronRight, Clock3, LocateFixed, MapPin} from 'lucide-react';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {useMapConfig} from '@/lib/map-config';
import {cn} from '@/lib/utils';
import {useForecastAssessment, useForecastMany, useStationsWeather} from '@/hooks/useWeather';
import {PreflightWeatherCard} from '@/components/weather/PreflightWeatherCard';
import {WeatherIcon} from '@/components/weather/WeatherIcon';
import {WeatherPointMap, type WeatherMapPlace} from '@/components/weather/WeatherPointMap';
import {
    WEATHER_HOUR_SLOTS, WEATHER_MAX_DAY_OFFSET, WEATHER_MIN_DAY_OFFSET,
    buildWeatherSlotIso, clampDayOffset, dateAtDayOffset, dayOffsetFromIso, hourFromIso, localDateIso,
} from '@/utils/flight-window';
import {conditionOf, isDaytime} from '@/utils/conditions';
import type {WeatherAssessment} from '@/types/weather.types';

const PRESETS = [
    {key: 'home', lat: 0, lng: 0}, {key: 'hanoi', lat: 21.0285, lng: 105.8048},
    {key: 'halong', lat: 20.9517, lng: 107.08}, {key: 'danang', lat: 16.0544, lng: 108.2022},
    {key: 'hcmc', lat: 10.7769, lng: 106.7009},
] as const;

type HourChoice = 'now' | typeof WEATHER_HOUR_SLOTS[number] | 'custom';

const round = (value: number) => Math.round(value * 1e4) / 1e4;
const samePoint = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
    round(a.lat) === round(b.lat) && round(a.lng) === round(b.lng);
const chip = (active: boolean) => cn(
    'inline-flex h-[2rem] shrink-0 cursor-pointer items-center justify-center gap-[0.375rem] rounded-control border-0 px-[0.625rem] text-[0.75rem] font-semibold transition-colors',
    active ? 'bg-slate-900 text-white' : 'bg-slate-900/[0.04] text-foreground/80 hover:bg-slate-900/[0.07] hover:text-foreground',
);

function SkyIcon({data, size}: { data?: WeatherAssessment; size: number }) {
    return data
        ? <WeatherIcon condition={conditionOf(data.weatherCode)} night={!isDaytime(data.evaluatedTime)} size={size} animated={false}/>
        : <span style={{width: size, height: size}} className="shrink-0 animate-pulse rounded-control bg-slate-100"/>;
}

/**
 * Compact, single-viewport flight weather workspace shared across all three portals.
 */
export function FlightWeatherWorkspace({showStations = false}: { showStations?: boolean }) {
    const {t} = useI18n();
    const {can, permissionsReady} = useAuth();
    const {config} = useMapConfig();
    const [baseDate] = useState(() => new Date());
    const [point, setPoint] = useState<{ lat: number; lng: number; label: string } | null>(null);
    const [dayOffset, setDayOffset] = useState(0);
    const [hourChoice, setHourChoice] = useState<HourChoice>('now');
    const [customAt, setCustomAt] = useState<string>('');
    const [locating, setLocating] = useState(false);
    const [locateError, setLocateError] = useState<string | null>(null);

    const selectedDate = dateAtDayOffset(dayOffset, baseDate);
    const selectedDateIso = localDateIso(selectedDate);
    const minDateIso = localDateIso(dateAtDayOffset(WEATHER_MIN_DAY_OFFSET, baseDate));
    const maxDateIso = localDateIso(dateAtDayOffset(WEATHER_MAX_DAY_OFFSET, baseDate));

    const at: string | undefined = hourChoice === 'now'
        ? (dayOffset === 0 ? undefined : buildWeatherSlotIso(dayOffset, 9, baseDate))
        : hourChoice === 'custom'
            ? (customAt || buildWeatherSlotIso(dayOffset, 9, baseDate))
            : buildWeatherSlotIso(dayOffset, hourChoice, baseDate);

    const stationsAllowed = showStations && permissionsReady && can('STATION_VIEW');
    const stations = useStationsWeather(stationsAllowed);
    const presetPlaces = PRESETS.map(preset => preset.key === 'home'
        ? {key: 'home', lat: config.defaultCenter[0], lng: config.defaultCenter[1], label: t('weather.workspace.presets.home')}
        : {key: preset.key, lat: preset.lat, lng: preset.lng, label: t(`weather.workspace.presets.${preset.key}`)});
    const stationPlaces = (stationsAllowed ? stations.data ?? [] : [])
        .map(s => ({key: `station-${s.stationId}`, lat: s.latitude, lng: s.longitude, label: `${s.code} · ${s.name}`}));
    const allPlaces = [...presetPlaces, ...stationPlaces];
    const forecasts = useForecastMany(allPlaces.map(place => ({lat: round(place.lat), lng: round(place.lng), at})));
    const dataOf = (index: number) => forecasts[index]?.data;

    const current = point ?? presetPlaces[0];
    const assessment = useForecastAssessment({lat: round(current.lat), lng: round(current.lng), at});

    const mapPlaces: WeatherMapPlace[] = allPlaces.map((place, index) => {
        const data = dataOf(index);
        const selected = samePoint(place, current);
        return {
            ...place,
            node: <span className={cn('flex flex-col items-center rounded-control border bg-card/95 px-2 py-1',
                selected ? 'border-primary ring-2 ring-primary/30' : 'border-border')}>
                <SkyIcon data={data} size={24}/>
                <span className="text-xs font-bold tabular-nums text-slate-800">{data?.temperatureC == null ? '—' : `${Math.round(data.temperatureC)}°`}</span>
            </span>,
        };
    });

    const selectDay = (next: number, resetToLive = false) => {
        const safe = clampDayOffset(next);
        setDayOffset(safe);
        if (resetToLive && safe === 0) {
            setHourChoice('now');
            return;
        }
        if (hourChoice === 'now' && safe !== 0) {
            setHourChoice(10);
        } else if (hourChoice === 'custom') {
            const timePart = customAt.length >= 16 ? customAt.slice(11, 16) : '09:00';
            setCustomAt(`${localDateIso(dateAtDayOffset(safe, baseDate))}T${timePart}`);
        }
    };

    const locate = () => {
        if (!navigator.geolocation) {
            setLocateError(t('weather.workspace.locateUnsupported'));
            return;
        }
        setLocating(true);
        setLocateError(null);
        navigator.geolocation.getCurrentPosition(
            position => {
                setLocating(false);
                setPoint({lat: position.coords.latitude, lng: position.coords.longitude, label: t('weather.workspace.myLocation')});
            },
            () => {
                setLocating(false);
                setLocateError(t('weather.workspace.locateDenied'));
            },
            {enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000},
        );
    };

    return (
        <div className="space-y-3">
            <section className="space-y-2 bg-transparent" aria-label={t('weather.workspace.filters')}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label={t('weather.workspace.place')}>
                        {allPlaces.map((place, index) => {
                            const data = dataOf(index);
                            const active = samePoint(place, current);
                            return (
                                <button key={place.key} type="button" aria-pressed={active} className={chip(active)} onClick={() => setPoint(place)}>
                                    <SkyIcon data={data} size={16}/>
                                    <span className="max-w-[8.125rem] truncate">{place.label}</span>
                                    {data?.temperatureC != null && (
                                        <span className="text-[0.6875rem] font-semibold tabular-nums opacity-75">{Math.round(data.temperatureC)}°</span>
                                    )}
                                </button>
                            );
                        })}
                        <button
                            type="button"
                            onClick={locate}
                            disabled={locating}
                            title={t('weather.workspace.myLocation')}
                            aria-label={t('weather.workspace.myLocation')}
                            className={cn(
                                'inline-flex h-[2rem] w-[2rem] shrink-0 cursor-pointer items-center justify-center rounded-control border-0 transition-colors disabled:opacity-50',
                                current.label === t('weather.workspace.myLocation')
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-transparent text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground',
                            )}
                        >
                            <LocateFixed size={15} aria-hidden="true"/>
                        </button>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1" role="group" aria-label={t('weather.workspace.day')}>
                        <button type="button" disabled={dayOffset <= WEATHER_MIN_DAY_OFFSET} onClick={() => selectDay(dayOffset - 1)}
                                aria-label={t('weather.workspace.prevDay')} title={t('weather.workspace.prevDay')}
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground disabled:opacity-40">
                            <ChevronLeft size={15} aria-hidden="true"/>
                        </button>
                        <button type="button" aria-pressed={dayOffset === 0} className={chip(dayOffset === 0)} onClick={() => selectDay(0, true)}>
                            {t('weather.workspace.today')}
                        </button>
                        <button type="button" aria-pressed={dayOffset === 1} className={chip(dayOffset === 1)} onClick={() => selectDay(1)}>
                            {t('weather.workspace.tomorrowDay')}
                        </button>
                        <input type="date" aria-label={t('weather.workspace.pickDate')} min={minDateIso} max={maxDateIso} value={selectedDateIso}
                               onChange={event => event.target.value && selectDay(dayOffsetFromIso(event.target.value, baseDate))}
                               className="h-8 rounded-control border-0 bg-slate-900/[0.04] px-2.5 text-xs font-semibold tabular-nums text-foreground outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"/>
                        <button type="button" disabled={dayOffset >= WEATHER_MAX_DAY_OFFSET} onClick={() => selectDay(dayOffset + 1)}
                                aria-label={t('weather.workspace.nextDay')} title={t('weather.workspace.nextDay')}
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-foreground disabled:opacity-40">
                            <ChevronRight size={15} aria-hidden="true"/>
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto border-t border-border/70 pt-2" role="group" aria-label={t('weather.workspace.hour')}>
                    <Clock3 size={13} className="shrink-0 text-slate-400" aria-hidden="true"/>
                    <button type="button" aria-pressed={dayOffset === 0 && hourChoice === 'now'} className={chip(dayOffset === 0 && hourChoice === 'now')}
                            onClick={() => { setDayOffset(0); setHourChoice('now'); }}>
                        {t('weather.workspace.times.now')}
                    </button>
                    {WEATHER_HOUR_SLOTS.map(slot => (
                        <button key={slot} type="button" aria-pressed={hourChoice === slot} className={chip(hourChoice === slot)}
                                onClick={() => setHourChoice(slot)}>
                            {`${String(slot).padStart(2, '0')}:00`}
                        </button>
                    ))}
                    <button type="button" aria-pressed={hourChoice === 'custom'} className={chip(hourChoice === 'custom')}
                            onClick={() => {
                                setHourChoice('custom');
                                setCustomAt(prev => prev || buildWeatherSlotIso(dayOffset, hourFromIso(at) ?? 9, baseDate));
                            }}>
                        {t('weather.workspace.times.custom')}
                    </button>
                    {hourChoice === 'custom' && (
                        <input type="datetime-local" aria-label={t('weather.workspace.times.custom')}
                               min={`${minDateIso}T00:00`} max={`${maxDateIso}T23:00`} value={customAt}
                               onChange={event => {
                                   const next = event.target.value;
                                   setCustomAt(next);
                                   if (next) setDayOffset(dayOffsetFromIso(next, baseDate));
                               }}
                               className="h-8 shrink-0 rounded-control border-0 bg-slate-900/[0.04] px-2.5 text-xs font-medium tabular-nums text-foreground outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"/>
                    )}
                </div>

                {locateError && <p role="alert" className="m-0 text-xs text-danger">{locateError}</p>}
            </section>

            <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
                <section className="min-w-0 overflow-hidden rounded-panel border border-border bg-card" aria-label={t('weather.workspace.map')}>
                    <WeatherPointMap className="h-[20rem] w-full lg:h-[28.5rem]" point={current} places={mapPlaces}
                                     onPick={(lat, lng, label) => setPoint({lat, lng, label: label ?? t('weather.workspace.pickedPoint')})}/>
                    <p className="m-0 flex items-center gap-1.5 border-t border-border bg-[#fafafa] px-3 py-2 text-xs text-muted">
                        <MapPin size={13} className="shrink-0 text-primary" aria-hidden="true"/>
                        <strong className="truncate font-semibold text-foreground">{current.label}</strong>
                    </p>
                </section>

                <PreflightWeatherCard
                    className="min-w-0"
                    assessment={assessment.data}
                    isPending={assessment.isPending}
                    isError={assessment.isError}
                    onSelectWindow={start => {
                        const nextOffset = dayOffsetFromIso(start, baseDate);
                        const parsedHour = hourFromIso(start);
                        const slotMatch = WEATHER_HOUR_SLOTS.find(s => s === parsedHour && start.endsWith(':00'));
                        setDayOffset(nextOffset);
                        if (slotMatch) {
                            setHourChoice(slotMatch);
                        } else {
                            setHourChoice('custom');
                            setCustomAt(start.slice(0, 16));
                        }
                    }}
                />
            </div>
        </div>
    );
}
