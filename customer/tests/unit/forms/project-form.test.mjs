import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as pf from '@/forms/project-form';
import * as mf from '@/forms/marketplace-forms';

test('resolveListingBadge extracts verified status and rating without exposing fleet identity', () => {
    const verified = pf.resolveListingBadge({
        providerBadge: {verified: true, ratingAvg: 4.86, reviewCount: 32},
        providerVerificationStatus: 'VERIFIED',
        officialPlatformListing: false,
        ratingAvg: 4.86,
        reviewCount: 32,
        providerDisplayName: 'Hidden Fleet LLC',
    });
    assert.equal(verified.verified, true);
    assert.equal(verified.ratingAvg, 4.86);
    assert.equal(verified.reviewCount, 32);
    assert.equal('providerDisplayName' in verified, false);

    const fallbackVerified = pf.resolveListingBadge({
        providerBadge: null,
        providerVerificationStatus: 'VERIFIED',
        officialPlatformListing: false,
        ratingAvg: 4.7,
        reviewCount: 14,
    });
    assert.equal(fallbackVerified.verified, true);
    assert.equal(fallbackVerified.ratingAvg, 4.7);
    assert.equal(fallbackVerified.reviewCount, 14);

    const unrated = pf.resolveListingBadge({
        providerBadge: null,
        providerVerificationStatus: 'PENDING_REVIEW',
        officialPlatformListing: false,
        ratingAvg: null,
        reviewCount: 0,
    });
    assert.equal(unrated.verified, false);
    assert.equal(unrated.ratingAvg, 0);
    assert.equal(unrated.reviewCount, 0);
});

test('5 Shopee order status groups, summary counts, and pre-flight cancellation guard work accurately', () => {
    assert.deepEqual(pf.ORDER_STATUS_GROUPS, [
        'PENDING',
        'SCHEDULED',
        'IN_FLIGHT',
        'DELIVERED',
        'TO_REVIEW',
    ]);

    assert.equal(pf.mapMissionToOrderStatusGroup({status: 'PENDING_CONFIRMATION'}), 'PENDING');
    assert.equal(pf.mapMissionToOrderStatusGroup({status: 'PENDING_PROVIDER'}), 'PENDING');
    assert.equal(pf.mapMissionToOrderStatusGroup({status: 'CONFIRMED'}), 'SCHEDULED');
    assert.equal(pf.mapMissionToOrderStatusGroup({status: 'SCHEDULED'}), 'SCHEDULED');
    assert.equal(pf.mapMissionToOrderStatusGroup({status: 'IN_PROGRESS'}), 'IN_FLIGHT');
    assert.equal(pf.mapMissionToOrderStatusGroup({status: 'IN_FLIGHT'}), 'IN_FLIGHT');
    assert.equal(pf.mapMissionToOrderStatusGroup({status: 'DELIVERED', reviewed: false}), 'TO_REVIEW');
    assert.equal(pf.mapMissionToOrderStatusGroup({status: 'COMPLETED', reviewed: true}), 'DELIVERED');
    assert.equal(pf.mapMissionToOrderStatusGroup({status: 'REVIEWED'}), 'DELIVERED');
    assert.equal(pf.mapMissionToOrderStatusGroup({status: 'CANCELLED'}), null);

    assert.equal(pf.canCancelCustomerOrder('PENDING_CONFIRMATION'), true);
    assert.equal(pf.canCancelCustomerOrder('SCHEDULED'), true);
    assert.equal(pf.canCancelCustomerOrder('READY'), true);
    assert.equal(pf.canCancelCustomerOrder('IN_FLIGHT'), false);
    assert.equal(pf.canCancelCustomerOrder('IN_PROGRESS'), false);
    assert.equal(pf.canCancelCustomerOrder('DELIVERED'), false);
    assert.equal(pf.canCancelCustomerOrder('CANCELLED'), false);

    const summary = pf.summarizeOrdersFromMissions([
        {status: 'PENDING_CONFIRMATION'},
        {status: 'SCHEDULED'},
        {status: 'READY'},
        {status: 'IN_PROGRESS'},
        {status: 'DELIVERED', reviewed: false},
        {status: 'REVIEWED'},
    ]);
    assert.deepEqual(summary, {
        pending: 1,
        scheduled: 2,
        inFlight: 1,
        delivered: 1,
        toReview: 1,
    });
});

