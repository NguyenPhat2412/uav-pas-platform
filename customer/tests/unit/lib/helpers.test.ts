// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {buildQueryString, formatFileSize, formatShortDate, formatTelemetryNumber, translateMessage} from '@/lib/format';
import {DEFAULT_PLATFORM_MAP_CONFIG, parsePlatformMapConfig, syncScaleControl} from '@/lib/map-config';
import {resolveEntityCoverImage} from '@/lib/marketplace/cover-resolver';
import {iconNameForMissionType, SERVICE_CATEGORIES, WEB_SERVICE_CATEGORIES} from '@/lib/marketplace/service-categories';
import {activeDestination} from '@/lib/navigation';
import {
    auditDetail,
    displayLabel,
    eventNote,
    eventTitle,
    formatDate,
    getPresentationLocale,
    missionHint,
    permissionLabel,
    planName,
    portalLabel,
    serviceName,
    setPresentationLocale,
    settingLabel,
} from '@/lib/presentation';
import {afterSuccess, createQueryClient, queryKeys} from '@/lib/query';
import {parseRecentPages, readRecentPages, rememberRecentPage} from '@/lib/recent-pages';
import {
    parseEntityId,
    resolveServiceIdFromParam,
    resolveStationIdFromParam,
    resolveUavIdFromParam,
    slugifyText,
    toMissionSlug,
    toServiceSlug,
    toStationSlug,
    toUavSlug,
    toUserSlug,
} from '@/lib/url-slugs';
import {claimWelcome, clearWelcomeFlags} from '@/lib/welcome-flag';
import {
    closeOtherWorkspaceTabs,
    closeWorkspaceTab,
    openWorkspaceTab,
    readWorkspaceTabs,
    withPinnedTab,
    writeWorkspaceTabs,
} from '@/lib/workspace-tabs';

