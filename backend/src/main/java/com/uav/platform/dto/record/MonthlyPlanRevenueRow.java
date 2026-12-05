package com.uav.platform.dto.record;

import java.math.BigDecimal;

/** Typed projection for monthly paid invoice totals grouped by plan code. */
public record MonthlyPlanRevenueRow(int year, int month, String planCode, BigDecimal amount) {}