test('GeoJSON polygon conversion round-trips flight plans and validates project/subscription inputs', () => {
    const vertices = [
        [10.728, 106.701],
        [10.728, 106.712],
        [10.736, 106.712],
        [10.736, 106.701],
    ];
    const geoJson = pf.verticesToGeoJsonPolygon(vertices);
    assert.ok(geoJson);
    const parsed = JSON.parse(geoJson);
    assert.equal(parsed.type, 'Polygon');
    assert.equal(parsed.coordinates[0].length, 5);

    const roundTrip = pf.geoJsonPolygonToVertices(geoJson);
    assert.equal(roundTrip.length, 4);
    assert.ok(Math.abs(roundTrip[0][0] - 10.728) < 1e-5);
    assert.ok(Math.abs(roundTrip[0][1] - 106.701) < 1e-5);

    const circleGeo = pf.circleToGeoJsonPolygon(21.0285, 105.8542, 250);
    assert.ok(circleGeo);
    const planFromGeo = pf.geoJsonToFlightPlan(circleGeo);
    assert.equal(planFromGeo.areaType, 'POLYGON');
    assert.ok(planFromGeo.vertices.length >= 3);

    assert.equal(pf.validateProjectInput({name: 'A', province: 'Hà Nội'}), 'project_name_required');
    assert.equal(pf.validateProjectInput({name: 'Dự án khu công nghiệp', province: ''}), 'project_province_required');
    assert.equal(pf.validateProjectInput({name: 'Dự án khu công nghiệp', province: 'Bắc Ninh'}), null);

    assert.equal(
        pf.validateSubscriptionBooking({
            listingId: 1,
            areaGeoJson: '',
            scheduleType: 'ONCE',
            startDate: '2026-12-01',
            units: 2,
        }),
        'area_required',
    );
    assert.equal(
        pf.validateSubscriptionBooking({
            listingId: 1,
            areaGeoJson: geoJson,
            scheduleType: 'WEEKLY',
            startDate: '2026-12-01',
            units: 2,
        }),
        null,
    );

    assert.equal(mf.estimateBookingSubtotal(1_500_000, 1, 3), 4_500_000);

    assert.equal(pf.formatTrackingLink(null), '—');
    assert.equal(pf.formatTrackingLink({sent: 0, delivered: 0, lost: 0, lossPct: 0, averageLatencyMs: 0}), '—');
    assert.equal(pf.formatTrackingLink('Ổn định'), 'Ổn định');
    assert.equal(pf.formatTrackingLink({sent: 10, delivered: 10, lost: 0, lossPct: 0, averageLatencyMs: 0}), '100%');
    assert.equal(pf.formatTrackingLink({sent: 10, delivered: 9, lost: 1, lossPct: 10, averageLatencyMs: 24}), '90% · 24ms');
    assert.doesNotMatch(pf.formatTrackingLink({lossPct: 0}), /object/i);

    assert.equal(
        pf.sanitizeMarketplaceText('Khảo sát RTK (minh hoạ) chuẩn cao'),
        'Khảo sát GNSS — minh hoạ chuẩn cao',
    );

    assert.deepEqual(
        pf.describeOrderRealtimeToast({missionId: 12, status: 'IN_FLIGHT', statusGroup: 'IN_FLIGHT'}),
        {dedupeKey: '12:IN_FLIGHT:IN_FLIGHT', tone: 'info'},
    );
    assert.deepEqual(
        pf.describeOrderRealtimeToast({missionId: 12, status: 'DELIVERED', statusGroup: 'TO_REVIEW'}),
        {dedupeKey: '12:DELIVERED:TO_REVIEW', tone: 'success'},
    );
    assert.deepEqual(
        pf.describeOrderRealtimeToast({missionId: 12, status: 'CANCELLED', statusGroup: 'PENDING'}),
        {dedupeKey: '12:CANCELLED:PENDING', tone: 'warning'},
    );

    assert.equal(
        pf.sanitizeMarketplaceName('Khảo sát địa hình RTK — minh hoạ'),
        'Khảo sát địa hình GNSS',
    );
    assert.equal(
        pf.sanitizeMarketplaceName('Quay chụp công trình (minh hoạ)'),
        'Quay chụp công trình',
    );

    const seo = pf.formatListingSeoMeta({
        title: 'Khảo sát địa hình RTK (minh hoạ)',
        summary: 'Bình đồ trực giao độ nét cao',
        description: 'Chi tiết kỹ thuật',
        province: 'Bắc Ninh',
        missionType: 'AREA_INSPECTION',
        coverImageUrl: null,
        basePriceVnd: 3_500_000,
        providerDisplayName: 'Đội bay Bí mật',
    });
    assert.equal(seo.title, 'Khảo sát địa hình GNSS');
    assert.doesNotMatch(seo.title, /Đội bay Bí mật|RTK|minh hoạ/i);
    assert.doesNotMatch(seo.description, /Đội bay Bí mật|RTK|\(minh hoạ\)/i);
    assert.equal(seo.imageUrl, '/images/services/aerial-inspection-grid.webp');

    const customCoverSeo = pf.formatListingSeoMeta({
        title: 'Quay phim tiến độ công trình',
        summary: '',
        description: '',
        province: 'Đà Nẵng',
        missionType: 'AERIAL_RECORDING',
        coverImageUrl: 'https://cdn.example.com/uav-cover.webp',
        basePriceVnd: 2_000_000,
    });
    assert.equal(customCoverSeo.imageUrl, 'https://cdn.example.com/uav-cover.webp');
    assert.match(customCoverSeo.description, /Đối tác đã xác minh UAV PAS tại Đà Nẵng/);
});
