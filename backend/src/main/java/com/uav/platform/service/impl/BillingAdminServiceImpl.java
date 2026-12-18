package com.uav.platform.service.impl;

import static com.uav.platform.specification.BillingSpecifications.*;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dao.IPaymentTransactionDao;
import com.uav.platform.dao.ISystemConfigurationDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.record.PaymentAccountSettings;
import com.uav.platform.dto.request.PaymentGatewayConfigUpdateRequest;
import com.uav.platform.dto.request.UpdateConfigurationRequest;
import com.uav.platform.dto.response.PaymentGatewayConfigResponse;
import com.uav.platform.dto.response.PaymentTransactionAdminResponse;
import com.uav.platform.entity.PaymentTransaction;
import com.uav.platform.enums.SettingValueType;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.BillingAdminService;
import com.uav.platform.service.PaymentSettingsService;
import com.uav.platform.service.SystemConfigService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.regex.Pattern;

@Service
public class BillingAdminServiceImpl implements BillingAdminService {
    private static final Pattern SENSITIVE =
            Pattern.compile(
                    "(?i)\\b(signature|checksum|secret\\w*|token|password|api[_-]?key|hmac)(\\s*[=:]\\s*\"?)([^,\\s\")}]+)");

    private final IPaymentTransactionDao payments;
    private final PaymentSettingsService paymentSettingsService;
    private final SystemConfigService systemConfigService;
    private final ISystemConfigurationDao configDao;
    private final boolean providerEnabled;
    private final String ipnSecret;

    @Autowired(required = false)
    private com.uav.platform.service.AuditLogService audit;

    public BillingAdminServiceImpl(IPaymentTransactionDao payments) {
        this(payments, null, null, null, false, "");
    }

