package com.uav.platform.common.util;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Shared coordinate lookup for Vietnam's 34 provinces (from 1 July 2025, plus the merged-away names) and lightweight GeoJSON centroid extraction so
 * project subscriptions and fleet dispatch always have deterministic geographic coordinates.
 */
public final class VietnamProvinceCoordinates {

    private static final double[] DEFAULT_VN_CENTER = {21.0285, 105.8542};

    /** Mainland Vietnam bounding box used to reject bookings outside the service country. */
    public static final double VN_MIN_LAT = 8.0;

    public static final double VN_MAX_LAT = 23.5;
    public static final double VN_MIN_LNG = 102.0;
    public static final double VN_MAX_LNG = 110.0;

    private static final Pattern LON_LAT_PAIR =
            Pattern.compile(
                    "\\[\\s*(-?\\d+(?:\\.\\d+)?)\\s*,\\s*(-?\\d+(?:\\.\\d+)?)\\s*(?:,\\s*-?\\d+(?:\\.\\d+)?\\s*)?\\]");

    private static final Map<String, double[]> PROVINCE_COORDS = new LinkedHashMap<>();

    static {
        // Merged-away provinces (before 1 July 2025) at their old capitals: older addresses and
        // seed
        // data still name them, and their own capital is closer than the new province's seat.
        put("ha giang", 22.8233, 104.9836);
        put("yen bai", 21.7229, 104.9113);
        put("bac kan", 22.1470, 105.8348);
        put("vinh phuc", 21.3089, 105.6049);
        put("hoa binh", 20.8133, 105.3383);
        put("bac giang", 21.2731, 106.1946);
        put("thai binh", 20.4463, 106.3366);
        put("hai duong", 20.9373, 106.3146);
        put("ha nam", 20.5411, 105.9139);
        put("nam dinh", 20.4200, 106.1683);
        put("quang binh", 17.4689, 106.6223);
        put("quang nam", 15.5736, 108.4740);
        put("kon tum", 14.3545, 108.0076);
        put("binh dinh", 13.7830, 109.2197);
        put("ninh thuan", 11.5643, 108.9886);
        put("dak nong", 12.0045, 107.6907);
        put("binh thuan", 10.9289, 108.1021);
        put("phu yen", 13.0955, 109.3209);
        put("binh duong", 10.9804, 106.6519);
        put("ba ria vung tau", 10.5417, 107.2429);
        put("vung tau", 10.3460, 107.0843);
        put("binh phuoc", 11.5349, 106.8832);
        put("long an", 10.5331, 106.4113);
        put("soc trang", 9.6025, 105.9739);
        put("hau giang", 9.7845, 105.4701);
        put("ben tre", 10.2434, 106.3756);
        put("tra vinh", 9.9347, 106.3455);
        put("tien giang", 10.3600, 106.3600);
        put("bac lieu", 9.2941, 105.7278);
        put("kien giang", 10.0125, 105.0809);

        // The 34 provinces and cities from 1 July 2025, at their administrative seats.
        put("ha noi", 21.0285, 105.8542);
        put("hue", 16.4637, 107.5909);
        put("thua thien hue", 16.4637, 107.5909);
        put("hai phong", 20.8449, 106.6881);
        put("da nang", 16.0544, 108.2022);
        put("ho chi minh", 10.7769, 106.7009);
        put("hcm", 10.7769, 106.7009);
        put("tphcm", 10.7769, 106.7009);
        put("sai gon", 10.7769, 106.7009);
        put("can tho", 10.0452, 105.7469);
        put("lai chau", 22.3964, 103.4582);
        put("dien bien", 21.3860, 103.0230);
        put("son la", 21.3256, 103.9188);
        put("lang son", 21.8537, 106.7610);
        put("cao bang", 22.6657, 106.2570);
        put("quang ninh", 20.9599, 107.0425);
        put("thanh hoa", 19.8067, 105.7852);
        put("nghe an", 18.6796, 105.6813);
        put("ha tinh", 18.3428, 105.9057);
        put("tuyen quang", 21.8236, 105.2140);
        put("lao cai", 21.7229, 104.9113);
        put("thai nguyen", 21.5942, 105.8482);
        put("phu tho", 21.3227, 105.4019);
        put("bac ninh", 21.2731, 106.1946);
        put("hung yen", 20.6464, 106.0511);
        put("ninh binh", 20.2506, 105.9745);
        put("quang tri", 17.4689, 106.6223);
        put("quang ngai", 15.1214, 108.8044);
        put("gia lai", 13.7830, 109.2197);
        put("khanh hoa", 12.2388, 109.1967);
        put("lam dong", 11.9404, 108.4583);
        put("dak lak", 12.6667, 108.0500);
        put("dong nai", 10.9574, 106.8426);
        put("tay ninh", 10.5331, 106.4113);
        put("vinh long", 10.2537, 105.9722);
        put("dong thap", 10.3600, 106.3600);
        put("ca mau", 9.1769, 105.1524);
        put("an giang", 10.0125, 105.0809);
    }

