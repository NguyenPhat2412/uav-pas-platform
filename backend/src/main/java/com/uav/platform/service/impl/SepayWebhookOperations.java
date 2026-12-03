package com.uav.platform.service.impl;

import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IPaymentTransactionDao;
import com.uav.platform.dto.record.PaymentAccountSettings;
import com.uav.platform.dto.request.SepayWebhookRequest;
import com.uav.platform.dto.response.InvoiceResponse;
import com.uav.platform.dto.response.SepayWebhookResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Invoice;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.BillingMapper;
import com.uav.platform.service.PermissionService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.util.function.Supplier;

/**
 * Isolated SePay VietQR webhook reconciliation and manual bank transfer confirmation workflow
 * extracted from {@link BillingServiceImpl}.
 */
@Slf4j
final class SepayWebhookOperations {

    @FunctionalInterface
    interface PaymentSettler {
        void settle(
                Invoice invoice,
                String transactionCode,
                BigDecimal amount,
                String gateway,
                String bankAccountNumber,
                String raw);
    }

    private final IInvoiceDao invoiceRepository;
    private final IPaymentTransactionDao paymentRepository;
    private final PermissionService permissions;
    private final BillingMapper billingMapper;

    SepayWebhookOperations(
            IInvoiceDao invoiceRepository,
            IPaymentTransactionDao paymentRepository,
            PermissionService permissions,
            BillingMapper billingMapper) {
        this.invoiceRepository = invoiceRepository;
        this.paymentRepository = paymentRepository;
        this.permissions = permissions;
        this.billingMapper = billingMapper;
    }

    SepayWebhookResponse processSepayWebhook(
            SepayWebhookRequest request,
            String authorizationHeader,
            String webhookSecretHeader,
            boolean providerEnabled,
            String ipnSecret,
            Supplier<PaymentAccountSettings> accountSettingsSupplier,
            JdbcTemplate billingJdbc,
            PlatformTransactionManager transactionManager,
            PaymentSettler settler) {
        if (!providerEnabled || ipnSecret.length() < 32) {
            throw SystemException.serviceUnavailable(
                    "Payment gateway is not configured", "PAYMENT_UNAVAILABLE");
        }
        if (!SepayReconciliationOperations.isValidWebhookSecret(
                ipnSecret, authorizationHeader, webhookSecretHeader)) {
            throw SystemException.unauthorized(
                    "Invalid or missing webhook API key", "WEBHOOK_SECRET_INVALID");
        }
        if (request == null) {
            throw SystemException.badRequest("SePay webhook payload is required");
        }
        if (request.transferType() == null
                || !"in".equalsIgnoreCase(request.transferType().trim())) {
            return new SepayWebhookResponse(
                    true, "IGNORED_OUTGOING", "Outgoing transfer ignored", null, null);
        }

        PaymentAccountSettings accountSettings =
                accountSettingsSupplier != null ? accountSettingsSupplier.get() : null;
        if (!SepayReconciliationOperations.matchesReceivingAccount(accountSettings, request)) {
            return new SepayWebhookResponse(
                    true,
                    "IGNORED_ACCOUNT",
                    "Account number does not match configured receiving account",
                    null,
                    null);
        }

        String transactionCode = SepayReconciliationOperations.deriveTransactionCode(request);

        if (billingJdbc != null) {
            billingJdbc.queryForObject(
                    "SELECT id FROM billing_payment_guard WHERE id=1 FOR UPDATE", Long.class);
        }

        var existing = paymentRepository.findByTransactionCode(transactionCode).orElse(null);
        if (existing != null) {
            String existingInvoiceCode =
                    existing.getInvoice() != null ? existing.getInvoice().getCode() : null;
            return new SepayWebhookResponse(
                    true,
                    "DUPLICATE_IGNORED",
                    "Transaction already processed",
                    existingInvoiceCode,
                    transactionCode);
        }

        Invoice invoice =
                SepayReconciliationOperations.resolveInvoice(request, invoiceRepository)
                        .orElse(null);
        if (invoice == null) {
            return new SepayWebhookResponse(
                    true,
                    "UNMATCHED_MEMO",
                    "No matching invoice code found in transfer content",
                    null,
                    transactionCode);
        }

        String rawSummary = SepayReconciliationOperations.summarizePayload(request);
        BigDecimal paidAmount =
                request.transferAmount() != null ? request.transferAmount() : BigDecimal.ZERO;

        if (invoice.getStatus() != InvoiceStatus.PENDING) {
            recordRejectedTransfer(
                    transactionManager,
                    invoice,
                    transactionCode,
                    paidAmount,
                    "VIETQR_SEPAY_AUTO",
                    request.accountNumber(),
                    rawSummary,
                    "UNMATCHED");
            return new SepayWebhookResponse(
                    true,
                    "INVOICE_NOT_PENDING",
                    "Invoice is not pending payment; recorded as unmatched transfer",
                    invoice.getCode(),
                    transactionCode);
        }

        BigDecimal requiredAmount =
                BillingServiceImpl.wholeDong(
                        invoice.getAmount() != null ? invoice.getAmount() : BigDecimal.ZERO);
        if (request.transferAmount() == null
                || paidAmount.signum() <= 0
                || paidAmount.compareTo(requiredAmount) != 0) {
            recordRejectedTransfer(
                    transactionManager,
                    invoice,
                    transactionCode,
                    paidAmount,
                    "VIETQR_SEPAY_AUTO",
                    request.accountNumber(),
                    rawSummary,
                    "MISMATCH");
            return new SepayWebhookResponse(
                    true,
                    "AMOUNT_MISMATCH",
                    "Transfer amount does not match invoice; recorded for admin review",
                    invoice.getCode(),
                    transactionCode);
        }

        settler.settle(
                invoice,
                transactionCode,
                BillingServiceImpl.wholeDong(paidAmount),
                "VIETQR_SEPAY_AUTO",
                request.accountNumber(),
                rawSummary);
        return new SepayWebhookResponse(
                true,
                "PAID",
                "Đã đối soát tự động giao dịch chuyển khoản ngân hàng.",
                invoice.getCode(),
                transactionCode);
    }

