package com.uav.platform.service.impl;

import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IServicePlanDao;
import com.uav.platform.dto.record.PaymentAccountSettings;
import com.uav.platform.dto.response.BankTransferInstructionsResponse;
import com.uav.platform.dto.response.BankTransferStatusResponse;
import com.uav.platform.dto.response.InvoiceResponse;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.BankTransferService;
import com.uav.platform.service.BillingService;
import com.uav.platform.service.PaymentSettingsService;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.ZoneOffset;

@Service
public class BankTransferServiceImpl implements BankTransferService {
    private final BillingService billing;
    private final IServicePlanDao plans;
    private final IMissionDao missions;
    private final PaymentSettingsService paymentSettings;

    public BankTransferServiceImpl(
            BillingService billing,
            IServicePlanDao plans,
            IMissionDao missions,
            PaymentSettingsService paymentSettings) {
        this.billing = billing;
        this.plans = plans;
        this.missions = missions;
        this.paymentSettings = paymentSettings;
    }

    @Override
    public boolean configured() {
        return paymentSettings.current().configured();
    }

    @Override
    public BankTransferStatusResponse status() {
        PaymentAccountSettings settings = paymentSettings.current();
        return new BankTransferStatusResponse(
                settings.configured(), settings.configured() ? settings.bankName() : null);
    }

    @Override
    @Transactional(readOnly = true)
    public BankTransferInstructionsResponse instructions(Long invoiceId, Authentication auth) {
        InvoiceResponse invoice = billing.getInvoice(invoiceId, auth);
        PaymentAccountSettings settings = paymentSettings.current();
        if (invoice.status() == InvoiceStatus.PENDING && !settings.configured())
            throw SystemException.serviceUnavailable(
                    "Payment gateway is not configured", "PAYMENT_UNAVAILABLE");
        BigDecimal total = invoice.amount();
        BigDecimal vatRate = settings.vatRate();
        BigDecimal[] split = splitVat(total, vatRate);
        String content = transferContent(invoice.code());
        return new BankTransferInstructionsResponse(
                invoice.id(),
                invoice.code(),
                invoice.status().name(),
                settings.bankBin(),
                settings.bankName(),
                settings.accountNumber(),
                settings.accountName(),
                content,
                invoice.status() == InvoiceStatus.PENDING
                        ? VietQrOperations.build(
                                settings.bankBin(), settings.accountNumber(), total, content)
                        : null,
                split[0],
                vatRate,
                split[1],
                total,
                invoice.missionTitle() != null ? invoice.missionTitle() : invoice.planName(),
                flightHours(invoice),
                invoice.dueDate(),
                invoice.createdAt(),
                invoice.missionId() != null
                        ? "MISSION"
                        : invoice.planId() != null ? "PLAN" : "OTHER");
    }

    /** "UAV INV" plus the invoice code without separators, matching what VietQR keeps in the memo. */
    public static String transferContent(String invoiceCode) {
        return VietQrOperations.sanitizeMemo("UAV INV " + invoiceCode.replace("-", ""));
    }

    /** Amounts are VAT inclusive: subtotal = total / (1 + rate), rounded to whole dong; VAT is the remainder. */
    public static BigDecimal[] splitVat(BigDecimal total, BigDecimal rate) {
        BigDecimal subtotal = total.divide(BigDecimal.ONE.add(rate), 0, RoundingMode.HALF_UP);
        return new BigDecimal[] {subtotal, total.subtract(subtotal)};
    }

    private Double flightHours(InvoiceResponse invoice) {
        if (invoice.missionId() != null) {
            return missions.findById(invoice.missionId())
                    .filter(m -> m.getStartTime() != null && m.getExpectedEndTime() != null)
                    .map(
                            m ->
                                    Duration.between(
                                                            m.getStartTime()
                                                                    .toInstant(ZoneOffset.UTC),
                                                            m.getExpectedEndTime()
                                                                    .toInstant(ZoneOffset.UTC))
                                                    .toMinutes()
                                            / 60.0)
                    .orElse(null);
        }
        if (invoice.planId() != null) {
            return plans.findById(invoice.planId())
                    .map(p -> p.getMaxMonthlyFlightHours())
                    .orElse(null);
        }
        return null;
    }
}
