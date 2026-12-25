package com.uav.platform.service.impl;

import com.uav.platform.dao.*;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.entity.*;
import com.uav.platform.entity.Mission;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.MissionInvoiceService;
import com.uav.platform.service.SystemConfigService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.*;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Slf4j
@Service
public class MissionInvoiceServiceImpl implements MissionInvoiceService {
    /** After this many failed attempts a job is FAILED and no longer picked up by the worker. */
    static final int MAX_ATTEMPTS = 8;

    @org.springframework.beans.factory.annotation.Autowired
    private com.uav.platform.service.FinancialOutboxService financialEvents;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.uav.platform.service.MarketplaceEscrowService escrowService;

    private final IMissionBillingJobDao jobs;
    private final IInvoiceDao invoices;
    private final IMissionDao missions;
    private final SystemConfigService config;
    private final TransactionTemplate transaction;

    @Value("${app.billing.invoice-worker-enabled:true}")
    private boolean workerEnabled;

    public MissionInvoiceServiceImpl(
            IMissionBillingJobDao jobs,
            IInvoiceDao invoices,
            IMissionDao missions,
            SystemConfigService config,
            PlatformTransactionManager manager) {
        this.jobs = jobs;
        this.invoices = invoices;
        this.missions = missions;
        this.config = config;
        this.transaction = new TransactionTemplate(manager);
        this.transaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void enqueue(Mission mission, double hours) {
        boolean hasMarketplacePrice =
                mission.getQuotedSubtotalVnd() != null
                        && mission.getQuotedSubtotalVnd().signum() > 0;
        if (!hasMarketplacePrice
                && !Boolean.parseBoolean(
                        config.valueOrDefault("billing.auto_generate_invoice", "false"))) return;
        if (jobs.findByMissionId(mission.getId()).isPresent()) return;
        if (invoices.existsByMissionIdAndStatusIn(
                mission.getId(),
                java.util.List.of(
                        com.uav.platform.enums.InvoiceStatus.PENDING,
                        com.uav.platform.enums.InvoiceStatus.PAID))) {
            return;
        }
        BigDecimal plannedAmount =
                hasMarketplacePrice
                        ? mission.getQuotedSubtotalVnd().setScale(0, java.math.RoundingMode.HALF_UP)
                        : amount(hours);
        jobs.save(new MissionBillingJob(mission, hours, plannedAmount));
        mission.setBillingStatus("PENDING");
    }

    private static BigDecimal parseFeeRate(String raw) {
        try {
            BigDecimal parsed = new BigDecimal(raw.trim());
            if (parsed.compareTo(BigDecimal.ZERO) >= 0 && parsed.compareTo(BigDecimal.ONE) <= 0) {
                return parsed;
            }
        } catch (RuntimeException ignored) {
            // Fall through to default rate.
        }
        return new BigDecimal("0.10");
    }

    private BigDecimal amount(double hours) {
        try {
            var rate = new BigDecimal(config.valueOrDefault("billing.hourly_rate_vnd", ""));
            return rate.signum() > 0
                    // VND has no minor unit: whole đồng so a VietQR/IPN transfer can match exactly.
                    ? rate.multiply(BigDecimal.valueOf(hours))
                            .setScale(0, java.math.RoundingMode.HALF_UP)
                    : null;
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    @Override
    @Scheduled(
            fixedDelayString = "${app.billing.invoice-retry-delay-ms:60000}",
            initialDelayString = "${app.billing.invoice-retry-delay-ms:60000}")
    public void retryDue() {
        if (!workerEnabled) return;
        for (Long id : jobs.dueIds(LocalDateTime.now(), PageRequest.of(0, 50))) process(id);
    }

    @Override
    public void process(Long id) {
        try {
            transaction.executeWithoutResult(
                    tx -> {
                        var missionId = jobs.missionIdForJob(id).orElse(null);
                        if (missionId == null) return;
                        // Completion also locks mission first, then writes its unique billing job.
                        var mission = missions.findByIdForUpdate(missionId).orElseThrow();
                        var job = jobs.findByIdForUpdate(id).orElseThrow();
                        if ("ISSUED".equals(job.getStatus()) || "FAILED".equals(job.getStatus())) {
                            return;
                        }
                        if (mission.getStatus() == com.uav.platform.enums.MissionStatus.CANCELLED
                                || mission.getStatus()
                                        == com.uav.platform.enums.MissionStatus.REJECTED) {
                            job.setStatus("FAILED");
                            job.setLastError("MISSION_NOT_BILLABLE");
                            if (!"REFUND_PENDING".equals(mission.getBillingStatus())
                                    && !"REFUNDED".equals(mission.getBillingStatus())) {
                                mission.setBillingStatus("CANCELLED");
                            }
                            return;
                        }
                        if (invoices.existsByMissionIdAndStatusIn(
                                mission.getId(),
                                java.util.List.of(
                                        com.uav.platform.enums.InvoiceStatus.PENDING,
                                        com.uav.platform.enums.InvoiceStatus.PAID))) {
                            Invoice existingInvoice =
                                    invoices.findByMissionIdOrderByIdDesc(mission.getId()).stream()
                                            .filter(
                                                    inv ->
                                                            inv.getStatus()
                                                                            == com.uav.platform
                                                                                    .enums
                                                                                    .InvoiceStatus
                                                                                    .PAID
                                                                    || inv.getStatus()
                                                                            == com.uav.platform
                                                                                    .enums
                                                                                    .InvoiceStatus
                                                                                    .PENDING)
                                            .findFirst()
                                            .orElse(null);
                            if (existingInvoice != null) {
                                job.setInvoice(existingInvoice);
                                job.setAmount(existingInvoice.getAmount());
                                mission.setBillingStatus(
                                        existingInvoice.getStatus()
                                                        == com.uav.platform.enums.InvoiceStatus.PAID
                                                ? "PAID"
                                                : "ISSUED");
                            } else if (!"PAID".equals(mission.getBillingStatus())) {
                                mission.setBillingStatus("ISSUED");
                            }
                            job.setStatus("ISSUED");
                            job.setLastError(null);
                            return;
                        }
                        var charge =
                                job.getAmount() != null
                                        ? job.getAmount()
                                                .setScale(0, java.math.RoundingMode.HALF_UP)
                                        : amount(job.getPlannedHours());
                        if (charge == null)
                            throw SystemException.conflict("INVOICE_PRICE_NOT_CONFIGURED");
                        int dueDays =
                                Math.max(
                                        1,
                                        com.uav.platform.service.impl.SystemConfigurationOperations
                                                .intOrDefault(
                                                        config, "billing.invoice_due_days", 7));
                        var invoice =
                                new Invoice(
                                        "INV-MISSION-" + mission.getId(),
                                        mission.getCustomer(),
                                        mission,
                                        null,
                                        charge,
                                        LocalDateTime.now().plusDays(dueDays),
                                        "Hóa đơn cho "
                                                + job.getPlannedHours()
                                                + " giờ dự kiến theo lịch: "
                                                + mission.getCode());
                        if (mission.getProvider() != null) {
                            BigDecimal rate =
                                    escrowService != null
                                            ? escrowService.effectivePlatformFeeRate(
                                                    mission.getProvider().getId())
                                            : parseFeeRate(
                                                    config.valueOrDefault(
                                                            "marketplace.platform_fee_rate",
                                                            "0.10"));
                            BigDecimal fee =
                                    charge.multiply(rate)
                                            .setScale(0, java.math.RoundingMode.HALF_UP);
                            BigDecimal net = charge.subtract(fee);
                            invoice.setProvider(mission.getProvider());
                            invoice.setEscrowStatus(com.uav.platform.enums.EscrowStatus.UNFUNDED);
                            invoice.setPlatformFeeRate(rate);
                            invoice.setPlatformFeeVnd(fee);
                            invoice.setProviderNetVnd(net);
                        } else {
                            invoice.setEscrowStatus(com.uav.platform.enums.EscrowStatus.NONE);
                        }
                        invoices.saveAndFlush(invoice);
                        financialEvents.recordInvoiceIssued(invoice);
                        job.setAmount(charge);
                        job.setInvoice(invoice);
                        job.setStatus("ISSUED");
                        job.setLastError(null);
                        job.setAttempts(job.getAttempts() + 1);
                        mission.setBillingStatus("ISSUED");
                    });
        } catch (RuntimeException error) {
            String category = errorCategory(error);
            transaction.executeWithoutResult(
                    tx -> {
                        var missionId = jobs.missionIdForJob(id).orElse(null);
                        if (missionId == null) return;
                        var mission = missions.findByIdForUpdate(missionId).orElseThrow();
                        var job = jobs.findByIdForUpdate(id).orElseThrow();
                        if ("ISSUED".equals(job.getStatus()) || "FAILED".equals(job.getStatus())) {
                            return;
                        }
                        job.setAttempts(job.getAttempts() + 1);
                        job.setStatus(job.getAttempts() >= MAX_ATTEMPTS ? "FAILED" : "ERROR");
                        job.setLastError(category);
                        job.setNextAttemptAt(
                                LocalDateTime.now().plusMinutes(Math.min(60, job.getAttempts())));
                        mission.setBillingStatus("ERROR");
                        // Never log a provider payload, customer content, raw exception or SQL
                        // message.
                        log.warn(
                                "Invoice retry failed: jobId={}, missionId={}, category={}",
                                id,
                                missionId,
                                category);
                    });
        }
    }

    private String errorCategory(RuntimeException error) {
        boolean storageFailure = false;
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof SystemException se
                    && "INVOICE_PRICE_NOT_CONFIGURED".equals(se.getCode()))
                return "INVOICE_PRICE_NOT_CONFIGURED";
            if (cause instanceof org.springframework.dao.DataIntegrityViolationException
                    || cause instanceof jakarta.persistence.EntityNotFoundException
                    || (cause instanceof java.sql.SQLException sql
                            && sql.getSQLState() != null
                            && sql.getSQLState().startsWith("23"))) {
                return "INVOICE_DATA_CONFLICT";
            }
            if (cause instanceof org.springframework.dao.DataAccessException
                    || cause instanceof org.springframework.transaction.TransactionException
                    || cause instanceof java.sql.SQLException) storageFailure = true;
        }
        return storageFailure ? "INVOICE_STORAGE_FAILURE" : "INVOICE_PROCESSING_FAILURE";
    }
}
