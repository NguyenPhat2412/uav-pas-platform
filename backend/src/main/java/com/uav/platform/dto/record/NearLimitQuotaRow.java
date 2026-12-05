package com.uav.platform.dto.record;

/** Typed projection for customers approaching their flight-hour quota limit. */
public record NearLimitQuotaRow(
        Long userId,
        String username,
        String fullName,
        String planCode,
        double flightHoursUsed,
        double flightHoursLimit) {}
