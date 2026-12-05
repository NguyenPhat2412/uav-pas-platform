package com.uav.platform.service.impl;

import com.uav.platform.dto.response.MissionPreflightResponse;
import com.uav.platform.dto.response.MissionReviewResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionPreflightLog;
import com.uav.platform.entity.MissionReview;

/** Review and preflight-log entities as API responses. */
final class MissionWorkflowResponseOperations {
    private MissionWorkflowResponseOperations() {}

    static MissionReviewResponse toReviewResponse(MissionReview review, Mission mission) {
        AppUser c = review.getCustomer();
        return new MissionReviewResponse(
                true,
                review.getId(),
                mission.getId(),
                mission.getCode(),
                c == null ? null : c.getId(),
                c == null ? null : c.getUsername(),
                c == null ? null : c.getFullName(),
                review.getOverallRating(),
                review.getDataQualityRating(),
                review.getTimelinessRating(),
                review.isDeliverablesAccepted(),
                review.getComment(),
                review.getCreatedAt(),
                review.getUpdatedAt());
    }

    static MissionPreflightResponse toPreflightResponse(MissionPreflightLog log) {
        return new MissionPreflightResponse(
                true,
                log.getId(),
                log.getMission() == null ? null : log.getMission().getId(),
                log.getSignedByUsername(),
                log.getSignedAt(),
                log.isAirframeAndPropellersSafe(),
                log.isBatteryHealthy(),
                log.isGnssRtkLocked(),
                log.isWeatherWithinLimits(),
                log.isAirspaceAndPermitCleared(),
                log.getMeasuredBatteryPct(),
                log.getSatelliteCount(),
                log.getMeasuredWindMs(),
                log.isClearedForTakeoff(),
                log.getNotes(),
                log.getUpdatedAt());
    }
}
