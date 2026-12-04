package com.uav.platform.service.impl;

import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Mission;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

/** How "clone mission" schedules and names the copy: tomorrow at the same time, "(Bản sao)". */
final class MissionCloneOperations {
    static final String CLONE_SUFFIX = " (Bản sao)";

    private MissionCloneOperations() {}

    /** Same planned length as the source, kept between 30 minutes and a day. */
    static long durationMinutes(Mission source) {
        long rawMinutes =
                source.getStartTime() != null && source.getExpectedEndTime() != null
                        ? Duration.between(source.getStartTime(), source.getExpectedEndTime())
                                .toMinutes()
                        : 60L;
        return Math.max(30L, Math.min(1440L, rawMinutes));
    }

    /** Tomorrow at the source's start time (09:00 if none), but never sooner than two hours away. */
    static LocalDateTime nextStart(Mission source, LocalDateTime now, LocalDate today) {
        LocalTime preferredStart =
                source.getStartTime() != null
                        ? source.getStartTime().toLocalTime().withSecond(0).withNano(0)
                        : LocalTime.of(9, 0);
        LocalDateTime nextStart = today.plusDays(1).atTime(preferredStart);
        return nextStart.isBefore(now.plusHours(2)) ? now.plusHours(2) : nextStart;
    }

    /** The new draft without a code; the caller assigns the next mission code. */
    static Mission draft(
            Mission source,
            AppUser targetCustomer,
            LocalDateTime nextStart,
            LocalDateTime nextEnd) {
        String baseTitle =
                source.getTitle() == null ? "Nhiệm vụ khảo sát" : source.getTitle().trim();
        if (baseTitle.endsWith(CLONE_SUFFIX)) {
            baseTitle = baseTitle.substring(0, baseTitle.length() - CLONE_SUFFIX.length()).trim();
        }
        int maxBaseLen = 180 - CLONE_SUFFIX.length();
        String clonedTitle =
                (baseTitle.length() > maxBaseLen ? baseTitle.substring(0, maxBaseLen) : baseTitle)
                        + CLONE_SUFFIX;

        String clonedLocation =
                source.getLocationName() == null || source.getLocationName().isBlank()
                        ? "Chưa xác định địa điểm"
                        : source.getLocationName().trim();

        Mission draft =
                MissionOperations.draft(
                        targetCustomer,
                        source.getMissionType() == null
                                ? com.uav.platform.enums.MissionType.AREA_INSPECTION
                                : source.getMissionType(),
                        clonedTitle,
                        source.getDescription(),
                        nextStart.toLocalDate(),
                        nextStart,
                        nextEnd,
                        clonedLocation,
                        source.getLatitude(),
                        source.getLongitude(),
                        source.getPriority(),
                        source.getNotes());
        draft.setFlightPlan(source.getFlightPlan());
        if (source.getService() != null && source.getService().isActive()) {
            draft.setService(source.getService());
        }
        return draft;
    }
}
