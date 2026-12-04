package com.uav.platform.common.util;

/** Great-circle distance on the mean Earth sphere, shared by dispatch, airspace and telemetry. */
public final class GeoDistance {
    /** IUGG mean Earth radius. */
    public static final double EARTH_RADIUS_M = 6_371_008.8;

    private GeoDistance() {}

    public static double haversineMeters(double lat1, double lng1, double lat2, double lng2) {
        double sinLat = Math.sin(Math.toRadians(lat2 - lat1) / 2.0);
        double sinLng = Math.sin(Math.toRadians(lng2 - lng1) / 2.0);
        double a =
                sinLat * sinLat
                        + Math.cos(Math.toRadians(lat1))
                                * Math.cos(Math.toRadians(lat2))
                                * sinLng
                                * sinLng;
        // Clamp: rounding can push a just above 1 for antipodal points, making sqrt(1 - a) NaN.
        return 2.0 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0.0, 1.0 - a)));
    }
}
