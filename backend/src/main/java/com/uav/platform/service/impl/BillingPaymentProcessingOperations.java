package com.uav.platform.service.impl;

import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IPaymentTransactionDao;
import com.uav.platform.dto.record.PaymentAccountSettings;
import com.uav.platform.dto.request.PayInvoiceRequest;
import com.uav.platform.dto.request.PaymentIpnRequest;
import com.uav.platform.dto.response.PaymentIpnResponse;
import com.uav.platform.dto.response.PaymentResponse;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.PaymentTransaction;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.PaymentMethod;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.FinancialOutboxService;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.PaymentSettingsService;
import com.uav.platform.service.QuotaService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;
import java.util.function.Consumer;

/**
 * Payment initiation (VietQR), IPN callback verification and settlement logic extracted from {@link
 * BillingServiceImpl}. Always executes inside the facade's transaction boundary.
 */
@Slf4j
final class BillingPaymentProcessingOperations {

    @FunctionalInterface
    interface RejectedPaymentRecorder {
        void record(Invoice invoice, PaymentIpnRequest request, String status);
    }

    private final IInvoiceDao invoiceDao;
    private final IPaymentTransactionDao paymentDao;
    private final IMissionDao missionDao;
    private final QuotaService quotaService;
    private final FinancialOutboxService financialEvents;
    private final JdbcTemplate billingJdbc;
    private final PaymentSettingsService paymentSettingsService;
    private final MarketplaceEscrowService marketplaceEscrow;
    private final String ipnSecret;
    private final boolean providerEnabled;

    BillingPaymentProcessingOperations(
            IInvoiceDao invoiceDao,
            IPaymentTransactionDao paymentDao,
            IMissionDao missionDao,
            QuotaService quotaService,
            FinancialOutboxService financialEvents,
            JdbcTemplate billingJdbc,
            PaymentSettingsService paymentSettingsService,
            MarketplaceEscrowService marketplaceEscrow,
            String ipnSecret,
            boolean providerEnabled) {
        this.invoiceDao = invoiceDao;
        this.paymentDao = paymentDao;
        this.missionDao = missionDao;
        this.quotaService = quotaService;
        this.financialEvents = financialEvents;
        this.billingJdbc = billingJdbc;
        this.paymentSettingsService = paymentSettingsService;
        this.marketplaceEscrow = marketplaceEscrow;
        this.ipnSecret = ipnSecret;
        this.providerEnabled = providerEnabled;
    }

    PaymentTransaction resolveSettledTransaction(Long invoiceId) {
        if (paymentDao == null || invoiceId == null) {
            return null;
        }
        var settled =
                paymentDao.findFirstByInvoiceIdAndStatusOrderByCompletedAtDescIdDesc(
                        invoiceId, "SUCCESS");
        if (settled.isPresent()) {
            return settled.get();
        }
        try {
            return paymentDao
                    .findByInvoiceId(invoiceId)
                    .filter(t -> "SUCCESS".equals(t.getStatus()))
                    .orElse(null);
        } catch (RuntimeException ex) {
            return null;
        }
    }

    PaymentResponse payInvoice(Invoice invoice, PayInvoiceRequest request) {
        PaymentAccountSettings settings =
                paymentSettingsService != null ? paymentSettingsService.current() : null;
        if (settings == null || !settings.configured()) {
            throw SystemException.serviceUnavailable(
                    "Payment gateway is not configured", "PAYMENT_UNAVAILABLE");
        }
        PaymentMethod method =
                request != null && request.paymentMethod() != null
                        ? request.paymentMethod()
                        : PaymentMethod.BANK_TRANSFER;
        if (method == PaymentMethod.VNPAY || method == PaymentMethod.MOMO) {
            throw SystemException.badRequest(
                    "Payment method is not supported yet", "PAYMENT_METHOD_UNSUPPORTED");
        }
        if (invoice.getStatus() == InvoiceStatus.PAID) {
            return BillingPaymentOperations.paidPaymentResponse(
                    invoice, resolveSettledTransaction(invoice.getId()), method);
        }
        if (invoice.getStatus() != InvoiceStatus.PENDING) {
            throw SystemException.conflict("Invoice is not pending payment", "INVOICE_NOT_PENDING");
        }
        BigDecimal totalDong =
                BillingServiceImpl.wholeDong(
                        invoice.getAmount() != null ? invoice.getAmount() : BigDecimal.ZERO);
        String transferMemo = BankTransferServiceImpl.transferContent(invoice.getCode());
        String qrPayload =
                VietQrOperations.build(
                        settings.bankBin(), settings.accountNumber(), totalDong, transferMemo);
        return BillingPaymentOperations.pendingTransferResponse(
                invoice, totalDong, method, transferMemo, qrPayload);
    }

