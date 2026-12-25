package com.uav.platform.support;

import com.uav.platform.entity.Uav;

import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Gives integration fixtures the permit, registration and licence every take-off now requires. */
public final class FlightReadyTestSupport {
    private FlightReadyTestSupport() {}

    public static Uav registered(Uav uav) {
        uav.setRegistrationNumber("VN-REG-TEST");
        uav.setMaxTakeoffWeightKg(new BigDecimal("1.5"));
        return uav;
    }

    public static void verifiedPermit(JdbcTemplate db, Long missionId) {
        db.update(
                "UPDATE missions SET permit_status='VERIFIED', permit_number='GP-TEST' WHERE id=?",
                missionId);
    }

    /** A licensed pilot row for a user of the fleet, usually the owner flying their own orders. */
    public static void licensedPilot(JdbcTemplate db, Long providerId, Long userId) {
        db.update(
                "INSERT INTO provider_pilots(provider_id, pilot_user_id, full_name, license_number,"
                        + " license_class, license_expires_on, pilot_status, deleted, created_at,"
                        + " updated_at) VALUES (?, ?, 'Licensed pilot', 'LIC-TEST', 'B', ?,"
                        + " 'AVAILABLE', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
                providerId,
                userId,
                LocalDate.now().plusYears(5));
    }
}
