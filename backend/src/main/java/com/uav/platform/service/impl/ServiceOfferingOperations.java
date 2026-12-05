package com.uav.platform.service.impl;

import com.uav.platform.entity.ServiceOffering;
import com.uav.platform.error.SystemException;

/** Internal creation rule shared by application services and initial data setup. */
public final class ServiceOfferingOperations {
    private ServiceOfferingOperations() {}

    public static ServiceOffering create(
            String code, String name, String description, int defaultDurationMinutes) {
        if (defaultDurationMinutes <= 0)
            throw SystemException.badRequest(
                    "Default duration must be positive", "INVALID_ARGUMENT");
        return new ServiceOffering(code, name, description, defaultDurationMinutes);
    }
}
