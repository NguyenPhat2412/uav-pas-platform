'use client';
import 'leaflet/dist/leaflet.css';
import {useEffect, useRef, useState} from 'react';
import {MapPin, X} from 'lucide-react';
import type {Map as LeafletMap, Marker, TileLayer} from 'leaflet';
import {Button} from '@/components/ui';
import {destroyMap, DEFAULT_PLATFORM_MAP_CONFIG, MAP_BASEMAPS} from '@/lib/map-config';
import {useI18n} from '@/providers/I18nContext';

const DEFAULT_CENTER: [number, number] = [21.0285, 105.8048];

function parseCoord(raw: string): number | null {
    if (!raw.trim()) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
}

export interface StationLocationPickerProps {
    id?: string;
    latitude: string;
    longitude: string;
    onChange: (lat: string, lng: string) => void;
}

export function StationLocationPicker({id, latitude, longitude, onChange}: StationLocationPickerProps) {
    const {t} = useI18n();
    const containerRef = useRef<HTMLDivElement>(null);
    const leafletRef = useRef<typeof import('leaflet') | null>(null);
    const mapRef = useRef<LeafletMap | null>(null);
    const tilesRef = useRef<TileLayer | null>(null);
    const markerRef = useRef<Marker | null>(null);
    const onChangeRef = useRef(onChange);
    const [ready, setReady] = useState(false);

    const parsedLat = parseCoord(latitude);
    const parsedLng = parseCoord(longitude);
    const hasPoint = parsedLat !== null && parsedLng !== null;

    useEffect(() => {
        onChangeRef.current = onChange;
    }, [onChange]);

    useEffect(() => {
        let cancelled = false;
        let resize: ResizeObserver | undefined;
        void import('leaflet').then(L => {
            if (cancelled || !containerRef.current || mapRef.current) return;
            leafletRef.current = L;
            const center: [number, number] = hasPoint
                ? [parsedLat, parsedLng]
                : (DEFAULT_PLATFORM_MAP_CONFIG.defaultCenter ?? DEFAULT_CENTER);
            const instance = L.map(containerRef.current, {scrollWheelZoom: false}).setView(center, hasPoint ? 13 : 6);
            instance.on('click', event => {
                onChangeRef.current(event.latlng.lat.toFixed(6), event.latlng.lng.toFixed(6));
            });
            mapRef.current = instance;
            if (typeof ResizeObserver !== 'undefined') {
                resize = new ResizeObserver(() => instance.invalidateSize());
                resize.observe(containerRef.current);
            }
            setReady(true);
        }).catch(() => { /* Graceful no-op in headless/non-DOM environments. */ });

        return () => {
            cancelled = true;
            resize?.disconnect();
            markerRef.current?.remove();
            markerRef.current = null;
            destroyMap(mapRef.current);
            mapRef.current = null;
        };
        // Map initializes once; marker/tiles sync in the effects below.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const L = leafletRef.current;
        if (!ready || !L || !mapRef.current) return;
        tilesRef.current?.remove();
        const b = MAP_BASEMAPS[DEFAULT_PLATFORM_MAP_CONFIG.defaultBasemap];
        tilesRef.current = L.tileLayer(b.url, {maxZoom: b.maxZoom, attribution: b.attribution}).addTo(mapRef.current);
    }, [ready]);

    useEffect(() => {
        const L = leafletRef.current;
        const instance = mapRef.current;
        if (!ready || !L || !instance) return;
        if (!hasPoint) {
            markerRef.current?.remove();
            markerRef.current = null;
            return;
        }
        const latlng: [number, number] = [parsedLat, parsedLng];
        if (!markerRef.current) {
            const icon = L.divIcon({
                className: '',
                html: '<span style="display:block;width:16px;height:16px;border-radius:9999px;background:#ab2523;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35)"></span>',
                iconSize: [16, 16],
                iconAnchor: [8, 8],
            });
            const pin = L.marker(latlng, {draggable: true, icon}).addTo(instance);
            pin.on('dragend', () => {
                const pos = pin.getLatLng();
                onChangeRef.current(pos.lat.toFixed(6), pos.lng.toFixed(6));
            });
            markerRef.current = pin;
        } else {
            markerRef.current.setLatLng(latlng);
        }
        if (instance.getBounds && !instance.getBounds().pad(-0.1).contains(latlng)) {
            instance.panTo(latlng);
        }
    }, [ready, hasPoint, parsedLat, parsedLng]);

    return (
        <div id={id} data-testid="station-location-picker" className="space-y-2">
            <div
                ref={containerRef}
                role="application"
                aria-label={t('opsAssets.station.mapAriaLabel')}
                className="h-52 w-full overflow-hidden rounded-panel border border-border bg-slate-100"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
                {hasPoint ? (
                    <>
                        <span
                            data-testid="station-coords-pill"
                            className="inline-flex items-center gap-1.5 rounded-badge bg-slate-100 px-2.5 py-1 text-xs font-medium text-foreground tabular-nums"
                        >
                            <MapPin size={13} className="text-primary" aria-hidden="true"/>
                            <span>{t('opsAssets.station.selectedCoordinates')}:</span>
                            <strong>{parsedLat.toFixed(5)}, {parsedLng.toFixed(5)}</strong>
                        </span>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => onChange('', '')}
                            aria-label={t('opsAssets.station.clearCoordinates')}
                        >
                            <X size={13} aria-hidden="true"/>
                            {t('opsAssets.station.clearCoordinates')}
                        </Button>
                    </>
                ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                        <MapPin size={13} className="text-slate-400" aria-hidden="true"/>
                        {t('opsAssets.station.locationPickerHint')}
                    </span>
                )}
            </div>
        </div>
    );
}
