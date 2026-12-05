import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as overlays from '@/utils/map-overlays';
import * as presentation from '@/lib/presentation';
import * as pres from '@/lib/presentation';

test('map-overlays skips non-finite coordinates and presentation renders permit timeline events across locales', () => {
    const circles = [];
    const polygons = [];
    const mockLayer = list => ({
        bindTooltip() {
            return this;
        },
        addTo() {
            list.push(true);
            return this;
        },
    });
    const mockL = {
        circle: (center, opts) => {
            circles.push({center, opts});
            return mockLayer([]);
        },
        polygon: (pts, opts) => {
            polygons.push({pts, opts});
            return mockLayer([]);
        },
    };
    const mockGroup = {clearLayers() {}};

    overlays.renderAirspaceZonesLayer(
        mockL,
        mockGroup,
        [
            {
                id: 1,
                code: 'BAD-C',
                name: 'Bad circle',
                zoneType: 'PROHIBITED',
                geometryType: 'CIRCLE',
                centerLat: Number.NaN,
                centerLng: 105.8,
                radiusMeters: 500,
                authority: 'CAAV',
                active: true,
            },
            {
                id: 2,
                code: 'ZERO-R',
                name: 'Zero radius',
                zoneType: 'RESTRICTED',
                geometryType: 'CIRCLE',
                centerLat: 21.02,
                centerLng: 105.8,
                radiusMeters: 0,
                authority: 'CAAV',
                active: true,
            },
            {
                id: 3,
                code: 'GOOD-C',
                name: 'Valid circle',
                zoneType: 'RESTRICTED',
                geometryType: 'CIRCLE',
                centerLat: 21.02,
                centerLng: 105.8,
                radiusMeters: 450,
                authority: 'CAAV',
                active: true,
            },
            {
                id: 4,
                code: 'BAD-P',
                name: 'Malformed polygon',
                zoneType: 'WARNING',
                geometryType: 'POLYGON',
                centerLat: 21.02,
                centerLng: 105.8,
                vertices: [
                    [21.01, 105.81],
                    [Number.NaN, 105.82],
                    [21.03, 105.83],
                ],
                authority: 'CAAV',
                active: true,
            },
            {
                id: 5,
                code: 'GOOD-P',
                name: 'Valid polygon',
                zoneType: 'WARNING',
                geometryType: 'POLYGON',
                centerLat: 21.02,
                centerLng: 105.8,
                vertices: [
                    [21.01, 105.81],
                    [21.02, 105.82],
                    [21.01, 105.83],
                ],
                authority: 'CAAV',
                active: true,
            },
        ],
        key => key,
        v => String(v),
    );

    assert.equal(circles.length, 1);
    assert.deepEqual(circles[0].center, [21.02, 105.8]);
    assert.equal(polygons.length, 1);
    assert.equal(polygons[0].pts.length, 3);

    for (const locale of ['vi', 'en', 'ja']) {
        presentation.setPresentationLocale(locale);
        for (const eventType of ['PERMIT_SUBMITTED', 'PERMIT_VERIFIED', 'PERMIT_REJECTED']) {
            const title = presentation.eventTitle({id: 1, eventType, createdAt: '2026-11-05T10:00:00Z'});
            assert.notEqual(title, 'Mission update');
            assert.notEqual(title, 'Cập nhật nhiệm vụ');
            assert.notEqual(title, 'ミッション更新');
        }
    }
    assert.equal(
        presentation.eventNote({
            id: 2,
            eventType: 'PERMIT_REJECTED',
            description: 'Thiếu chữ ký cơ quan cấp phép',
            createdAt: '2026-11-05T10:00:00Z',
        }),
        'Thiếu chữ ký cơ quan cấp phép',
    );

    for (const locale of ['vi', 'en', 'ja']) {
        pres.setPresentationLocale(locale);
        for (const key of [
            'PROVIDER_PROFILE',
            'MARKETPLACE_LISTING',
            'MISSION_DISPATCH',
            'PROVIDER_PAYOUT',
            'PROJECT',
            'PROJECT_SUBSCRIPTION',
            'VERIFIED',
            'PUBLISHED',
            'PAID',
        ]) {
            const out = pres.displayLabel(key);
            assert.notEqual(out, key, `${key} should be localized in ${locale}`);
        }
        const dispatchDetail = pres.auditDetail('providerId=4');
        assert.match(dispatchDetail, /#4/);
        assert.doesNotMatch(dispatchDetail, /^providerId=/);
    }
    pres.setPresentationLocale('vi');
});
