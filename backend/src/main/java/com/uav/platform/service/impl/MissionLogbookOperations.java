package com.uav.platform.service.impl;

import com.uav.platform.dto.response.OperatorLogbookResponse;
import com.uav.platform.dto.response.OperatorLogbookResponse.LoggedFlightEntry;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionPreflightLog;
import com.uav.platform.entity.MissionReview;
import com.uav.platform.enums.MissionStatus;

import java.time.Duration;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Operator logbook figures (hours flown, preflight compliance, average rating) computed from
 * missions, preflight logs and reviews the caller has already loaded.
 */
final class MissionLogbookOperations {
    private MissionLogbookOperations() {}

    static OperatorLogbookResponse build(
            AppUser target,
            List<Mission> operatorMissions,
            List<MissionPreflightLog> logs,
            List<MissionReview> missionReviews) {
        Map<Long, Boolean> preflightClearedByMission = new HashMap<>();
        {
            if (logs != null) {
                for (MissionPreflightLog p : logs) {
                    if (p != null && p.getMission() != null && p.getMission().getId() != null) {
                        preflightClearedByMission.put(
                                p.getMission().getId(), p.isClearedForTakeoff());
                    }
                }
            }
        }
        Map<Long, Integer> ratingByMission = new HashMap<>();
        {
            if (missionReviews != null) {
                for (MissionReview r : missionReviews) {
                    if (r != null
                            && r.getMission() != null
                            && r.getMission().getId() != null
                            && r.getOverallRating() != null) {
                        ratingByMission.put(r.getMission().getId(), r.getOverallRating());
                    }
                }
            }
        }

        long totalAssigned = operatorMissions.size();
        long completedCount = 0;
        double totalHours = 0.0;
        long preflightSigned = 0;
        long flownOrActiveCount = 0;
        long ratingSum = 0;
        long reviewCount = 0;

        List<LoggedFlightEntry> recentEntries = new ArrayList<>();
        for (Mission m : operatorMissions) {
            double hours = durationHours(m);
            boolean isCompleted = m.getStatus() == MissionStatus.COMPLETED;
            boolean isFlownOrActive = isCompleted || m.getStatus() == MissionStatus.IN_PROGRESS;
            if (isCompleted) {
                completedCount++;
                totalHours += hours;
            }
            if (isFlownOrActive) {
                flownOrActiveCount++;
            }

            boolean preflightOk = preflightClearedByMission.getOrDefault(m.getId(), false);
            if (isFlownOrActive && preflightOk) {
                preflightSigned++;
            }

            Integer rating = ratingByMission.get(m.getId());
            if (rating != null) {
                ratingSum += rating;
                reviewCount++;
            }

            if (recentEntries.size() < 15) {
                recentEntries.add(
                        new LoggedFlightEntry(
                                m.getId(),
                                m.getCode(),
                                m.getTitle(),
                                m.getMissionType(),
                                m.getStatus(),
                                m.getLocationName(),
                                m.getUav() == null ? null : m.getUav().getSerialNumber(),
                                m.getStartTime(),
                                m.getCompletedAt(),
                                round1(hours),
                                preflightOk,
                                rating));
            }
        }

        double complianceRate =
                flownOrActiveCount > 0
                        ? round1((preflightSigned * 100.0) / flownOrActiveCount)
                        : 100.0;
        Double avgRating =
                reviewCount > 0 ? round1((double) ratingSum / (double) reviewCount) : null;

        return new OperatorLogbookResponse(
                target.getUsername(),
                target.getFullName() == null || target.getFullName().isBlank()
                        ? target.getUsername()
                        : target.getFullName(),
                totalAssigned,
                completedCount,
                round1(totalHours),
                preflightSigned,
                complianceRate,
                avgRating,
                reviewCount,
                List.copyOf(recentEntries));
    }

    /** Hours flown: actual time when plausible (at most 2x plan or 4 h), else planned time; at least 0.5 h. */
    static double durationHours(Mission m) {
        if (m.getStartTime() == null) return 0.5;
        long plannedMinutes =
                m.getExpectedEndTime() != null && m.getExpectedEndTime().isAfter(m.getStartTime())
                        ? Duration.between(
                                        m.getStartTime().toInstant(ZoneOffset.UTC),
                                        m.getExpectedEndTime().toInstant(ZoneOffset.UTC))
                                .toMinutes()
                        : 60L;
        long effectiveMinutes = plannedMinutes;
        if (m.getCompletedAt() != null && m.getCompletedAt().isAfter(m.getStartTime())) {
            long actualMinutes =
                    Duration.between(
                                    m.getStartTime().toInstant(ZoneOffset.UTC),
                                    m.getCompletedAt().toInstant(ZoneOffset.UTC))
                            .toMinutes();
            if (actualMinutes <= Math.max(plannedMinutes * 2L, 240L)) {
                effectiveMinutes = actualMinutes;
            }
        }
        return Math.max(0.5, effectiveMinutes / 60.0);
    }

    static double round1(double val) {
        return Math.round(val * 10.0) / 10.0;
    }
}
