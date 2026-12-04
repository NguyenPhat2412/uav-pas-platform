package com.uav.platform.common.util;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class GeoDistanceTest {

    @Test
    void hanoiToHoChiMinhCityIsAbout1140Km() {
        double meters = GeoDistance.haversineMeters(21.0285, 105.8542, 10.7769, 106.7009);

        assertEquals(1_140_000, meters, 5_000);
        assertEquals(
                Math.round(meters / 100.0) / 10.0,
                VietnamProvinceCoordinates.haversineKm(21.0285, 105.8542, 10.7769, 106.7009));
    }

    @Test
    void samePointIsZeroAndAntipodalPointsAreHalfTheEarthNotNaN() {
        assertEquals(0.0, GeoDistance.haversineMeters(16.05, 108.2, 16.05, 108.2));
        assertEquals(
                Math.PI * GeoDistance.EARTH_RADIUS_M, GeoDistance.haversineMeters(0, 0, 0, 180), 1);
    }
}