    PaymentIpnResponse processPaymentIpn(
            PaymentIpnRequest request,
            String signatureHeader,
            RejectedPaymentRecorder recordRejected,
            Consumer<Invoice> notifySettled,
            Consumer<Invoice> publishRealtime) {
        log.info(
                "Received Payment IPN Callback for invoiceCode={}",
                request != null ? request.invoiceCode() : null);
        if (request == null) {
            throw SystemException.badRequest("Payment IPN request is required");
        }
        if (!providerEnabled || ipnSecret.length() < 32) {
            throw SystemException.serviceUnavailable(
                    "Payment gateway is not configured", "PAYMENT_UNAVAILABLE");
        }
        if (!BillingPaymentOperations.isValidIpnSignature(ipnSecret, request, signatureHeader)) {
            throw SystemException.unauthorized(
                    "Invalid or missing payment provider signature", "IPN_SIGNATURE_INVALID");
        }
        BillingPaymentOperations.validateIpnSuccessPayload(request);
        BillingInvoiceLifecycleOperations.acquirePaymentGuard(billingJdbc);

        String invoiceCode = request.invoiceCode();
        Invoice invoice = null;
        if (invoiceCode != null && !invoiceCode.isBlank()) {
            invoice = invoiceDao.findByCode(invoiceCode).orElse(null);
        }
        if (invoice == null && request.invoiceId() != null) {
            invoice = invoiceDao.findById(request.invoiceId()).orElse(null);
        }
        if (invoice == null) {
            throw SystemException.notFound("INVOICE_NOT_FOUND");
        }
        if (invoice.getId() != null) {
            invoice = invoiceDao.findByIdForUpdate(invoice.getId()).orElse(invoice);
        }

        BillingPaymentOperations.validateIpnInvoiceIdentifiers(invoice, request);
        var existing = paymentDao.findByTransactionCode(request.transactionCode()).orElse(null);
        if (existing != null) {
            BillingPaymentOperations.validateDuplicateIpnTransaction(existing, invoice, request);
            return BillingPaymentOperations.paymentResult(invoice, request.transactionCode());
        }
        if (invoice.getStatus() != InvoiceStatus.PENDING) {
            recordRejected.record(invoice, request, "UNMATCHED");
            throw SystemException.conflict("Invoice is not pending payment");
        }

        BigDecimal requiredAmount =
                BillingServiceImpl.wholeDong(
                        invoice.getAmount() != null ? invoice.getAmount() : BigDecimal.ZERO);
        BigDecimal paidAmount = request.amount() != null ? request.amount() : BigDecimal.ZERO;
        if (request.amount() == null
                || paidAmount.signum() <= 0
                || paidAmount.compareTo(requiredAmount) != 0) {
            recordRejected.record(invoice, request, "MISMATCH");
            throw SystemException.badRequest(
                    "Payment amount must match invoice amount", "INVALID_PAYMENT_AMOUNT");
        }

        String transactionCode =
                (request.transactionCode() != null && !request.transactionCode().isBlank())
                        ? request.transactionCode()
                        : "TXN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        completePayment(
                invoice,
                transactionCode,
                paidAmount,
                "VIETQR_NAPAS_247",
                null,
                request.toString(),
                notifySettled,
                publishRealtime);
        return BillingPaymentOperations.paymentResult(invoice, transactionCode);
    }

    void completePayment(
            Invoice invoice,
            String transactionCode,
            BigDecimal amount,
            String gateway,
            String bankAccountNumber,
            String raw,
            Consumer<Invoice> notifySettled,
            Consumer<Invoice> publishRealtime) {
        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setPaidAt(LocalDateTime.now());
        invoiceDao.save(invoice);
        if (marketplaceEscrow != null && invoice.getId() != null) {
            marketplaceEscrow.onInvoicePaid(invoice.getId());
        }

        if (invoice.getMission() != null) {
            invoice.getMission().setBillingStatus("PAID");
            if (missionDao != null) {
                missionDao.save(invoice.getMission());
            }
        } else if (invoice.getPlan() != null && quotaService != null) {
            quotaService.applyPaidPlan(invoice.getUser().getId(), invoice.getPlan());
        }

        paymentDao.save(
                BillingPaymentOperations.buildTransaction(
                        invoice,
                        transactionCode,
                        amount,
                        gateway,
                        bankAccountNumber,
                        "SUCCESS",
                        raw,
                        LocalDateTime.now()));
        if (financialEvents != null) {
            financialEvents.recordPaymentCompleted(invoice);
        }
        if (financialEvents == null || !financialEvents.handlesPaymentNotification()) {
            notifySettled.accept(invoice);
        }
        publishRealtime.accept(invoice);
    }
}
