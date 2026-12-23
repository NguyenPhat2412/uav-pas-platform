import {describe, expect, test} from 'vitest';
import {
    ORDER_STATUS_GROUPS,
    PROJECT_SCHEDULE_TYPES,
    canCancelCustomerOrder,
    circleToGeoJsonPolygon,
    describeOrderRealtimeToast,
    flightPlanToGeoJson,
    formatListingSeoMeta,
    formatTrackingLink,
    geoJsonPolygonToVertices,
    geoJsonToFlightPlan,
    mapMissionToOrderStatusGroup,
    resolveListingBadge,
    sanitizeMarketplaceName,
    sanitizeMarketplaceText,
    summarizeOrdersFromMissions,
    validateProjectInput,
    validateSubscriptionBooking,
    verticesToGeoJsonPolygon,
} from '@/shared/forms/project-form';

describe('shared/forms/project-form', () => {
    test('resolves listing badges, maps mission statuses to Shopee order groups, checks cancel rules, and summarizes counts', () => {
        expect(ORDER_STATUS_GROUPS).toHaveLength(5);
        expect(PROJECT_SCHEDULE_TYPES).toEqual(['ONCE', 'WEEKLY', 'MONTHLY']);

        expect(
            resolveListingBadge({
                providerBadge: {verified: true, ratingAvg: 4.9, reviewCount: 18},
                providerVerificationStatus: 'DRAFT',
                officialPlatformListing: false,
                ratingAvg: 0,
                reviewCount: 0,
            }),
        ).toEqual({verified: true, ratingAvg: 4.9, reviewCount: 18});

        expect(
            resolveListingBadge({
                providerVerificationStatus: 'VERIFIED',
                officialPlatformListing: false,
                ratingAvg: 4.5,
                reviewCount: 4,
            }),
        ).toEqual({verified: true, ratingAvg: 4.5, reviewCount: 4});

        expect(mapMissionToOrderStatusGroup({status: 'DRAFT', statusGroup: 'SCHEDULED'} as never)).toBe('SCHEDULED');
        expect(mapMissionToOrderStatusGroup({status: 'PENDING_CONFIRMATION'} as never)).toBe('PENDING');
        expect(mapMissionToOrderStatusGroup({status: 'READY'} as never)).toBe('SCHEDULED');
        expect(mapMissionToOrderStatusGroup({status: 'IN_FLIGHT'} as never)).toBe('IN_FLIGHT');
        expect(mapMissionToOrderStatusGroup({status: 'DELIVERED', reviewed: false} as never)).toBe('TO_REVIEW');
        expect(mapMissionToOrderStatusGroup({status: 'COMPLETED', reviewed: true} as never)).toBe('DELIVERED');
        expect(mapMissionToOrderStatusGroup({status: 'REVIEWED'} as never)).toBe('DELIVERED');
        expect(mapMissionToOrderStatusGroup({status: 'CANCELLED'} as never)).toBeNull();

        expect(canCancelCustomerOrder('READY')).toBe(true);
        expect(canCancelCustomerOrder('IN_PROGRESS')).toBe(false);
        expect(canCancelCustomerOrder(null)).toBe(false);

        expect(
            summarizeOrdersFromMissions([
                {status: 'DRAFT'},
                {status: 'CONFIRMED'},
                {status: 'IN_PROGRESS'},
                {status: 'COMPLETED', reviewed: true},
                {status: 'COMPLETED', reviewed: false},
                {status: 'FAILED'},
            ] as never),
        ).toEqual({pending: 1, scheduled: 1, inFlight: 1, delivered: 1, toReview: 1});
    });

    test('round-trips polygons, circles, and flight plans to/from GeoJSON cleanly', () => {
        expect(verticesToGeoJsonPolygon([[21, 105], [21.1, 105]])).toBe('');

        const polyStr = verticesToGeoJsonPolygon([
            [21.01, 105.51],
            [21.02, 105.52],
            [21.01, 105.53],
        ]);
        const parsed = geoJsonPolygonToVertices(polyStr);
        expect(parsed).toEqual([
            [21.01, 105.51],
            [21.02, 105.52],
            [21.01, 105.53],
        ]);

        // Feature wrapper also parses cleanly
        const featureStr = JSON.stringify({type: 'Feature', geometry: JSON.parse(polyStr)});
        expect(geoJsonPolygonToVertices(featureStr)).toHaveLength(3);
        expect(geoJsonPolygonToVertices('invalid')).toEqual([]);
        expect(geoJsonPolygonToVertices('')).toEqual([]);
        expect(geoJsonPolygonToVertices('{"type":"Point"}')).toEqual([]);

        expect(circleToGeoJsonPolygon(Number.NaN, 105)).toBe('');
        const circleGeo = circleToGeoJsonPolygon(21.01, 105.52, 100);
        expect(geoJsonPolygonToVertices(circleGeo)).toHaveLength(8);

        expect(flightPlanToGeoJson(null)).toBe('');
        expect(flightPlanToGeoJson({areaType: 'POLYGON', vertices: parsed} as never)).toBe(polyStr);
        expect(flightPlanToGeoJson({areaType: 'CIRCLE', vertices: [[21.01, 105.52]], radiusMeters: 150} as never)).toContain('Polygon');
        expect(flightPlanToGeoJson({areaType: 'POINT', vertices: [], takeoffLatitude: 21.01, takeoffLongitude: 105.52} as never)).toContain('Polygon');
        expect(flightPlanToGeoJson({areaType: 'POINT', vertices: []} as never)).toBe('');

        const hydratedPlan = geoJsonToFlightPlan(polyStr);
        expect(hydratedPlan.vertices).toHaveLength(3);
        expect(hydratedPlan.takeoffLatitude).toBe(21.01);
        expect(geoJsonToFlightPlan(null).vertices).toEqual([]);
    });

    test('validates project & subscription inputs, formats tracking links, sanitizes copy, classifies toasts, and builds SEO meta', () => {
        expect(validateProjectInput({name: 'A', province: 'Ha Noi'} as never)).toBe('project_name_required');
        expect(validateProjectInput({name: 'Solar Farm', province: ' '} as never)).toBe('project_province_required');
        expect(validateProjectInput({name: 'Solar Farm', province: 'Ha Noi'} as never)).toBeNull();

        expect(validateSubscriptionBooking({listingId: 0, areaGeoJson: '{}', startDate: '2026-12-10', units: 2} as never)).toBe('listing_required');
        expect(validateSubscriptionBooking({listingId: 1, areaGeoJson: ' ', startDate: '2026-12-10', units: 2} as never)).toBe('area_required');
        expect(validateSubscriptionBooking({listingId: 1, areaGeoJson: '{}', startDate: ' ', units: 2} as never)).toBe('start_date_required');
        expect(validateSubscriptionBooking({listingId: 1, areaGeoJson: '{}', startDate: '2026-12-10', units: 0} as never)).toBe('units_required');
        expect(validateSubscriptionBooking({listingId: 1, areaGeoJson: '{}', startDate: '2026-12-10', units: 2} as never)).toBeNull();

        expect(formatTrackingLink(null)).toBe('—');
        expect(formatTrackingLink('  4G  ')).toBe('4G');
        expect(formatTrackingLink('   ')).toBe('—');
        expect(formatTrackingLink(92.6)).toBe('93%');
        expect(formatTrackingLink(Number.NaN)).toBe('—');
        expect(formatTrackingLink({sent: 10, lossPct: 3.4, averageLatencyMs: 24.6})).toBe('97% · 25ms');
        expect(formatTrackingLink({sent: 10, lossPct: 0, averageLatencyMs: 0})).toBe('100%');
        expect(formatTrackingLink({sent: 0, lossPct: 0, averageLatencyMs: 0})).toBe('—');

        expect(sanitizeMarketplaceText('Mavic RTK (minh hoạ)')).toBe('Mavic GNSS — minh hoạ');
        expect(sanitizeMarketplaceText(null)).toBe('');
        expect(sanitizeMarketplaceName('DJI M350 RTK — minh hoạ')).toBe('DJI M350 GNSS');
        expect(sanitizeMarketplaceName(null)).toBe('');

        expect(describeOrderRealtimeToast({missionId: 5, status: 'FAILED'})).toEqual({dedupeKey: '5:FAILED:', tone: 'warning'});
        expect(describeOrderRealtimeToast({missionId: 5, status: 'DELIVERED', statusGroup: 'TO_REVIEW'})).toEqual({
            dedupeKey: '5:DELIVERED:TO_REVIEW',
            tone: 'success',
        });
        expect(describeOrderRealtimeToast({missionId: 5, status: 'IN_FLIGHT'})).toEqual({dedupeKey: '5:IN_FLIGHT:', tone: 'info'});

        const seo = formatListingSeoMeta({
            title: 'Khảo sát RTK — minh hoạ',
            summary: 'A'.repeat(200),
            description: '',
            province: 'Hà Nội',
            missionType: 'AREA_INSPECTION',
            coverImageUrl: 'https://cdn.uav.vn/cover.jpg',
            basePriceVnd: 1_500_000,
        });
        expect(seo.title).toBe('Khảo sát GNSS');
        expect(seo.description.length).toBeLessThanOrEqual(165);
        expect(seo.description.endsWith('…')).toBe(true);
        expect(seo.imageUrl).toBe('https://cdn.uav.vn/cover.jpg');

        const fallbackSeo = formatListingSeoMeta({
            title: '',
            summary: '',
            description: '',
            province: '',
            missionType: 'OTHER',
            coverImageUrl: 'javascript:alert(1)',
            basePriceVnd: 0,
        });
        expect(fallbackSeo.title).toBe('Chi tiết dịch vụ UAV');
        expect(fallbackSeo.imageUrl).toBe('/images/services/uav-rental-fleet.webp');
    });
});
