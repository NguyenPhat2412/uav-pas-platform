// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

const mapClickHandlers: Array<(e: {latlng: {lat: number; lng: number}}) => void> = [];
const layerClickHandlers: Array<() => void> = [];
let boundsValid = true;

const leafletMock = {
    map: vi.fn(() => {
        const inst = {
            setView: vi.fn(),
            on: vi.fn((ev: string, fn: (e: {latlng: {lat: number; lng: number}}) => void) => {
                if (ev === 'click') mapClickHandlers.push(fn);
                return inst;
            }),
            remove: vi.fn(),
            invalidateSize: vi.fn(),
            fitBounds: vi.fn(),
        };
        inst.setView.mockReturnValue(inst);
        return inst;
    }),
    featureGroup: vi.fn(() => {
        const fg = {
            addTo: vi.fn(),
            clearLayers: vi.fn(),
            getBounds: vi.fn(() => ({
                isValid: () => boundsValid,
                pad: vi.fn(() => ({})),
            })),
        };
        fg.addTo.mockReturnValue(fg);
        return fg;
    }),
    layerGroup: vi.fn(() => {
        const lg = {addTo: vi.fn(), clearLayers: vi.fn()};
        lg.addTo.mockReturnValue(lg);
        return lg;
    }),
    tileLayer: vi.fn(() => {
        const tl = {addTo: vi.fn(), remove: vi.fn()};
        tl.addTo.mockReturnValue(tl);
        return tl;
    }),
    circle: vi.fn(() => {
        const c = {
            bindTooltip: vi.fn(),
            on: vi.fn((ev: string, fn: () => void) => {
                if (ev === 'click') layerClickHandlers.push(fn);
                return c;
            }),
            addTo: vi.fn(),
        };
        c.bindTooltip.mockReturnValue(c);
        c.addTo.mockReturnValue(c);
        return c;
    }),
    circleMarker: vi.fn(() => ({addTo: vi.fn()})),
    polygon: vi.fn(() => {
        const p = {
            bindTooltip: vi.fn(),
            on: vi.fn((ev: string, fn: () => void) => {
                if (ev === 'click') layerClickHandlers.push(fn);
                return p;
            }),
            addTo: vi.fn(),
        };
        p.bindTooltip.mockReturnValue(p);
        p.addTo.mockReturnValue(p);
        return p;
    }),
    polyline: vi.fn(() => ({addTo: vi.fn()})),
    marker: vi.fn(() => ({addTo: vi.fn()})),
    divIcon: vi.fn(() => ({})),
    control: {
        scale: vi.fn(() => ({addTo: vi.fn(), remove: vi.fn()})),
    },
};

