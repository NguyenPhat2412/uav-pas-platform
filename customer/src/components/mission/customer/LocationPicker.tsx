'use client';
import 'leaflet/dist/leaflet.css';
import {useEffect, useMemo, useRef, useState} from 'react';
import type {Control, LayerGroup, Map as LeafletMap, TileLayer} from 'leaflet';
import {LocationPickerSummary, LocationPickerToolbar} from '@/components/mission/customer/LocationPickerControls';
import {
    nextPlanFromMapClick,
    renderFlightPlanOverlay,
    roundCoord,
} from '@/components/mission/customer/location-picker-helpers';
import {useAirspaceZones} from '@/hooks/useAirspace';
import {destroyMap, MAP_BASEMAPS, syncScaleControl, useMapConfig} from '@/lib/map-config';
import {findProvinceCoords} from '@/lib/vietnam-provinces';
import {useI18n} from '@/providers/I18nContext';
import {defaultFlightPlan, type FlightPlanInput} from '@/types/flight-plan.types';
import type {PlannerTool} from '@/types/mission.types';
import {renderAirspaceZonesLayer} from '@/utils/map-overlays';
import {flightGeometry} from '@/utils/flight-geometry';

/**
 * Interactive drag-and-drop flight area planner: click or drag markers on the map to set
 * takeoff point, survey polygon vertices, or radius circle.
 */
