package com.uav.platform.dto.response;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Admin dashboard analytics for a date window, with the same-length window before it for comparison.
 * Sections the caller may not read are returned empty rather than omitted, so the client shape is stable.
 */
public record AdminAnalyticsResponse(
        LocalDate from,
        LocalDate to,
        Kpis current,
        Kpis previous,
        List<DailyPoint> daily,
        Map<String, Long> statusBreakdown,
        List<NamedValue> flightHoursByStation,
        Map<String, Long> fleet,
        List<MissionPoint> missionLocations,
        List<MonthValue> revenueByMonth,
        long[][] auditHeatmap,
        List<WebhookStat> webhooks,
        List<QuotaWarning> quotaWarnings,
        List<Alert> alerts) {

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof AdminAnalyticsResponse other)) return false;
        return Objects.equals(from, other.from)
                && Objects.equals(to, other.to)
                && Objects.equals(current, other.current)
                && Objects.equals(previous, other.previous)
                && Objects.equals(daily, other.daily)
                && Objects.equals(statusBreakdown, other.statusBreakdown)
                && Objects.equals(flightHoursByStation, other.flightHoursByStation)
                && Objects.equals(fleet, other.fleet)
                && Objects.equals(missionLocations, other.missionLocations)
                && Objects.equals(revenueByMonth, other.revenueByMonth)
                && Arrays.deepEquals(auditHeatmap, other.auditHeatmap)
                && Objects.equals(webhooks, other.webhooks)
                && Objects.equals(quotaWarnings, other.quotaWarnings)
                && Objects.equals(alerts, other.alerts);
    }

    @Override
    public int hashCode() {
        int result =
                Objects.hash(
                        from,
                        to,
                        current,
                        previous,
                        daily,
                        statusBreakdown,
                        flightHoursByStation,
                        fleet,
                        missionLocations,
                        revenueByMonth,
                        webhooks,
                        quotaWarnings,
                        alerts);
        return 31 * result + Arrays.deepHashCode(auditHeatmap);
    }

    @Override
    public String toString() {
        return "AdminAnalyticsResponse[from="
                + from
                + ", to="
                + to
                + ", current="
                + current
                + ", previous="
                + previous
                + ", daily="
                + daily
                + ", statusBreakdown="
                + statusBreakdown
                + ", flightHoursByStation="
                + flightHoursByStation
                + ", fleet="
                + fleet
                + ", missionLocations="
                + missionLocations
                + ", revenueByMonth="
                + revenueByMonth
                + ", auditHeatmap="
                + Arrays.deepToString(auditHeatmap)
                + ", webhooks="
                + webhooks
                + ", quotaWarnings="
                + quotaWarnings
                + ", alerts="
                + alerts
                + "]";
    }

    public record Kpis(
            long completedMissions,
            long failedMissions,
            double flightHours,
            double successRate,
            BigDecimal revenue,
            long newUsers) {}

    public record DailyPoint(LocalDate date, long completed, long failed) {}

    public record NamedValue(String name, double value) {}

    public record MissionPoint(String code, double latitude, double longitude, String status) {}

    public record MonthValue(String month, BigDecimal paid, BigDecimal outstanding) {}

    public record WebhookStat(String name, long success, long failed) {}

    public record QuotaWarning(Long userId, String username, double used, double limit) {}

    /** level: danger | warning | info. href points at the admin or operations page that resolves it. */
    public record Alert(String level, String code, String message, String href, long count) {}
}