describe('customer src/lib helpers', () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        setPresentationLocale('vi');
    });

    it('format.ts handles query strings, telemetry rounding, short dates, and file sizes', () => {
        expect(translateMessage(undefined, 'k', 'Fallback')).toBe('Fallback');
        expect(translateMessage((k) => `tr:${k}`, 'k', 'Fallback')).toBe('tr:k');
        expect(buildQueryString({a: 'x', b: 0, c: false, d: '', e: null, f: undefined})).toBe('a=x&b=0&c=false');
        const fmtNum = (n: number) => String(n);
        expect(formatTelemetryNumber(12.345, fmtNum, 2)).toBe('12.35');
        expect(formatTelemetryNumber(null, fmtNum)).toBe('—');
        expect(formatShortDate(null, () => 'x')).toBe('—');
        expect(formatShortDate('invalid-date', () => 'x')).toBe('—');
        expect(formatShortDate('2026-05-01T00:00:00Z', (v) => `d:${v.slice(0, 10)}`)).toBe('d:2026-05-01');
        expect(formatFileSize(500, fmtNum)).toBe('500 B');
        expect(formatFileSize(12_400, fmtNum)).toBe('12 KB');
        expect(formatFileSize(2_500_000, fmtNum)).toBe('2.5 MB');
        expect(formatFileSize(1_500_000_000, fmtNum)).toBe('1.5 GB');
    });

    it('map-config parses bounded platform settings and manages Leaflet scale control', () => {
        expect(parsePlatformMapConfig(null)).toEqual(DEFAULT_PLATFORM_MAP_CONFIG);
        expect(parsePlatformMapConfig({
            'map.default_basemap': 'satellite',
            'map.default_center_lat': '10.77',
            'map.default_center_lng': '106.70',
            'map.default_zoom': '15.4',
            'map.show_scale_bar': 'false',
            'map.show_station_radius': 'false',
            'map.station_coverage_radius_m': '8000',
        })).toEqual({
            defaultBasemap: 'satellite',
            defaultCenter: [10.77, 106.7],
            defaultZoom: 15,
            showScaleBar: false,
            showStationRadius: false,
            stationCoverageRadiusMeters: 8000,
        });
        expect(parsePlatformMapConfig({'map.default_basemap': 'bogus', 'map.default_zoom': '99'}).defaultZoom)
            .toBe(DEFAULT_PLATFORM_MAP_CONFIG.defaultZoom);

        const remove = vi.fn();
        const addTo = vi.fn(() => ({remove}));
        const L = {control: {scale: vi.fn(() => ({addTo}))}} as unknown as typeof import('leaflet');
        const map = {} as import('leaflet').Map;
        const ref: {current: import('leaflet').Control.Scale | null} = {current: null};
        syncScaleControl(L, map, ref, true);
        expect(ref.current).not.toBeNull();
        syncScaleControl(L, map, ref, false);
        expect(remove).toHaveBeenCalledTimes(1);
        expect(ref.current).toBeNull();
    });

    it('marketplace cover resolver, service categories, navigation, and query helpers work across variants', async () => {
        expect(resolveEntityCoverImage('Phun thuốc nông nghiệp')).toContain('agri-spraying');
        expect(resolveEntityCoverImage('Cây trồng đa phổ')).toContain('crop-multispectral');
        expect(resolveEntityCoverImage('Kiểm tra điện mặt trời')).toContain('solar-thermal');
        expect(resolveEntityCoverImage('Kiểm tra cầu cảng')).toContain('bridge-inspection');
        expect(resolveEntityCoverImage('Bản đồ trực giao 2D')).toContain('ortho-2d-map');
        expect(resolveEntityCoverImage('Quay tiến độ 4K')).toContain('construction-4k');
        expect(resolveEntityCoverImage('Thuê tổ lái')).toContain('wet-lease-crew');
        expect(resolveEntityCoverImage('Thuê thiết bị dry')).toContain('dry-lease-hardware');
        expect(resolveEntityCoverImage('Other')).toContain('urban-3d-model');

        expect(WEB_SERVICE_CATEGORIES.length).toBe(SERVICE_CATEGORIES.length + 1);
        expect(iconNameForMissionType('AREA_INSPECTION')).toBe('Map');
        expect(iconNameForMissionType('DATA_COLLECTION')).toBe('Zap');
        expect(iconNameForMissionType('AERIAL_RECORDING')).toBe('Camera');
        expect(iconNameForMissionType('UAV_RENTAL')).toBe('Plane');
        expect(iconNameForMissionType('OTHER')).toBe('Package');

        const nav = [{href: '/'}, {href: '/customer'}, {href: '/customer/missions'}];
        expect(activeDestination(nav, '/customer/missions/15/')?.href).toBe('/customer/missions');
        expect(activeDestination(nav, '/unknown', 'customer')?.href).toBe('/customer');

        const qc = createQueryClient();
        expect(qc.getDefaultOptions().queries?.staleTime).toBe(30_000);
        expect(queryKeys.list(undefined, 'missions', 2)).toEqual(['session', 'anonymous', 'missions', 'list', 2]);
        expect(queryKeys.detail(7, 'missions', 9)).toEqual(['session', 7, 'missions', 'detail', 9]);
        expect(queryKeys.history(7, 'missions', 9)).toEqual(['session', 7, 'missions', 'history', 9]);
        expect(queryKeys.feature(7, 'missions')).toEqual(['session', 7, 'missions']);

        const order: string[] = [];
        const cb = afterSuccess({onSuccess: async () => { order.push('caller'); }}, async () => { order.push('effect'); });
        await cb('ok', undefined, undefined as never, undefined as never);
        expect(order).toEqual(['effect', 'caller']);
    });

    it('presentation.ts localizes labels, audit details, hints, timeline events, plans, permissions, and settings across vi/en/ja', () => {
        for (const loc of ['vi', 'en', 'ja'] as const) {
            setPresentationLocale(loc);
            expect(getPresentationLocale()).toBe(loc);
            expect(displayLabel('IN_PROGRESS')).toBeTruthy();
            expect(displayLabel(null)).toBe('—');
            expect(auditDetail(null)).toBe('—');
            expect(auditDetail('Updated fields: fullName, phoneNumber')).toBeTruthy();
            expect(auditDetail('MATERIALS_UPDATED lines=3 totalVND=1500000')).toContain('3');
            expect(auditDetail('ADVANCED order=7')).toContain('#7');
            expect(auditDetail('CREATE: item-1')).toContain('item-1');
            expect(serviceName({code: 'UAV_RENTAL', name: 'Basic UAV Rental'})).toBe(displayLabel('UAV_RENTAL'));
            expect(serviceName({code: 'CUSTOM', name: 'Custom Service'})).toBe('Custom Service');
            expect(formatDate(undefined)).toBeTruthy();
            expect(formatDate('not-a-date')).toBeTruthy();
            expect(formatDate('2026-05-01T10:00:00Z')).toMatch(/2026/);
            expect(missionHint('READY')).toBeTruthy();
            expect(missionHint('UNKNOWN_STATUS')).toBeTruthy();
            expect(eventTitle({eventType: 'STATUS_CHANGED', newStatus: 'COMPLETED'} as never)).toBe(displayLabel('COMPLETED'));
            expect(eventTitle({eventType: 'CREATED'} as never)).toBeTruthy();
            expect(eventTitle({eventType: 'UNKNOWN_EVT'} as never)).toBeTruthy();
            expect(planName('Gói Tiêu Chuẩn (Basic)')).toBeTruthy();
            expect(planName(undefined)).toBe('—');
            expect(permissionLabel('MISSION_CREATE')).toBeTruthy();
            expect(settingLabel('billing.currency')).toBeTruthy();
            expect(portalLabel('customer')).toBeTruthy();
        }
        expect(eventNote({eventType: 'REJECTED', description: 'Weather'} as never)).toBe('Weather');
        expect(eventNote({eventType: 'CREATED', description: 'Internal'} as never)).toBeUndefined();
    });

    it('url-slugs, recent-pages, welcome-flag, and workspace-tabs preserve bounds and deduplication', () => {
        expect(slugifyText('Khảo sát Đắk Lắk — 2026!')).toBe('khao-sat-dak-lak-2026');
        expect(slugifyText(null)).toBe('');
        expect(parseEntityId('42')).toBe(42);
        expect(parseEntityId('msn-2026-0042-42')).toBe(42);
        expect(parseEntityId('0')).toBeNaN();
        expect(parseEntityId('no-id')).toBeNaN();
        expect(toMissionSlug({id: 5, code: 'MSN-05'})).toBe('msn-05-5');
        expect(toUserSlug({id: 3, fullName: 'Nguyễn An'})).toBe('nguyen-an-3');
        expect(toUavSlug({id: 9, serialNumber: 'M350-01'})).toBe('m350-01-9');
        expect(toStationSlug({id: 2, name: 'Trạm Hà Nội'})).toBe('tram-ha-noi-2');
        expect(toServiceSlug({id: 4, code: 'AREA_INSPECTION'})).toBe('area-inspection-4');

        const catalogue = [{id: 2, code: 'AREA_INSPECTION', name: 'Area Inspection'}];
        expect(resolveServiceIdFromParam(null)).toBeUndefined();
        expect(resolveServiceIdFromParam('area-inspection', null, catalogue)).toBe(2);
        expect(resolveServiceIdFromParam('custom-9', null, catalogue)).toBe(9);
        expect(resolveServiceIdFromParam('unknown', null, catalogue)).toBe(-1);

        expect(resolveUavIdFromParam(null)).toBe('');
        expect(resolveUavIdFromParam('m350-01', null, [{id: 9, serialNumber: 'M350-01'}])).toBe('9');
        expect(resolveUavIdFromParam('uav-12')).toBe('12');
        expect(resolveUavIdFromParam('bad')).toBe('');

        expect(resolveStationIdFromParam(null)).toBeUndefined();
        expect(resolveStationIdFromParam('st-hn', [{id: 5, code: 'ST-HN'}])).toBe(5);
        expect(resolveStationIdFromParam('station-7')).toBe(7);
        expect(resolveStationIdFromParam('bad')).toBeUndefined();

        expect(parseRecentPages('not-json')).toEqual([]);
        for (let i = 1; i <= 8; i++) rememberRecentPage('k', `/p/${i}`);
        expect(readRecentPages('k')).toHaveLength(6);
        expect(readRecentPages('k')[0]).toBe('/p/8');
        rememberRecentPage('k', '/p/5');
        expect(readRecentPages('k')[0]).toBe('/p/5');

        expect(claimWelcome(42)).toBe(true);
        expect(claimWelcome(42)).toBe(false);
        clearWelcomeFlags();
        expect(claimWelcome(42)).toBe(true);

        const pinned = '/customer/dashboard';
        let tabs = withPinnedTab([], pinned);
        expect(tabs).toEqual([{href: pinned, path: pinned}]);
        tabs = openWorkspaceTab(tabs, {href: '/a', path: '/a/1'}, pinned, 2);
        tabs = openWorkspaceTab(tabs, {href: '/b', path: '/b/1'}, pinned, 2);
        expect(tabs).toEqual([{href: pinned, path: pinned}, {href: '/b', path: '/b/1'}]);
        tabs = openWorkspaceTab(tabs, {href: '/b', path: '/b/2'}, pinned, 3);
        expect(tabs[1].path).toBe('/b/2');
        tabs = openWorkspaceTab(tabs, {href: '/c', path: '/c'}, pinned, 3);
        expect(closeWorkspaceTab(tabs, pinned, pinned, pinned).tabs).toBe(tabs);
        expect(closeWorkspaceTab(tabs, '/b', '/b', pinned)).toEqual({
            tabs: [{href: pinned, path: pinned}, {href: '/c', path: '/c'}],
            next: '/c',
        });
        expect(closeOtherWorkspaceTabs(tabs, pinned, '/c')).toEqual([
            {href: pinned, path: pinned},
            {href: '/c', path: '/c'},
        ]);
        writeWorkspaceTabs('wt', tabs);
        expect(readWorkspaceTabs('wt')).toEqual(tabs);
    });
});
