package com.uav.platform.dto.record;

/** Typed projection for monthly first-time plan subscriber counts. */
public record MonthlyNewSubscriptionRow(int year, int month, long newSubscriptions) {}
