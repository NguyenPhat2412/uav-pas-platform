package com.uav.platform.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.uav.platform.dto.record.ChatImage;
import com.uav.platform.dto.response.AdminAnalyticsResponse;
import com.uav.platform.dto.response.AdminAnalyticsResponse.Alert;
import com.uav.platform.dto.response.AdminAnalyticsResponse.DailyPoint;
import com.uav.platform.dto.response.AdminAnalyticsResponse.Kpis;
import com.uav.platform.dto.response.AdminAnalyticsResponse.MissionPoint;
import com.uav.platform.dto.response.AdminAnalyticsResponse.MonthValue;
import com.uav.platform.dto.response.AdminAnalyticsResponse.NamedValue;
import com.uav.platform.dto.response.AdminAnalyticsResponse.QuotaWarning;
import com.uav.platform.dto.response.AdminAnalyticsResponse.WebhookStat;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

class ArrayRecordValueSemanticsTest {

    @Test
    void chatImageComparesBytesByContent() {
        ChatImage a = new ChatImage("IMAGE", "image/png", "shot.png", new byte[] {1, 2, 3});
        ChatImage same = new ChatImage("IMAGE", "image/png", "shot.png", new byte[] {1, 2, 3});
        ChatImage diffBytes = new ChatImage("IMAGE", "image/png", "shot.png", new byte[] {1, 2, 4});
        ChatImage diffKind =
                new ChatImage("VIDEO_FRAME", "image/png", "shot.png", new byte[] {1, 2, 3});
        ChatImage diffMime = new ChatImage("IMAGE", "image/jpeg", "shot.png", new byte[] {1, 2, 3});
        ChatImage diffName = new ChatImage("IMAGE", "image/png", "other.png", new byte[] {1, 2, 3});

        Object selfRef = a;
        Object otherType = "not-a-chat-image";
        assertThat(a.equals(selfRef)).isTrue();
        assertThat(a.equals(null)).isFalse();
        assertThat(a.equals(otherType)).isFalse();
        assertThat(a).isEqualTo(same).hasSameHashCodeAs(same);
        assertThat(a)
                .isNotEqualTo(diffBytes)
                .isNotEqualTo(diffKind)
                .isNotEqualTo(diffMime)
                .isNotEqualTo(diffName);
        assertThat(a.toString()).contains("ChatImage[").contains("[1, 2, 3]");
    }