export function LocationPicker({
    plan,
    province,
    fallbackLatitude,
    fallbackLongitude,
    onChange,
}: {
    plan?: FlightPlanInput;
    province?: string;
    fallbackLatitude?: number;
    fallbackLongitude?: number;
    latitudeInvalid?: boolean;
    latitudeErrorId?: string;
    longitudeInvalid?: boolean;
    longitudeErrorId?: string;
    onChange: (plan: FlightPlanInput, center: [number, number] | null) => void;
}) {
    const {t, formatNumber} = useI18n();
    const {config} = useMapConfig();
    const airspaceZonesQuery = useAirspaceZones(true);
    const activeAirspaceZones = useMemo(() => airspaceZonesQuery.data ?? [], [airspaceZonesQuery.data]);
    const container = useRef<HTMLDivElement>(null);
    const map = useRef<LeafletMap | null>(null);
    const tiles = useRef<TileLayer | null>(null);
    const airspaceLayer = useRef<LayerGroup | null>(null);
    const overlay = useRef<LayerGroup | null>(null);
    const scaleControl = useRef<Control.Scale | null>(null);
    const leaflet = useRef<typeof import('leaflet') | null>(null);
    const [ready, setReady] = useState(false);
    const [tool, setTool] = useState<PlannerTool>(
        plan?.areaType === 'POLYGON' || plan?.areaType === 'CIRCLE' ? plan.areaType : 'takeoff',
    );
    const [locating, setLocating] = useState(false);
    const [locateError, setLocateError] = useState<'' | 'unsupported' | 'failed'>('');

    const current = useMemo<FlightPlanInput>(
        () =>
            plan ?? {
                ...defaultFlightPlan(),
                ...(fallbackLatitude != null && fallbackLongitude != null
                    ? {takeoffLatitude: fallbackLatitude, takeoffLongitude: fallbackLongitude}
                    : {}),
            },
        [plan, fallbackLatitude, fallbackLongitude],
    );

    const provinceCoords = useMemo(() => findProvinceCoords(province), [province]);
    const latest = useRef({current, tool, onChange});
    useEffect(() => {
        latest.current = {current, tool, onChange};
    });

    const geometry = flightGeometry(current);
    const emit = (next: FlightPlanInput) => latest.current.onChange(next, flightGeometry(next).center);

    const resolveFallbackCenter = (): [number, number] => {
        if (current.vertices[0]) return current.vertices[0];
        if (current.takeoffLatitude != null && current.takeoffLongitude != null) {
            return [current.takeoffLatitude, current.takeoffLongitude];
        }
        if (geometry.center) return geometry.center;
        const mapCenter = map.current?.getCenter?.();
        if (mapCenter && Number.isFinite(mapCenter.lat) && Number.isFinite(mapCenter.lng)) {
            return [roundCoord(mapCenter.lat), roundCoord(mapCenter.lng)];
        }
        return provinceCoords ?? config.defaultCenter;
    };

    useEffect(() => {
        let disposed = false;
        let resizeObserver: ResizeObserver | null = null;
        void import('leaflet').then(L => {
            if (disposed || !container.current || map.current) return;
            leaflet.current = L;
            const start = geometry.center ?? provinceCoords ?? config.defaultCenter;
            const zoom = geometry.center ? 15 : provinceCoords ? 13 : config.defaultZoom;
            const instance = L.map(container.current, {scrollWheelZoom: false}).setView(start, zoom);
            const spec = MAP_BASEMAPS[config.defaultBasemap] ?? MAP_BASEMAPS.streets;
            tiles.current = L.tileLayer(spec.url, {maxZoom: spec.maxZoom, attribution: spec.attribution}).addTo(instance);
            airspaceLayer.current = L.layerGroup().addTo(instance);
            overlay.current = L.layerGroup().addTo(instance);
            instance.on('click', event => {
                const point: [number, number] = [roundCoord(event.latlng.lat), roundCoord(event.latlng.lng)];
                emit(nextPlanFromMapClick(latest.current.current, latest.current.tool, point));
            });
            map.current = instance;
            setReady(true);
            if (typeof ResizeObserver !== 'undefined' && container.current) {
                resizeObserver = new ResizeObserver(() => map.current?.invalidateSize());
                resizeObserver.observe(container.current);
            }
            setTimeout(() => map.current?.invalidateSize(), 100);
            setTimeout(() => map.current?.invalidateSize(), 350);
        });
        return () => {
            disposed = true;
            resizeObserver?.disconnect();
            scaleControl.current = null;
            airspaceLayer.current = null;
            overlay.current = null;
            destroyMap(map.current);
            map.current = null;
            tiles.current = null;
        };
        // The map is created once; plan changes are drawn by the effects below.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!ready || !map.current || !provinceCoords) return;
        const hasPlacedZone =
            latest.current.current.vertices.length > 0 ||
            (latest.current.current.takeoffLatitude != null && latest.current.current.takeoffLongitude != null);
        if (!hasPlacedZone) {
            map.current.setView(provinceCoords, 13);
        }
    }, [ready, provinceCoords]);

    useEffect(() => {
        const L = leaflet.current;
        if (!ready || !L || !map.current) return;
        syncScaleControl(L, map.current, scaleControl, config.showScaleBar);
    }, [ready, config.showScaleBar]);

    useEffect(() => {
        const L = leaflet.current;
        const group = airspaceLayer.current;
        if (!ready || !L || !group) return;
        renderAirspaceZonesLayer(L, group, activeAirspaceZones, t, formatNumber);
    }, [ready, activeAirspaceZones, t, formatNumber]);

    useEffect(() => {
        const L = leaflet.current;
        const group = overlay.current;
        if (!ready || !L || !group) return;
        renderFlightPlanOverlay(L, group, current, {
            onMoveTakeoff: point => {
                const prev = latest.current.current;
                emit({
                    ...prev,
                    takeoffLatitude: point[0],
                    takeoffLongitude: point[1],
                    ...(prev.areaType === 'CIRCLE' ? {vertices: [point], radiusMeters: prev.radiusMeters ?? 300} : {}),
                });
            },
            onMoveVertex: (index, point) => {
                const prev = latest.current.current;
                const nextVertices = prev.vertices.map((v, i) => (i === index ? point : v));
                emit({...prev, areaType: 'POLYGON', vertices: nextVertices});
            },
        });
    }, [ready, current]);

    const locate = () => {
        if (!navigator.geolocation) {
            setLocateError('unsupported');
            return;
        }
        setLocating(true);
        setLocateError('');
        navigator.geolocation.getCurrentPosition(position => {
            setLocating(false);
            const point: [number, number] = [roundCoord(position.coords.latitude), roundCoord(position.coords.longitude)];
            const prev = latest.current.current;
            emit({
                ...prev,
                takeoffLatitude: point[0],
                takeoffLongitude: point[1],
                ...(prev.areaType === 'CIRCLE' ? {vertices: [point], radiusMeters: prev.radiusMeters ?? 300} : {}),
            });
            map.current?.setView(point, 15);
        }, () => {
            setLocating(false);
            setLocateError('failed');
        }, {timeout: 10_000});
    };

    const chooseTool = (next: PlannerTool) => {
        setTool(next);
        if (next === 'takeoff') return;
        if (next === 'CIRCLE') {
            const center = resolveFallbackCenter();
            const radiusMeters = Math.max(50, current.radiusMeters ?? 300);
            emit({
                ...current,
                areaType: 'CIRCLE',
                takeoffLatitude: center[0],
                takeoffLongitude: center[1],
                vertices: [center],
                radiusMeters,
            });
            map.current?.setView(center, Math.max(map.current.getZoom?.() ?? 14, 14));
            return;
        }
        if (current.areaType !== 'POLYGON') {
            emit({...current, areaType: 'POLYGON', vertices: [], radiusMeters: undefined});
        }
    };

    const handleRadiusChange = (radiusMeters: number) => {
        const center = resolveFallbackCenter();
        emit({
            ...current,
            areaType: 'CIRCLE',
            takeoffLatitude: current.takeoffLatitude ?? center[0],
            takeoffLongitude: current.takeoffLongitude ?? center[1],
            vertices: current.vertices.length >= 1 ? [current.vertices[0]] : [center],
            radiusMeters,
        });
    };

    const clearArea = () => emit({...current, areaType: 'POINT', vertices: [], radiusMeters: undefined});

    return (
        <div className="col-span-full grid gap-2">
            <LocationPickerToolbar
                current={current}
                tool={tool}
                locating={locating}
                onLocate={locate}
                onChooseTool={chooseTool}
                onUndoVertex={() => emit({...current, vertices: current.vertices.slice(0, -1)})}
                onClearArea={clearArea}
                onRadiusChange={handleRadiusChange}
            />
            <div
                ref={container}
                className="z-0 h-72 w-full overflow-hidden rounded-control border border-border-input sm:h-88"
                role="application"
                aria-label={t('planner.ariaLabel')}
            />
            <LocationPickerSummary
                activeZoneCount={activeAirspaceZones.length}
                areaSquareMeters={geometry.areaSquareMeters}
                perimeterMeters={geometry.perimeterMeters}
                locateError={locateError}
            />
        </div>
    );
}