vi.mock('leaflet', () => ({default: leafletMock, ...leafletMock}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'en',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.values(params).join(',')}` : key,
        formatDate: (v: string) => v || '—',
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, fullName: 'Admin', email: 'admin@uav.vn', role: 'ADMIN'},
        permissionsReady: true,
        can: () => true,
        hasRole: () => true,
    }),
}));

import {AirspaceDraftMap, AirspaceOverviewMap, parseDraftVerticesPreview} from '@/components/airspace/AirspaceMapCanvas';
import {
    applyDraftMapClick,
    fitFeatureGroupBounds,
    renderDraftGeometryLayer,
} from '@/components/airspace/airspace-map-layers';
import {AirspaceClearanceBadge, MissionAirspaceAdvisor} from '@/components/airspace/MissionAirspaceAdvisor';
import {emptyAirspaceZoneDraft, type AirspaceZoneDraft} from '@/forms/airspace-zone-form';
import type {AirspaceZone} from '@/types/airspace.types';

function jsonResp(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {'Content-Type': 'application/json'},
    });
}

function renderWithQuery(ui: React.ReactElement) {
    const qc = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: 0}, mutations: {retry: false}},
    });
    return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const SAMPLE_ZONES: AirspaceZone[] = [
    {
        id: 1,
        code: 'NFZ-HAN',
        name: 'Noi Bai CTR',
        zoneType: 'PROHIBITED',
        geometryType: 'CIRCLE',
        centerLat: 21.2212,
        centerLng: 105.8072,
        radiusMeters: 3000,
        vertices: null,
        maxAltitudeAglM: 0,
        authority: 'CAAV',
        active: true,
        effectiveFrom: null,
        effectiveTo: null,
        description: 'Airport zone',
    },
    {
        id: 2,
        code: 'RES-BD',
        name: 'Ba Dinh Restricted',
        zoneType: 'RESTRICTED',
        geometryType: 'POLYGON',
        centerLat: 21.0368,
        centerLng: 105.8347,
        radiusMeters: null,
        vertices: [
            [21.03, 105.83],
            [21.04, 105.83],
            [21.04, 105.84],
        ],
        maxAltitudeAglM: 50,
        authority: 'MOD',
        active: true,
        effectiveFrom: null,
        effectiveTo: null,
        description: 'Permit required',
    },
    {
        id: 3,
        code: 'WRN-OLD',
        name: 'Inactive Warning',
        zoneType: 'WARNING',
        geometryType: 'CIRCLE',
        centerLat: 21.01,
        centerLng: 105.81,
        radiusMeters: 500,
        vertices: null,
        maxAltitudeAglM: 120,
        authority: 'LOCAL',
        active: false,
        effectiveFrom: null,
        effectiveTo: null,
        description: 'Inactive',
    },
];

beforeEach(() => {
    mapClickHandlers.length = 0;
    layerClickHandlers.length = 0;
    boundsValid = true;
    document.cookie = 'XSRF-TOKEN=test-xsrf';
    class MockResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
    }
    global.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('airspace-map-layers helpers', () => {
    it('parses JSON, newline, semicolon and invalid vertex strings accurately', () => {
        expect(parseDraftVerticesPreview('')).toEqual([]);
        expect(parseDraftVerticesPreview('[[21.0285,105.8542],[99,200],["bad"],[21.03,105.86]]')).toEqual([
            [21.0285, 105.8542],
            [21.03, 105.86],
        ]);
        expect(parseDraftVerticesPreview('[not json')).toEqual([]);
        expect(parseDraftVerticesPreview('{"a":1}')).toEqual([]);
        expect(parseDraftVerticesPreview('21.01, 105.81; 21.02 105.82\n21.03,105.83\ninvalid')).toEqual([
            [21.01, 105.81],
            [21.02, 105.82],
            [21.03, 105.83],
        ]);

        const base = emptyAirspaceZoneDraft();
        expect(applyDraftMapClick({...base, geometryType: 'CIRCLE'}, 21.1234567, 105.6543211)).toEqual({
            centerLat: '21.123457',
            centerLng: '105.654321',
        });
        expect(applyDraftMapClick({...base, geometryType: 'POLYGON', verticesText: '21.0,105.8'}, 21.1, 105.9)).toHaveProperty('verticesText');

        // fitFeatureGroupBounds invalid fallback
        const map = leafletMock.map();
        const fg = leafletMock.featureGroup();
        boundsValid = false;
        fitFeatureGroupBounds(map as never, fg as never, [21, 105], 11);
        expect(map.setView).toHaveBeenCalledWith([21, 105], 11);

        // renderDraftGeometryLayer 2-vertex polyline branch
        renderDraftGeometryLayer(
            leafletMock as never,
            fg as never,
            {...base, geometryType: 'POLYGON'},
            [
                [21.01, 105.81],
                [21.02, 105.82],
            ],
        );
        expect(leafletMock.polyline).toHaveBeenCalled();
    });
});

describe('AirspaceOverviewMap & AirspaceDraftMap', () => {
    it('renders overview map zones, triggers zone selection, fitAll and basemap switching', async () => {
        const onSelectZone = vi.fn();
        vi.spyOn(global, 'fetch').mockResolvedValue(jsonResp({defaultCenter: [21.0285, 105.8542], defaultZoom: 11}));

        renderWithQuery(<AirspaceOverviewMap zones={SAMPLE_ZONES} onSelectZone={onSelectZone} />);

        await waitFor(() => {
            expect(layerClickHandlers.length).toBeGreaterThanOrEqual(2);
        });

        act(() => {
            layerClickHandlers[0]();
        });
        expect(onSelectZone).toHaveBeenCalledWith(SAMPLE_ZONES[0]);

        fireEvent.click(screen.getByRole('button', {name: /airspace\.admin\.map\.fitAll/}));
        const select = screen.getByRole('combobox');
        const opts = (select as HTMLSelectElement).options;
        if (opts.length > 1) {
            fireEvent.change(select, {target: {value: opts[1].value}});
        }
    });

    it('renders draft map in CIRCLE and POLYGON modes with map clicks, radius slider, undo and clear', async () => {
        vi.spyOn(global, 'fetch').mockResolvedValue(jsonResp({defaultCenter: [21.0285, 105.8542], defaultZoom: 11}));

        function Harness({initial}: {initial: AirspaceZoneDraft}) {
            const [draft, setDraft] = React.useState(initial);
            return (
                <>
                    <AirspaceDraftMap
                        draft={draft}
                        existingZones={SAMPLE_ZONES}
                        editingZoneId={1}
                        onChange={setDraft}
                    />
                    <span data-testid="radius-val">{draft.radiusMeters}</span>
                    <span data-testid="verts-val">{draft.verticesText}</span>
                </>
            );
        }

        const circleDraft: AirspaceZoneDraft = {
            ...emptyAirspaceZoneDraft(),
            geometryType: 'CIRCLE',
            centerLat: '21.0285',
            centerLng: '105.8542',
            radiusMeters: '1000',
        };
        const {unmount} = renderWithQuery(<Harness initial={circleDraft} />);

        await waitFor(() => {
            expect(mapClickHandlers.length).toBeGreaterThan(0);
        });

        // Map click updates circle center; slider updates radius
        act(() => {
            mapClickHandlers[0]({latlng: {lat: 21.05, lng: 105.88}});
        });
        fireEvent.change(screen.getByLabelText('airspace.admin.form.radiusMeters'), {target: {value: '2500'}});
        expect(screen.getByTestId('radius-val').textContent).toBe('2500');
        unmount();

        // Polygon mode
        mapClickHandlers.length = 0;
        const polyDraft: AirspaceZoneDraft = {
            ...emptyAirspaceZoneDraft(),
            geometryType: 'POLYGON',
            verticesText: '21.01, 105.81\n21.02, 105.82\n21.03, 105.83',
        };
        renderWithQuery(<Harness initial={polyDraft} />);

        await waitFor(() => {
            expect(mapClickHandlers.length).toBeGreaterThan(0);
        });

        act(() => {
            mapClickHandlers[0]({latlng: {lat: 21.04, lng: 105.84}});
        });
        expect(screen.getByText('airspace.admin.map.vertexCount:4')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /airspace\.admin\.map\.undoVertex/}));
        expect(screen.getByText('airspace.admin.map.vertexCount:3')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /airspace\.admin\.map\.clearVertices/}));
        expect(screen.getByText('airspace.admin.map.vertexCount:0')).toBeTruthy();
    });
});

describe('MissionAirspaceAdvisor & AirspaceClearanceBadge', () => {
    it('handles unlocated, PERMIT_REQUIRED with permit toggle, BLOCKED, CLEAR and error states', async () => {
        const onChange = vi.fn();
        const {rerender} = renderWithQuery(
            <MissionAirspaceAdvisor
                form={{latitude: undefined, longitude: undefined, flightPlan: undefined}}
                onChange={onChange}
            />,
        );
        expect(screen.getByText('airspace.advisor.pickLocation')).toBeTruthy();

        // PERMIT_REQUIRED with two violations (ceiling number & unlimited, inside & distance > 0)
        vi.spyOn(global, 'fetch').mockResolvedValueOnce(
            jsonResp({
                clearance: 'PERMIT_REQUIRED',
                requiresPermit: true,
                violations: [
                    {
                        zoneId: 2,
                        code: 'RES-BD',
                        name: 'Ba Dinh Restricted',
                        zoneType: 'RESTRICTED',
                        authority: 'MOD',
                        maxAltitudeAglM: 50,
                        distanceMeters: 0,
                    },
                    {
                        zoneId: 3,
                        code: 'WRN-1',
                        name: 'River Corridor',
                        zoneType: 'WARNING',
                        authority: 'CAAV',
                        maxAltitudeAglM: null,
                        distanceMeters: 220,
                    },
                ],
            }),
        );

        const qc = new QueryClient({defaultOptions: {queries: {retry: false, gcTime: 0}}});
        rerender(
            <QueryClientProvider client={qc}>
                <MissionAirspaceAdvisor
                    form={{latitude: 21.0368, longitude: 105.8347, flightPlan: undefined}}
                    onChange={onChange}
                />
            </QueryClientProvider>,
        );

        await waitFor(() => {
            expect(screen.getByText('airspace.advisor.summary.PERMIT_REQUIRED')).toBeTruthy();
        });
        expect(screen.getByText(/Ba Dinh Restricted/)).toBeTruthy();
        expect(screen.getByText('airspace.advisor.insideZone')).toBeTruthy();
        expect(screen.getByText('airspace.advisor.ceilingUnlimited')).toBeTruthy();

        // Click Enable Permit Support
        fireEvent.click(screen.getByRole('button', {name: 'airspace.advisor.enablePermitSupport'}));
        expect(onChange).toHaveBeenCalledTimes(1);
        const updater = onChange.mock.calls[0][0];
        expect(updater({latitude: 21.0368, longitude: 105.8347, flightPlan: undefined}).flightPlan?.permitSupport).toBe(true);

        // BLOCKED state
        cleanup();
        vi.spyOn(global, 'fetch').mockResolvedValueOnce(
            jsonResp({clearance: 'BLOCKED', requiresPermit: false, violations: []}),
        );
        renderWithQuery(
            <MissionAirspaceAdvisor
                form={{latitude: 21.22, longitude: 105.8, flightPlan: undefined}}
            />,
        );
        await waitFor(() => {
            expect(screen.getByText('airspace.advisor.summary.BLOCKED')).toBeTruthy();
        });

        // Error state
        cleanup();
        vi.spyOn(global, 'fetch').mockResolvedValueOnce(jsonResp({message: 'down'}, 500));
        renderWithQuery(
            <MissionAirspaceAdvisor
                form={{latitude: 21.5, longitude: 105.5, flightPlan: undefined}}
            />,
        );
        await waitFor(() => {
            expect(screen.getByText('airspace.advisor.loadError')).toBeTruthy();
        });

        render(<AirspaceClearanceBadge clearance="CLEAR" />);
        expect(screen.getByText('airspace.clearance.CLEAR')).toBeTruthy();
    });
});