    InvoiceResponse confirmBankTransfer(
            Long id,
            String bankReference,
            Authentication auth,
            AppUser actor,
            JdbcTemplate billingJdbc,
            PaymentSettler settler) {
        if (!permissions.has(auth, "USER_MANAGE")) {
            throw SystemException.forbidden("Permission denied", "PERMISSION_DENIED");
        }
        billingJdbc.queryForObject(
                "SELECT id FROM billing_payment_guard WHERE id=1 FOR UPDATE", Long.class);
        Invoice invoice =
                invoiceRepository
                        .findById(id)
                        .orElseThrow(() -> SystemException.notFound("Invoice not found"));
        if (invoice.getStatus() != InvoiceStatus.PENDING) {
            throw SystemException.conflict("Invoice is not pending payment");
        }
        String reference = bankReference.trim();
        if (paymentRepository.findByTransactionCode(reference).isPresent()) {
            throw SystemException.conflict(
                    "Payment transaction code already used with different payload");
        }
        settler.settle(
                invoice,
                reference,
                invoice.getAmount(),
                "BANK_TRANSFER_MANUAL",
                null,
                "confirmedBy=" + actor.getUsername());
        return billingMapper.toInvoiceResponse(invoice);
    }

    void recordRejectedTransfer(
            PlatformTransactionManager transactionManager,
            Invoice invoice,
            String transactionCode,
            BigDecimal amount,
            String gateway,
            String bankAccountNumber,
            String rawCallback,
            String status) {
        Runnable write =
                () -> {
                    if (paymentRepository.findByTransactionCode(transactionCode).isPresent())
                        return;
                    paymentRepository.save(
                            BillingPaymentOperations.buildTransaction(
                                    invoice,
                                    transactionCode,
                                    amount,
                                    gateway,
                                    bankAccountNumber,
                                    status,
                                    rawCallback,
                                    null));
                };
        try {
            if (transactionManager == null) {
                write.run();
                return;
            }
            var tx = new TransactionTemplate(transactionManager);
            tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            tx.executeWithoutResult(ignored -> write.run());
        } catch (RuntimeException ex) {
            log.warn(
                    "Could not record rejected payment: invoiceId={}, status={}",
                    invoice.getId(),
                    status);
        }
    }
}
