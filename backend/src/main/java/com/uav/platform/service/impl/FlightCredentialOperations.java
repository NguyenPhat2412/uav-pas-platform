package com.uav.platform.service.impl;

import com.uav.platform.entity.ProviderPilot;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.PilotLicenseClass;
import com.uav.platform.error.SystemException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

/** Drone registration and pilot licence rules a flight must meet (Decree 288/2025). */
final class FlightCredentialOperations {

    static final BigDecimal CLASS_B_FROM_KG = BigDecimal.valueOf(2);
    static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private FlightCredentialOperations() {}

    static boolean isRegistered(Uav uav) {
        return uav.getRegistrationNumber() != null
                && !uav.getRegistrationNumber().isBlank()
                && uav.getMaxTakeoffWeightKg() != null;
    }

    static void requireRegistered(Uav uav) {
        if (!isRegistered(uav)) {
            throw SystemException.conflict(
                            "Thiết bị bay "
                                    + uav.getSerialNumber()
                                    + " chưa có số đăng ký hoặc trọng lượng cất cánh. Hãy bổ sung ở mục đội bay trước khi nhận chuyến.",
                            "UAV_REGISTRATION_REQUIRED")
                    .at("uavId");
        }
    }

    /**
     * shortcut: the class is checked by weight only. Class B is also required beyond visual line of
     * sight and for pre-programmed routes; add that when a flight plan records how it is flown.
     */
    static void requireLicensed(ProviderPilot pilot, Uav uav, LocalDate flightDate) {
        if (pilot == null) {
            throw SystemException.conflict(
                            "Người bay chưa có hồ sơ phi công trong đội. Nếu chủ đội tự bay, hãy thêm chính mình vào mục phi công bằng email của tài khoản này.",
                            "PILOT_LICENSE_REQUIRED")
                    .at("pilotId");
        }
        if (pilot.getLicenseClass() == null || pilot.getLicenseExpiresOn() == null) {
            throw SystemException.conflict(
                            "Phi công "
                                    + pilot.getFullName()
                                    + " chưa có hạng hoặc ngày hết hạn giấy phép. Hãy bổ sung ở mục phi công.",
                            "PILOT_LICENSE_REQUIRED")
                    .at("pilotId");
        }
        if (pilot.getLicenseExpiresOn().isBefore(flightDate)) {
            throw SystemException.conflict(
                            "Giấy phép của phi công "
                                    + pilot.getFullName()
                                    + " hết hạn ngày "
                                    + DATE.format(pilot.getLicenseExpiresOn())
                                    + ", trước ngày bay.",
                            "PILOT_LICENSE_EXPIRED")
                    .at("pilotId");
        }
        if (uav != null
                && uav.getMaxTakeoffWeightKg() != null
                && uav.getMaxTakeoffWeightKg().compareTo(CLASS_B_FROM_KG) >= 0
                && pilot.getLicenseClass() != PilotLicenseClass.B) {
            throw SystemException.conflict(
                            "Thiết bị bay từ 2 kg trở lên cần phi công có giấy phép hạng B.",
                            "PILOT_LICENSE_CLASS_INSUFFICIENT")
                    .at("pilotId");
        }
    }
}
