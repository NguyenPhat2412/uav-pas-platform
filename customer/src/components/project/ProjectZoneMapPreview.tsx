'use client';

import 'leaflet/dist/leaflet.css';
import {useEffect, useMemo, useRef} from 'react';
import type {LayerGroup, Map as LeafletMap} from 'leaflet';
import {Radar} from 'lucide-react';
import {renderFlightPlanOverlay} from '@/components/mission/customer/location-picker-helpers';
import {geoJsonToFlightPlan} from '@/forms/project-form';
import {destroyMap, MAP_BASEMAPS, useMapConfig} from '@/lib/map-config';
import {useI18n} from '@/providers/I18nContext';
import {flightGeometry} from '@/utils/flight-geometry';

/** Read-only Leaflet preview of a project's saved GeoJSON flight zone. */
export function ProjectZoneMapPreview({areaGeoJson}: {areaGeoJson?: string | null}) {
    const {t, formatNumber} = useI18n();
    const {config} = useMapConfig();
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<LeafletMap | null>(null);
    const overlayRef = useRef<LayerGroup | null>(null);

    const plan = useMemo(() => geoJsonToFlightPlan(areaGeoJson), [areaGeoJson]);
    const geometry = useMemo(() => flightGeometry(plan), [plan]);
    const hasZone = Boolean(
        areaGeoJson?.trim() &&
            (plan.vertices.length > 0 || (plan.takeoffLatitude != null && plan.takeoffLongitude != null)),
    );

    useEffect(() => {
        if (!hasZone) return;
        let disposed = false;
        void import('leaflet').then(L => {
            if (disposed || !containerRef.current) return;
            const center = geometry.center ?? config.defaultCenter;
            if (!mapRef.current) {
                const map = L.map(containerRef.current, {
                    scrollWheelZoom: false,
                    dragging: true,
                    attributionControl: true,
                }).setView(center, 15);
                const basemap = MAP_BASEMAPS.streets;
                L.tileLayer(basemap.url, {attribution: basemap.attribution, maxZoom: basemap.maxZoom}).addTo(map);
                overlayRef.current = L.layerGroup().addTo(map);
                mapRef.current = map;
            }
            const map = mapRef.current;
            const group = overlayRef.current;
            if (!group) return;
            renderFlightPlanOverlay(L, group, plan);
            if (plan.areaType === 'POLYGON' && plan.vertices.length >= 2) {
                map.fitBounds(L.latLngBounds(plan.vertices), {padding: [28, 28], maxZoom: 16});
            } else if (center) {
                map.setView(center, 15);
            }
            window.setTimeout(() => map.invalidateSize(), 60);
        });
        return () => {
            disposed = true;
            destroyMap(mapRef.current);
            mapRef.current = null;
            overlayRef.current = null;
        };
    }, [hasZone, plan, geometry.center, config.defaultCenter]);

    if (!hasZone) return null;

    const areaHa = geometry.areaSquareMeters
        ? `${formatNumber(Math.round(geometry.areaSquareMeters / 100) / 100)} ha`
        : null;

    return (
        <div className="relative mt-3 overflow-hidden rounded-control border border-slate-200 bg-slate-50">
            <div ref={containerRef} className="h-44 w-full" aria-label={t('missionMonitor.planTitle')}/>
            <span className="pointer-events-none absolute top-2.5 right-2.5 z-[400] inline-flex items-center gap-1 rounded-full bg-slate-900/85 px-2.5 py-1 text-[0.6875rem] font-semibold text-white backdrop-blur-xs">
                <Radar size={12} aria-hidden="true"/>
                {areaHa ?? t('missionMonitor.planTitle')}
            </span>
        </div>
    );
}
