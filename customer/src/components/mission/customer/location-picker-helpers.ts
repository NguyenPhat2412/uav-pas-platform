import type {Circle, LayerGroup, Polygon, Polyline} from 'leaflet';
import type {FlightPlanInput} from '@/types/flight-plan.types';
import type {PlannerTool} from '@/types/mission.types';

export const roundCoord = (value: number): number => Math.round(value * 1e6) / 1e6;

export function parseCoordinate(raw: string, limit: number): number | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const value = Number(trimmed);
    return Number.isFinite(value) && value >= -limit && value <= limit ? roundCoord(value) : null;
}

export function parsePastedCoordinatePair(pasted: string): [number, number] | null {
    const match = pasted.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (!match) return null;
    const lat = parseCoordinate(match[1], 90);
    const lng = parseCoordinate(match[2], 180);
    return lat != null && lng != null ? [lat, lng] : null;
}

export function nextPlanFromMapClick(
    current: FlightPlanInput,
    tool: PlannerTool,
    point: [number, number],
): FlightPlanInput {
    if (tool === 'takeoff') {
        return {
            ...current,
            takeoffLatitude: point[0],
            takeoffLongitude: point[1],
            ...(current.areaType === 'CIRCLE' ? {vertices: [point], radiusMeters: current.radiusMeters ?? 300} : {}),
        };
    }
    if (tool === 'POLYGON') {
        return {
            ...current,
            areaType: 'POLYGON',
            radiusMeters: undefined,
            ...(current.takeoffLatitude == null || current.takeoffLongitude == null
                ? {takeoffLatitude: point[0], takeoffLongitude: point[1]}
                : {}),
            vertices: [...(current.areaType === 'POLYGON' ? current.vertices : []), point],
        };
    }
    return {
        ...current,
        areaType: 'CIRCLE',
        takeoffLatitude: point[0],
        takeoffLongitude: point[1],
        vertices: [point],
        radiusMeters: current.radiusMeters ?? 300,
    };
}

export interface FlightPlanDragCallbacks {
    onMoveTakeoff?: (point: [number, number]) => void;
    onMoveVertex?: (index: number, point: [number, number]) => void;
}

export function renderFlightPlanOverlay(
    L: typeof import('leaflet'),
    group: LayerGroup,
    current: FlightPlanInput,
    callbacks?: FlightPlanDragCallbacks,
): void {
    group.clearLayers();
    const areaStyle = {color: '#c43a4a', weight: 2, fillColor: '#c43a4a', fillOpacity: 0.16};

    if (current.areaType === 'POLYGON' && current.vertices.length) {
        const liveVertices = current.vertices.map(v => [v[0], v[1]] as [number, number]);
        let shapeLayer: Polygon | Polyline;
        if (liveVertices.length >= 3) {
            shapeLayer = L.polygon(liveVertices, areaStyle).addTo(group);
        } else {
            shapeLayer = L.polyline(liveVertices, {color: '#c43a4a', weight: 2, dashArray: '6 4'}).addTo(group);
        }

        if (callbacks?.onMoveVertex) {
            liveVertices.forEach((vertex, index) => {
                const handle = L.marker(vertex, {
                    draggable: true,
                    keyboard: false,
                    icon: L.divIcon({
                        className: '',
                        iconSize: [14, 14],
                        iconAnchor: [7, 7],
                        html: '<span style="display:block;width:14px;height:14px;border-radius:9999px;background:#c43a4a;border:2.5px solid #fff;box-shadow:0 1px 4px rgb(0 0 0/.35);cursor:grab"></span>',
                    }),
                }).addTo(group);
                handle.on?.('drag', () => {
                    const pos = handle.getLatLng?.();
                    if (!pos) return;
                    liveVertices[index] = [pos.lat, pos.lng];
                    shapeLayer.setLatLngs?.(liveVertices);
                });
                handle.on?.('dragend', () => {
                    const pos = handle.getLatLng?.();
                    if (!pos) return;
                    callbacks.onMoveVertex?.(index, [roundCoord(pos.lat), roundCoord(pos.lng)]);
                });
            });
        } else {
            liveVertices.forEach(vertex =>
                L.circleMarker(vertex, {radius: 4, color: '#fff', weight: 2, fillColor: '#c43a4a', fillOpacity: 1}).addTo(group),
            );
        }
    }

    const circleCenter: [number, number] | null =
        current.areaType === 'CIRCLE'
            ? current.vertices[0] ??
              (current.takeoffLatitude != null && current.takeoffLongitude != null
                  ? [current.takeoffLatitude, current.takeoffLongitude]
                  : null)
            : null;

    let circleLayer: Circle | null = null;
    if (circleCenter) {
        circleLayer = L.circle(circleCenter, {
            ...areaStyle,
            radius: Math.max(50, current.radiusMeters ?? 300),
        }).addTo(group);
    }

    const pinCoord: [number, number] | null =
        current.takeoffLatitude != null && current.takeoffLongitude != null
            ? [current.takeoffLatitude, current.takeoffLongitude]
            : circleCenter;

    if (pinCoord) {
        const draggable = Boolean(callbacks?.onMoveTakeoff);
        const marker = L.marker(pinCoord, {
            draggable,
            keyboard: false,
            icon: L.divIcon({
                className: '',
                iconSize: [28, 28],
                iconAnchor: [14, 14],
                html: `<span style="display:flex;width:28px;height:28px;border-radius:9999px;align-items:center;justify-content:center;background:#475569;color:#fff;font:700 11px system-ui;border:2.5px solid #fff;box-shadow:0 2px 6px rgb(0 0 0/.35);cursor:${draggable ? 'grab' : 'default'}">H</span>`,
            }),
        }).addTo(group);

        if (callbacks?.onMoveTakeoff) {
            marker.on?.('drag', () => {
                const pos = marker.getLatLng?.();
                if (pos && circleLayer) {
                    circleLayer.setLatLng?.([pos.lat, pos.lng]);
                }
            });
            marker.on?.('dragend', () => {
                const pos = marker.getLatLng?.();
                if (!pos) return;
                callbacks.onMoveTakeoff?.([roundCoord(pos.lat), roundCoord(pos.lng)]);
            });
        }
    }
}
