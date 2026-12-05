package com.uav.platform.service.impl;

import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IServicePlanDao;
import com.uav.platform.dao.IUserQuotaDao;
import com.uav.platform.dto.record.MonthlyNewSubscriptionRow;
import com.uav.platform.dto.record.MonthlyPlanRevenueRow;
import com.uav.platform.dto.record.NearLimitQuotaRow;
import com.uav.platform.dto.record.PlanInvoiceTotalRow;
import com.uav.platform.dto.record.PlanUsageSummaryRow;
import com.uav.platform.dto.response.PlanStatsResponse;
import com.uav.platform.dto.response.PlanStatsResponse.InvoiceBucket;
import com.uav.platform.dto.response.PlanStatsResponse.MonthRow;
import com.uav.platform.dto.response.PlanStatsResponse.NearLimitCustomer;
import com.uav.platform.dto.response.PlanStatsResponse.PlanRow;
import com.uav.platform.dto.response.PlanStatsResponse.Summary;
import com.uav.platform.entity.ServicePlan;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.service.PlanStatisticsService;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Builds plan statistics from five grouped queries (quota usage, invoice totals, monthly revenue,
 * first subscriptions, near-limit customers) plus the plan list; nothing is loaded per customer.
 * Times use the server zone through {@link LocalDateTime#now()}, like the rest of billing.
 */
@Service
@RequiredArgsConstructor
public class PlanStatisticsServiceImpl implements PlanStatisticsService {
    static final int DEFAULT_MONTHS = 6;
    static final int MAX_MONTHS = 24;
    static final int NEAR_LIMIT_ROWS = 10;
    static final int EXPIRING_DAYS = 7;
    static final double NEAR_LIMIT_RATIO = 0.8;

    private static final BigDecimal TWELVE = BigDecimal.valueOf(12);

    private final IServicePlanDao plans;
    private final IUserQuotaDao quotas;
    private final IInvoiceDao invoices;

    @Override
    @Transactional(readOnly = true)
    public PlanStatsResponse stats(int months) {
        return stats(months, LocalDateTime.now());
    }

    PlanStatsResponse stats(int months, LocalDateTime now) {
        int span = Math.min(Math.max(months, 1), MAX_MONTHS);
        YearMonth current = YearMonth.from(now);
        LocalDateTime monthStart = current.atDay(1).atStartOfDay();
        LocalDateTime nextMonth = current.plusMonths(1).atDay(1).atStartOfDay();
        LocalDateTime lastMonth = current.minusMonths(1).atDay(1).atStartOfDay();
        YearMonth first = current.minusMonths(span - 1L);
        LocalDateTime windowStart = first.atDay(1).atStartOfDay();

        List<ServicePlan> catalog = plans.findAll(Sort.by("price", "id"));
        Map<Long, PlanUsageSummaryRow> usage = new HashMap<>();
        for (PlanUsageSummaryRow row :
                quotas.usageByPlan(now, now.plusDays(EXPIRING_DAYS), NEAR_LIMIT_RATIO)) {
            usage.put(row.planId(), row);
        }
        Map<Long, PlanInvoiceTotalRow> totals = new HashMap<>();
        for (PlanInvoiceTotalRow row :
                invoices.totalsByPlan(
                        InvoiceStatus.PENDING,
                        InvoiceStatus.PAID,
                        now,
                        lastMonth,
                        monthStart,
                        nextMonth)) {
            totals.put(row.planId(), row);
        }

        long customers = 0;
        long paying = 0;
        long nearLimit = 0;
        long expiring = 0;
        BigDecimal mrr = BigDecimal.ZERO;
        for (PlanUsageSummaryRow row : usage.values()) customers += row.subscribers();

        List<PlanRow> rows = new ArrayList<>(catalog.size());
        for (ServicePlan plan : catalog) {
            PlanUsageSummaryRow u = usage.get(plan.getId());
            PlanInvoiceTotalRow i = totals.get(plan.getId());
            long subscribers = u == null ? 0 : u.subscribers();
            long payingSubscribers = u == null ? 0 : u.payingSubscribers();
            long planNearLimit = u == null ? 0 : u.nearLimitCount();
            long planExpiring = u == null ? 0 : u.expiringSoonCount();
            paying += payingSubscribers;
            nearLimit += planNearLimit;
            expiring += planExpiring;
            mrr = mrr.add(monthlyPrice(plan).multiply(BigDecimal.valueOf(payingSubscribers)));
            rows.add(
                    new PlanRow(
                            plan.getId(),
                            plan.getCode(),
                            plan.getName(),
                            plan.getActive(),
                            plan.getPrice(),
                            plan.getBillingCycle(),
                            subscribers,
                            payingSubscribers,
                            percent(subscribers, customers),
                            u == null || u.averageUsagePercent() == null
                                    ? 0
                                    : round1(u.averageUsagePercent()),
                            planNearLimit,
                            planExpiring,
                            i == null
                                    ? new InvoiceBucket(0, BigDecimal.ZERO)
                                    : new InvoiceBucket(i.pendingCount(), i.pendingAmount()),
                            i == null
                                    ? new InvoiceBucket(0, BigDecimal.ZERO)
                                    : new InvoiceBucket(i.overdueCount(), i.overdueAmount()),
                            i == null ? BigDecimal.ZERO : i.revenueThisMonth(),
                            i == null ? BigDecimal.ZERO : i.revenueTotal()));
        }

        BigDecimal revenueThisMonth = BigDecimal.ZERO;
        BigDecimal revenueLastMonth = BigDecimal.ZERO;
        BigDecimal missionThisMonth = BigDecimal.ZERO;
        long pendingCount = 0;
        long overdueCount = 0;
        BigDecimal pendingAmount = BigDecimal.ZERO;
        BigDecimal overdueAmount = BigDecimal.ZERO;
        for (Map.Entry<Long, PlanInvoiceTotalRow> entry : totals.entrySet()) {
            PlanInvoiceTotalRow i = entry.getValue();
            pendingCount += i.pendingCount();
            pendingAmount = pendingAmount.add(i.pendingAmount());
            overdueCount += i.overdueCount();
            overdueAmount = overdueAmount.add(i.overdueAmount());
            revenueThisMonth = revenueThisMonth.add(i.revenueThisMonth());
            revenueLastMonth = revenueLastMonth.add(i.revenueLastMonth());
            if (entry.getKey() == null)
                missionThisMonth = missionThisMonth.add(i.revenueThisMonth());
        }

        Summary summary =
                new Summary(
                        customers,
                        paying,
                        customers - paying,
                        mrr.setScale(2, RoundingMode.HALF_UP),
                        revenueThisMonth,
                        revenueLastMonth,
                        revenueThisMonth.subtract(missionThisMonth),
                        missionThisMonth,
                        new InvoiceBucket(pendingCount, pendingAmount),
                        new InvoiceBucket(overdueCount, overdueAmount),
                        nearLimit,
                        expiring);
        return new PlanStatsResponse(
                now,
                summary,
                rows,
                monthly(catalog, first, span, windowStart, nextMonth),
                nearLimitCustomers());
    }

    private List<MonthRow> monthly(
            List<ServicePlan> catalog,
            YearMonth first,
            int span,
            LocalDateTime from,
            LocalDateTime to) {
        Map<YearMonth, Map<String, BigDecimal>> byPlan = new HashMap<>();
        Map<YearMonth, BigDecimal> missions = new HashMap<>();
        for (MonthlyPlanRevenueRow row :
                invoices.paidByMonthAndPlan(InvoiceStatus.PAID, from, to)) {
            YearMonth month = YearMonth.of(row.year(), row.month());
            String code = row.planCode();
            if (code == null) missions.merge(month, row.amount(), BigDecimal::add);
            else
                byPlan.computeIfAbsent(month, m -> new HashMap<>())
                        .merge(code, row.amount(), BigDecimal::add);
        }
        Map<YearMonth, Long> subscriptions = new HashMap<>();
        for (MonthlyNewSubscriptionRow row :
                invoices.firstPlanPaymentsByMonth(InvoiceStatus.PAID, from, to)) {
            subscriptions.put(YearMonth.of(row.year(), row.month()), row.newSubscriptions());
        }

        List<MonthRow> result = new ArrayList<>(span);
        for (int k = 0; k < span; k++) {
            YearMonth month = first.plusMonths(k);
            Map<String, BigDecimal> paid = byPlan.getOrDefault(month, Map.of());
            Map<String, BigDecimal> amounts = new LinkedHashMap<>();
            for (ServicePlan plan : catalog)
                amounts.put(plan.getCode(), paid.getOrDefault(plan.getCode(), BigDecimal.ZERO));
            BigDecimal mission = missions.getOrDefault(month, BigDecimal.ZERO);
            BigDecimal total = mission;
            for (BigDecimal amount : paid.values()) total = total.add(amount);
            result.add(
                    new MonthRow(
                            String.format(
                                    Locale.ROOT,
                                    "%04d-%02d",
                                    month.getYear(),
                                    month.getMonthValue()),
                            total,
                            amounts,
                            mission,
                            subscriptions.getOrDefault(month, 0L)));
        }
        return result;
    }

    private List<NearLimitCustomer> nearLimitCustomers() {
        return quotas.nearLimit(NEAR_LIMIT_RATIO, PageRequest.of(0, NEAR_LIMIT_ROWS)).stream()
                .map(
                        (NearLimitQuotaRow row) ->
                                new NearLimitCustomer(
                                        row.userId(),
                                        row.username(),
                                        row.fullName(),
                                        row.planCode(),
                                        row.flightHoursUsed(),
                                        row.flightHoursLimit(),
                                        round1(
                                                row.flightHoursUsed()
                                                        * 100
                                                        / row.flightHoursLimit())))
                .toList();
    }

    /** What one paying customer adds to monthly recurring revenue; a yearly price counts 1/12. */
    static BigDecimal monthlyPrice(ServicePlan plan) {
        BigDecimal price = plan.getPrice() == null ? BigDecimal.ZERO : plan.getPrice();
        return "YEARLY"
                        .equals(
                                plan.getBillingCycle() == null
                                        ? null
                                        : plan.getBillingCycle().toUpperCase(Locale.ROOT))
                ? price.divide(TWELVE, 2, RoundingMode.HALF_UP)
                : price;
    }

    private static double percent(long part, long whole) {
        return whole == 0 ? 0 : round1(part * 100.0 / whole);
    }

    private static double round1(double value) {
        return Math.round(value * 10) / 10.0;
    }
}
