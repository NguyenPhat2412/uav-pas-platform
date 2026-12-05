package com.uav.platform.dto.record;

/** Typed projection for per-plan quota usage statistics. */
public record PlanUsageSummaryRow(
        Long planId,
        long subscribers,
        long payingSubscribers,
        Double averageUsagePercent,
        long nearLimitCount,
        long expiringSoonCount) {}
