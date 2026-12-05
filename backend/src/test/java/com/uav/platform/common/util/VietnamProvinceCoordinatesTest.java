package com.uav.platform.common.util;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;

import org.junit.jupiter.api.Test;

/** Province to coordinates, used to rank providers by distance when dispatching. */
class VietnamProvinceCoordinatesTest {

    private static final double[] HANOI = {21.0285, 105.8542};
    private static final double[] HCM = {10.7769, 106.7009};
    private static final double[] DA_NANG = {16.0544, 108.2022};
    private static final double[] DONG_THAP_SEAT_MY_THO = {10.3600, 106.3600};
    private static final double[] GIA_LAI_SEAT_QUY_NHON = {13.7830, 109.2197};
    private static final double[] BINH_DUONG_OLD = {10.9804, 106.6519};
    private static final double[] HOA_BINH_OLD = {20.8133, 105.3383};

    private static double[] resolve(String text) {
        return VietnamProvinceCoordinates.resolveForProvince(text);
    }

    @Test
    void provinceInsideAFreeTextLocationIsFound() {
        assertArrayEquals(DONG_THAP_SEAT_MY_THO, resolve("Cánh đồng xã An Bình, Đồng Tháp"));
        assertArrayEquals(DA_NANG, resolve("TP. Đà Nẵng"));
        assertArrayEquals(HCM, resolve("Thành phố Hồ Chí Minh"));
        assertArrayEquals(HCM, resolve("TP.HCM"));
    }

    @Test
    void mergedProvincesResolveToTheNewSeat() {
        // Gia Lai merged with Bình Định on 1 July 2025; the seat moved to Quy Nhơn.
        assertArrayEquals(GIA_LAI_SEAT_QUY_NHON, resolve("Gia Lai"));
    }

    @Test
    void oldProvinceNamesStillResolveToTheirOwnArea() {
        assertArrayEquals(BINH_DUONG_OLD, resolve("Tỉnh Bình Dương"));
        assertArrayEquals(HOA_BINH_OLD, resolve("Hòa Bình"));
    }

    @Test
    void theProvinceNamedLastWinsOverAWardWithAProvinceName() {
        assertArrayEquals(HCM, resolve("Phường Hòa Bình, TP Hồ Chí Minh"));
        assertArrayEquals(HCM, resolve("Dĩ An, Bình Dương, TP.HCM"));
    }

    @Test
    void shortFragmentDoesNotMatchInsideAProvinceName() {
        // "an" used to match "da nang" because the lookup also checked key.contains(input).
        assertArrayEquals(HANOI, resolve("An"));
    }
}
