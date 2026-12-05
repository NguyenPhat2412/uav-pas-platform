package com.uav.platform.dto.record;

import java.math.BigDecimal;

/** Typed projection for per-plan invoice revenue and pending/overdue aggregates. */
public record PlanInvoiceTotalRow(
        Long planId,
        long pendingCount,
        BigDecimal pendingAmount,
        long overdueCount,
        BigDecimal overdueAmount,
        BigDecimal revenueThisMonth,
        BigDecimal revenueLastMonth,
        BigDecimal revenueTotal) {}