    @Autowired
    public BillingAdminServiceImpl(
            IPaymentTransactionDao payments,
            @Autowired(required = false) PaymentSettingsService paymentSettingsService,
            @Autowired(required = false) SystemConfigService systemConfigService,
            @Autowired(required = false) ISystemConfigurationDao configDao,
            @Value("${app.billing.provider-enabled:false}") boolean providerEnabled,
            @Value("${app.billing.ipn-secret:}") String ipnSecret) {
        this.payments = payments;
        this.paymentSettingsService = paymentSettingsService;
        this.systemConfigService = systemConfigService;
        this.configDao = configDao;
        this.providerEnabled = providerEnabled;
        this.ipnSecret = ipnSecret != null ? ipnSecret : "";
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<PaymentTransactionAdminResponse> listTransactions(
            String status,
            String gateway,
            LocalDate from,
            LocalDate to,
            Long invoiceId,
            String keyword,
            Pageable pageable) {
        if (from != null && to != null && from.isAfter(to))
            throw SystemException.badRequest("from must not be after to", "INVALID_DATE_RANGE");
        HibernateSpecification<PaymentTransaction> spec =
                HibernateSpecification.allOf(
                        transactionStatus(status),
                        transactionGateway(gateway),
                        transactionCreatedFrom(from == null ? null : from.atStartOfDay()),
                        transactionCreatedBefore(to == null ? null : to.plusDays(1).atStartOfDay()),
                        transactionInvoice(invoiceId),
                        transactionKeyword(keyword));
        Pageable sorted =
                PageRequest.of(
                        pageable.getPageNumber(),
                        pageable.getPageSize(),
                        Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        return PageResponse.from(
                payments.findAll(spec, sorted), BillingAdminServiceImpl::toResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public PaymentGatewayConfigResponse getPaymentGatewayConfig() {
        PaymentAccountSettings current =
                paymentSettingsService != null
                        ? paymentSettingsService.current()
                        : new PaymentAccountSettings("", "", "", "", new BigDecimal("0.10"));
        boolean configured = current.configured();
        boolean effectiveProviderEnabled =
                paymentSettingsService != null
                        ? paymentSettingsService.providerEnabledOverride().orElse(providerEnabled)
                        : providerEnabled;
        String dbIpnSecret =
                paymentSettingsService != null ? paymentSettingsService.ipnSecretOverride() : null;
        String effectiveIpnSecret =
                (dbIpnSecret != null && !dbIpnSecret.isBlank()) ? dbIpnSecret : ipnSecret;
        boolean secretOk = effectiveIpnSecret != null && effectiveIpnSecret.length() >= 32;
        String sampleQr =
                configured
                        ? VietQrOperations.build(
                                current.bankBin(),
                                current.accountNumber(),
                                BigDecimal.valueOf(100_000L),
                                "UAV INV DEMO")
                        : null;
        return new PaymentGatewayConfigResponse(
                configured,
                current.bankBin(),
                current.bankName(),
                current.accountNumber(),
                current.accountName(),
                current.vatRate(),
                effectiveProviderEnabled && secretOk && configured,
                effectiveProviderEnabled,
                secretOk,
                ApiRoutes.Webhook.BASE + ApiRoutes.Webhook.SEPAY,
                ApiRoutes.Webhook.BASE + ApiRoutes.Webhook.PAYMENT_IPN,
                sampleQr);
    }

    @Override
    @Transactional
    public PaymentGatewayConfigResponse updatePaymentGatewayConfig(
            PaymentGatewayConfigUpdateRequest request, Authentication auth) {
        if (systemConfigService == null) {
            throw SystemException.serviceUnavailable(
                    "System configuration service unavailable", "SETTINGS_UNAVAILABLE");
        }
        String vatText =
                request.vatRate() != null
                        ? request.vatRate().stripTrailingZeros().toPlainString()
                        : "0.1";
        ensureSettingRowExists(
                PaymentSettingsService.BANK_BIN,
                SettingValueType.STRING,
                "Mã BIN NAPAS ngân hàng nhận chuyển khoản (6 chữ số)");
        ensureSettingRowExists(
                PaymentSettingsService.BANK_NAME,
                SettingValueType.STRING,
                "Tên ngân hàng nhận chuyển khoản VietQR");
        ensureSettingRowExists(
                PaymentSettingsService.BANK_ACCOUNT_NUMBER,
                SettingValueType.STRING,
                "Số tài khoản ngân hàng nhận thanh toán");
        ensureSettingRowExists(
                PaymentSettingsService.BANK_ACCOUNT_NAME,
                SettingValueType.STRING,
                "Tên chủ tài khoản nhận thanh toán");
        ensureSettingRowExists(
                PaymentSettingsService.VAT_RATE,
                SettingValueType.DECIMAL,
                "Thuế suất GTGT áp dụng trên hóa đơn (0..1)");

        systemConfigService.update(
                PaymentSettingsService.BANK_BIN,
                new UpdateConfigurationRequest(trimOrEmpty(request.bankBin()), null),
                auth);
        systemConfigService.update(
                PaymentSettingsService.BANK_NAME,
                new UpdateConfigurationRequest(trimOrEmpty(request.bankName()), null),
                auth);
        systemConfigService.update(
                PaymentSettingsService.BANK_ACCOUNT_NUMBER,
                new UpdateConfigurationRequest(trimOrEmpty(request.accountNumber()), null),
                auth);
        systemConfigService.update(
                PaymentSettingsService.BANK_ACCOUNT_NAME,
                new UpdateConfigurationRequest(trimOrEmpty(request.accountName()), null),
                auth);
        systemConfigService.update(
                PaymentSettingsService.VAT_RATE,
                new UpdateConfigurationRequest(vatText, null),
                auth);

        if (request.providerEnabled() != null) {
            ensureSettingRowExists(
                    PaymentSettingsService.PROVIDER_ENABLED,
                    SettingValueType.BOOLEAN,
                    "Bật đối soát thanh toán tự động qua Webhook SePay / IPN");
            systemConfigService.update(
                    PaymentSettingsService.PROVIDER_ENABLED,
                    new UpdateConfigurationRequest(
                            Boolean.toString(request.providerEnabled()), null),
                    auth);
        }
        if (request.ipnSecret() != null && !request.ipnSecret().isBlank()) {
            String trimmedSecret = request.ipnSecret().trim();
            if (trimmedSecret.length() < 32) {
                throw SystemException.badRequest(
                                "API Key SePay Webhook cần tối thiểu 32 ký tự.",
                                "BILLING_IPN_SECRET_TOO_SHORT")
                        .at("ipnSecret");
            }
            ensureSettingRowExists(
                    PaymentSettingsService.IPN_SECRET,
                    SettingValueType.STRING,
                    "API Key xác thực Webhook SePay / IPN (chỉ ghi)");
            systemConfigService.updateProtected(
                    PaymentSettingsService.IPN_SECRET, trimmedSecret, null, auth);
        }

        return getPaymentGatewayConfig();
    }

    private void ensureSettingRowExists(String key, SettingValueType type, String description) {
        if (configDao == null || configDao.findByConfigKey(key).isPresent()) {
            return;
        }
        var entity =
                SystemConfigurationOperations.createTyped(
                        key, "", "BILLING", type, null, null, null, false);
        entity.setDescription(description);
        configDao.save(entity);
    }

    private static String trimOrEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    static PaymentTransactionAdminResponse toResponse(PaymentTransaction t) {
        var invoice = t.getInvoice();
        var user = t.getUser();
        return new PaymentTransactionAdminResponse(
                t.getId(),
                t.getTransactionCode(),
                t.getGatewayName(),
                t.getAmount(),
                t.getStatus(),
                t.getBankBin(),
                t.getBankAccountNumber(),
                invoice != null ? invoice.getId() : null,
                invoice != null ? invoice.getCode() : null,
                invoice != null && invoice.getStatus() != null ? invoice.getStatus().name() : null,
                invoice != null ? invoice.getAmount() : null,
                user != null ? user.getId() : null,
                user != null ? user.getUsername() : null,
                user != null ? user.getFullName() : null,
                user != null ? user.getEmail() : null,
                redact(t.getRawIpnCallback()),
                t.getCreatedAt(),
                t.getCompletedAt(),
                t.getResolution(),
                t.getResolutionNote(),
                t.getResolvedAt(),
                t.getResolvedBy());
    }

    /** Transfers that reached the account but could not settle an invoice; only these are refunded. */
    static final java.util.Set<String> REFUNDABLE = java.util.Set.of("MISMATCH", "UNMATCHED");

    @Override
    @Transactional
    public PaymentTransactionAdminResponse refundTransaction(
            Long id, String bankReference, String note, Authentication auth) {
        PaymentTransaction txn =
                payments.findById(id)
                        .orElseThrow(() -> SystemException.notFound("Transaction not found"));
        if (!REFUNDABLE.contains(txn.getStatus())) {
            throw SystemException.conflict(
                    "Only unmatched or mismatched transfers can be refunded",
                    "TRANSACTION_NOT_REFUNDABLE");
        }
        if (txn.getResolution() != null) {
            throw SystemException.conflict(
                    "Transaction is already resolved", "TRANSACTION_ALREADY_RESOLVED");
        }
        String reference = bankReference.trim();
        String detail =
                note == null || note.isBlank() ? reference : reference + " · " + note.trim();
        txn.setResolution("REFUNDED");
        txn.setResolutionNote(detail.length() > 500 ? detail.substring(0, 500) : detail);
        txn.setResolvedAt(java.time.LocalDateTime.now());
        txn.setResolvedBy(auth == null ? null : auth.getName());
        payments.save(txn);
        if (audit != null) {
            audit.record(
                    null,
                    auth == null ? null : auth.getName(),
                    com.uav.platform.enums.AuditAction.UPDATE,
                    "PAYMENT_TRANSACTION",
                    id.toString(),
                    "REFUNDED " + txn.getAmount() + " ref=" + reference);
        }
        return toResponse(txn);
    }

    /** Provider callbacks are kept for audit; credential-like fields are masked before display. */
    public static String redact(String raw) {
        if (raw == null) return null;
        return SENSITIVE.matcher(raw).replaceAll("$1$2****");
    }
}