    private VietnamProvinceCoordinates() {}

    private static void put(String key, double lat, double lng) {
        PROVINCE_COORDS.put(key, new double[] {lat, lng});
    }

    public static boolean isInsideVietnam(double lat, double lng) {
        return lat >= VN_MIN_LAT && lat <= VN_MAX_LAT && lng >= VN_MIN_LNG && lng <= VN_MAX_LNG;
    }

    public static double[] resolveForProvince(String province) {
        String norm = normalize(province);
        if (norm.isEmpty()) {
            return DEFAULT_VN_CENTER.clone();
        }
        double[] exact = PROVINCE_COORDS.get(norm);
        if (exact != null) {
            return exact.clone();
        }
        // Whole words only ("an" is not "da nang"), and the name that ends last wins: addresses run
        // from ward to province, so in "Phường Hòa Bình, TP Hồ Chí Minh" the province is HCM.
        String padded = " " + norm + " ";
        double[] best = null;
        int bestEnd = -1;
        int bestLength = 0;
        for (Map.Entry<String, double[]> entry : PROVINCE_COORDS.entrySet()) {
            String key = " " + entry.getKey() + " ";
            int at = padded.lastIndexOf(key);
            if (at < 0) continue;
            int end = at + key.length();
            if (end > bestEnd || (end == bestEnd && key.length() > bestLength)) {
                best = entry.getValue();
                bestEnd = end;
                bestLength = key.length();
            }
        }
        if (best != null) {
            return best.clone();
        }
        return DEFAULT_VN_CENTER.clone();
    }

    /**
     * Extracts `[lat, lng]` centroid from a GeoJSON string (where coordinate pairs are `[lng,
     * lat]`), returning null if no valid coordinate pairs are found.
     */
    public static BigDecimal[] extractGeoJsonCentroid(String geoJson) {
        if (geoJson == null || geoJson.isBlank()) {
            return null;
        }
        Matcher matcher = LON_LAT_PAIR.matcher(geoJson);
        double sumLat = 0;
        double sumLng = 0;
        int count = 0;
        while (matcher.find() && count < 500) {
            try {
                double first = Double.parseDouble(matcher.group(1));
                double second = Double.parseDouble(matcher.group(2));
                double lat;
                double lng;
                if (Math.abs(second) <= 90 && Math.abs(first) <= 180 && Math.abs(first) > 90) {
                    lng = first;
                    lat = second;
                } else if (Math.abs(first) <= 90
                        && Math.abs(second) > 90
                        && Math.abs(second) <= 180) {
                    lat = first;
                    lng = second;
                } else if (Math.abs(second) <= 90 && Math.abs(first) <= 180) {
                    lng = first;
                    lat = second;
                } else {
                    continue;
                }
                sumLat += lat;
                sumLng += lng;
                count++;
            } catch (NumberFormatException ignored) {
                // Ignore malformed numeric token.
            }
        }
        if (count == 0) {
            return null;
        }
        return new BigDecimal[] {
            BigDecimal.valueOf(sumLat / count).setScale(7, RoundingMode.HALF_UP),
            BigDecimal.valueOf(sumLng / count).setScale(7, RoundingMode.HALF_UP)
        };
    }

    /** Kilometres rounded to 0.1, as shown next to dispatch candidates. */
    public static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        return Math.round(GeoDistance.haversineMeters(lat1, lng1, lat2, lng2) / 100.0) / 10.0;
    }

    public static String normalize(String text) {
        if (text == null || text.isBlank()) {
            return "";
        }
        String decomposed =
                Normalizer.normalize(text.trim(), Normalizer.Form.NFD)
                        .replaceAll("\\p{M}+", "")
                        .replace('đ', 'd')
                        .replace('Đ', 'D')
                        .toLowerCase(Locale.ROOT);
        return decomposed.replaceAll("[^a-z0-9]+", " ").trim();
    }
}