    @Test
    void adminAnalyticsResponseComparesHeatmapByDeepContent() {
        AdminAnalyticsResponse a = sampleAnalytics(new long[][] {{1, 2}, {3, 4}});
        AdminAnalyticsResponse same = sampleAnalytics(new long[][] {{1, 2}, {3, 4}});
        AdminAnalyticsResponse diffHeatmap = sampleAnalytics(new long[][] {{1, 2}, {3, 5}});

        Object selfRef = a;
        Object otherType = "not-analytics";
        assertThat(a.equals(selfRef)).isTrue();
        assertThat(a.equals(null)).isFalse();
        assertThat(a.equals(otherType)).isFalse();
        assertThat(a).isEqualTo(same).hasSameHashCodeAs(same);
        assertThat(a).isNotEqualTo(diffHeatmap);
        assertThat(a.toString()).contains("AdminAnalyticsResponse[").contains("[[1, 2], [3, 4]]");

        LocalDate otherDate = LocalDate.of(2026, 2, 1);
        Kpis otherKpi = new Kpis(9, 0, 1.0, 100.0, BigDecimal.TEN, 2);
        long[][] h = new long[][] {{1, 2}, {3, 4}};
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                otherDate,
                                a.to(),
                                a.current(),
                                a.previous(),
                                a.daily(),
                                a.statusBreakdown(),
                                a.flightHoursByStation(),
                                a.fleet(),
                                a.missionLocations(),
                                a.revenueByMonth(),
                                h,
                                a.webhooks(),
                                a.quotaWarnings(),
                                a.alerts()));
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                a.from(),
                                otherDate,
                                a.current(),
                                a.previous(),
                                a.daily(),
                                a.statusBreakdown(),
                                a.flightHoursByStation(),
                                a.fleet(),
                                a.missionLocations(),
                                a.revenueByMonth(),
                                h,
                                a.webhooks(),
                                a.quotaWarnings(),
                                a.alerts()));
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                a.from(),
                                a.to(),
                                otherKpi,
                                a.previous(),
                                a.daily(),
                                a.statusBreakdown(),
                                a.flightHoursByStation(),
                                a.fleet(),
                                a.missionLocations(),
                                a.revenueByMonth(),
                                h,
                                a.webhooks(),
                                a.quotaWarnings(),
                                a.alerts()));
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                a.from(),
                                a.to(),
                                a.current(),
                                otherKpi,
                                a.daily(),
                                a.statusBreakdown(),
                                a.flightHoursByStation(),
                                a.fleet(),
                                a.missionLocations(),
                                a.revenueByMonth(),
                                h,
                                a.webhooks(),
                                a.quotaWarnings(),
                                a.alerts()));
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                a.from(),
                                a.to(),
                                a.current(),
                                a.previous(),
                                List.of(),
                                a.statusBreakdown(),
                                a.flightHoursByStation(),
                                a.fleet(),
                                a.missionLocations(),
                                a.revenueByMonth(),
                                h,
                                a.webhooks(),
                                a.quotaWarnings(),
                                a.alerts()));
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                a.from(),
                                a.to(),
                                a.current(),
                                a.previous(),
                                a.daily(),
                                Map.of(),
                                a.flightHoursByStation(),
                                a.fleet(),
                                a.missionLocations(),
                                a.revenueByMonth(),
                                h,
                                a.webhooks(),
                                a.quotaWarnings(),
                                a.alerts()));
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                a.from(),
                                a.to(),
                                a.current(),
                                a.previous(),
                                a.daily(),
                                a.statusBreakdown(),
                                List.of(),
                                a.fleet(),
                                a.missionLocations(),
                                a.revenueByMonth(),
                                h,
                                a.webhooks(),
                                a.quotaWarnings(),
                                a.alerts()));
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                a.from(),
                                a.to(),
                                a.current(),
                                a.previous(),
                                a.daily(),
                                a.statusBreakdown(),
                                a.flightHoursByStation(),
                                Map.of(),
                                a.missionLocations(),
                                a.revenueByMonth(),
                                h,
                                a.webhooks(),
                                a.quotaWarnings(),
                                a.alerts()));
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                a.from(),
                                a.to(),
                                a.current(),
                                a.previous(),
                                a.daily(),
                                a.statusBreakdown(),
                                a.flightHoursByStation(),
                                a.fleet(),
                                List.of(),
                                a.revenueByMonth(),
                                h,
                                a.webhooks(),
                                a.quotaWarnings(),
                                a.alerts()));
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                a.from(),
                                a.to(),
                                a.current(),
                                a.previous(),
                                a.daily(),
                                a.statusBreakdown(),
                                a.flightHoursByStation(),
                                a.fleet(),
                                a.missionLocations(),
                                List.of(),
                                h,
                                a.webhooks(),
                                a.quotaWarnings(),
                                a.alerts()));
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                a.from(),
                                a.to(),
                                a.current(),
                                a.previous(),
                                a.daily(),
                                a.statusBreakdown(),
                                a.flightHoursByStation(),
                                a.fleet(),
                                a.missionLocations(),
                                a.revenueByMonth(),
                                h,
                                List.of(),
                                a.quotaWarnings(),
                                a.alerts()));
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                a.from(),
                                a.to(),
                                a.current(),
                                a.previous(),
                                a.daily(),
                                a.statusBreakdown(),
                                a.flightHoursByStation(),
                                a.fleet(),
                                a.missionLocations(),
                                a.revenueByMonth(),
                                h,
                                a.webhooks(),
                                List.of(),
                                a.alerts()));
        assertThat(a)
                .isNotEqualTo(
                        with(
                                a,
                                a.from(),
                                a.to(),
                                a.current(),
                                a.previous(),
                                a.daily(),
                                a.statusBreakdown(),
                                a.flightHoursByStation(),
                                a.fleet(),
                                a.missionLocations(),
                                a.revenueByMonth(),
                                h,
                                a.webhooks(),
                                a.quotaWarnings(),
                                List.of()));
    }

    private static AdminAnalyticsResponse sampleAnalytics(long[][] heatmap) {
        LocalDate from = LocalDate.of(2026, 1, 1);
        LocalDate to = LocalDate.of(2026, 1, 31);
        Kpis kpis = new Kpis(1, 0, 2.0, 100.0, BigDecimal.ONE, 1);
        return new AdminAnalyticsResponse(
                from,
                to,
                kpis,
                kpis,
                List.of(new DailyPoint(from, 1, 0)),
                Map.of("COMPLETED", 1L),
                List.of(new NamedValue("HN", 2.0)),
                Map.of("AVAILABLE", 1L),
                List.of(new MissionPoint("M-1", 21.0, 105.8, "COMPLETED")),
                List.of(new MonthValue("2026-01", BigDecimal.ONE, BigDecimal.ZERO)),
                heatmap,
                List.of(new WebhookStat("wh", 1, 0)),
                List.of(new QuotaWarning(1L, "u", 1.0, 10.0)),
                List.of(new Alert("info", "OK", "ok", "/admin", 1)));
    }

    private static AdminAnalyticsResponse with(
            AdminAnalyticsResponse base,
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
        return new AdminAnalyticsResponse(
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
                auditHeatmap,
                webhooks,
                quotaWarnings,
                alerts);
    }
}
