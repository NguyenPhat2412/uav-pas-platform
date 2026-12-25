package com.uav.platform.service.impl;

import com.uav.platform.dto.request.UavRequest;
import com.uav.platform.entity.*;
import com.uav.platform.enums.*;

import java.time.LocalDateTime;

/** Internal service implementation rules; persistence entities contain data only. */
public final class UavOperations {
    private UavOperations() {}

    public static void update(Uav value, UavRequest request) {
        value.setModel(request.model());
        value.setManufacturer(request.manufacturer());
        applyRegistration(value, request);
    }

    /** Blank values keep what is stored, so clients that predate these fields cannot erase them. */
    static void applyRegistration(Uav value, UavRequest request) {
        if (request.registrationNumber() != null && !request.registrationNumber().isBlank()) {
            value.setRegistrationNumber(request.registrationNumber().trim());
        }
        if (request.maxTakeoffWeightKg() != null) {
            value.setMaxTakeoffWeightKg(request.maxTakeoffWeightKg());
        }
    }

    public static void markMaintenance(Uav value) {
        value.setStatus(UavStatus.MAINTENANCE);
        value.setLastMaintenanceAt(LocalDateTime.now());
    }
}
