package com.uav.platform.service.impl;

import com.uav.platform.dao.ICustomerBillingProfileDao;
import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IPaymentTransactionDao;
import com.uav.platform.dto.record.InvoiceReceiptData;
import com.uav.platform.dto.record.PaymentAccountSettings;
import com.uav.platform.dto.response.InvoiceEmailDispatchResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.CustomerBillingProfile;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.PaymentTransaction;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AuthMailService;
import com.uav.platform.service.EmailDomainPolicyService;
import com.uav.platform.service.InvoiceMailService;
import com.uav.platform.service.MailOtpSettingsService;
import com.uav.platform.service.PaymentSettingsService;

import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Properties;

@Service
@Slf4j
public class InvoiceMailServiceImpl implements InvoiceMailService {

    private final IInvoiceDao invoiceRepository;
    private final IPaymentTransactionDao paymentRepository;
    private final ICustomerBillingProfileDao billingProfileRepository;
    private final PaymentSettingsService paymentSettingsService;
    private final ObjectProvider<MailOtpSettingsService> mailOtpSettingsProvider;
    private final ObjectProvider<AuthMailService> authMailProvider;
    private final ObjectProvider<JavaMailSender> fallbackMailSenderProvider;
    private final ObjectProvider<EmailDomainPolicyService> emailDomainPolicyProvider;
    private final PlatformTransactionManager transactionManager;
    private final String defaultFromAddress;
    private final boolean defaultMailEnabled;

    @Autowired
    public InvoiceMailServiceImpl(
            IInvoiceDao invoiceRepository,
            @Autowired(required = false) IPaymentTransactionDao paymentRepository,
            @Autowired(required = false) ICustomerBillingProfileDao billingProfileRepository,
            @Autowired(required = false) PaymentSettingsService paymentSettingsService,
            @Autowired(required = false)
                    ObjectProvider<MailOtpSettingsService> mailOtpSettingsProvider,
            @Autowired(required = false) ObjectProvider<AuthMailService> authMailProvider,
            @Autowired(required = false) ObjectProvider<JavaMailSender> fallbackMailSenderProvider,
            @Autowired(required = false)
                    ObjectProvider<EmailDomainPolicyService> emailDomainPolicyProvider,
            @Autowired(required = false) PlatformTransactionManager transactionManager,
            @Value("${app.mail.from:no-reply@uav.all1.vn}") String defaultFromAddress,
            @Value("${app.mail.enabled:false}") boolean defaultMailEnabled) {
        this.invoiceRepository = invoiceRepository;
        this.paymentRepository = paymentRepository;
        this.billingProfileRepository = billingProfileRepository;
        this.paymentSettingsService = paymentSettingsService;
        this.mailOtpSettingsProvider = mailOtpSettingsProvider;
        this.authMailProvider = authMailProvider;
        this.fallbackMailSenderProvider = fallbackMailSenderProvider;
        this.emailDomainPolicyProvider = emailDomainPolicyProvider;
        this.transactionManager = transactionManager;
        this.defaultFromAddress =
                StringUtils.hasText(defaultFromAddress)
                        ? defaultFromAddress.trim()
                        : "no-reply@uav.all1.vn";
        this.defaultMailEnabled = defaultMailEnabled;
    }

    @Override
    public boolean sendForOutboxEvent(Long invoiceId, String eventType) {
        if (invoiceId == null) {
            return false;
        }
        if (!isMailEnabled()) {
            log.debug(
                    "Outbound SMTP disabled; skipping automatic invoice email for invoiceId={}, eventType={}",
                    invoiceId,
                    eventType);
            return false;
        }
        try {
            Snapshot snapshot = loadSnapshot(invoiceId);
            if (snapshot == null || !StringUtils.hasText(snapshot.defaultRecipient)) {
                return false;
            }
            String recipient = snapshot.defaultRecipient.trim();
            if (!isAllowedForOutboundSmtp(recipient)) {
                log.warn(
                        "[UAV-PAS INVOICE MAIL BLOCKED] Suppressed outbound SMTP dispatch for invoice {} to disallowed/reserved recipient: {}",
                        snapshot.receiptData.invoiceCode(),
                        AuthMailService.maskEmail(recipient));
                return false;
            }
            LocalDateTime sentAt = dispatchEmail(snapshot.receiptData, recipient);
            recordEmailSent(invoiceId, null, recipient, sentAt);
            return true;
        } catch (Exception ex) {
            log.warn(
                    "Failed to dispatch automatic invoice email for invoiceId={}, eventType={}: {}",
                    invoiceId,
                    eventType,
                    ex.getMessage());
            return false;
        }
    }

    @Override
    public InvoiceEmailDispatchResponse sendInvoiceEmail(
            Invoice invoice, String recipientEmailOverride) {
        if (invoice == null || invoice.getId() == null) {
            throw SystemException.notFound("Invoice not found");
        }
        if (!isMailEnabled()) {
            throw SystemException.conflict(
                    "Dịch vụ gửi email hiện đang tắt. Vui lòng bật cấu hình SMTP trong trang Quản trị trước khi gửi hóa đơn.",
                    "INVOICE_MAIL_DISABLED");
        }

        Snapshot snapshot = buildSnapshotFromInvoice(invoice);
        String recipient;
        if (StringUtils.hasText(recipientEmailOverride)) {
            recipient = validateExplicitRecipient(recipientEmailOverride);
        } else if (StringUtils.hasText(snapshot.defaultRecipient)) {
            recipient = snapshot.defaultRecipient.trim();
            if (!isAllowedForOutboundSmtp(recipient)) {
                throw SystemException.badRequest(
                                "Địa chỉ email nhận hóa đơn bị hạn chế hoặc không hợp lệ.",
                                "INVOICE_RECIPIENT_EMAIL_INVALID")
                        .at("recipientEmail");
            }
        } else {
            throw SystemException.badRequest(
                    "Tài khoản khách hàng chưa có địa chỉ email nhận hóa đơn.",
                    "INVOICE_RECIPIENT_EMAIL_MISSING");
        }

        try {
            LocalDateTime sentAt = dispatchEmail(snapshot.receiptData, recipient);
            recordEmailSent(invoice.getId(), invoice, recipient, sentAt);
            return new InvoiceEmailDispatchResponse(
                    invoice.getId(), invoice.getCode(), recipient, true, sentAt);
        } catch (SystemException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn(
                    "Manual invoice email dispatch failed for invoice {}: {}",
                    invoice.getCode(),
                    ex.getClass().getSimpleName());
            throw SystemException.serviceUnavailable(
                    "Không thể gửi email hóa đơn qua máy chủ SMTP. Vui lòng kiểm tra cấu hình SMTP hoặc App Password.",
                    "INVOICE_MAIL_SEND_FAILED");
        }
    }

    private static final class Snapshot {
        final InvoiceReceiptData receiptData;
        final String defaultRecipient;

        Snapshot(InvoiceReceiptData receiptData, String defaultRecipient) {
            this.receiptData = receiptData;
            this.defaultRecipient = defaultRecipient;
        }
    }

    private Snapshot loadSnapshot(Long invoiceId) {
        if (transactionManager != null) {
            TransactionTemplate tx = new TransactionTemplate(transactionManager);
            tx.setReadOnly(true);
            return tx.execute(
                    status ->
                            invoiceRepository
                                    .findById(invoiceId)
                                    .map(this::buildSnapshotFromInvoice)
                                    .orElse(null));
        }
        return invoiceRepository
                .findById(invoiceId)
                .map(this::buildSnapshotFromInvoice)
                .orElse(null);
    }

    private Snapshot buildSnapshotFromInvoice(Invoice invoice) {
        AppUser customer = invoice.getUser();
        CustomerBillingProfile profile =
                (billingProfileRepository != null && customer != null && customer.getId() != null)
                        ? billingProfileRepository.findById(customer.getId()).orElse(null)
                        : null;
        PaymentTransaction settledTxn = resolveSettledTransaction(invoice.getId());
        PaymentAccountSettings settings =
                paymentSettingsService != null ? paymentSettingsService.current() : null;

        InvoiceReceiptData receiptData =
                buildReceiptData(invoice, customer, profile, settledTxn, settings);
        String recipient =
                resolveDefaultRecipient(
                        profile != null ? profile.getBillingEmail() : null,
                        customer != null ? customer.getEmail() : null);
        return new Snapshot(receiptData, recipient);
    }

    public static InvoiceReceiptData buildReceiptData(
            Invoice invoice,
            AppUser customer,
            CustomerBillingProfile profile,
            PaymentTransaction settledTxn,
            PaymentAccountSettings settings) {
        String itemTitle;
        String itemReference;
        if (invoice.getMission() != null) {
            itemTitle = "Flight Mission: " + invoice.getMission().getTitle();
            itemReference =
                    invoice.getMission().getCode() != null
                            ? invoice.getMission().getCode()
                            : "MISSION-" + invoice.getMission().getId();
        } else if (invoice.getPlan() != null) {
            itemTitle = "Service Plan: " + invoice.getPlan().getName();
            itemReference =
                    invoice.getPlan().getCode() != null
                            ? invoice.getPlan().getCode()
                            : "PLAN-" + invoice.getPlan().getId();
        } else {
            itemTitle = "UAV PAS Platform Service Charge";
            itemReference = invoice.getCode();
        }

        boolean bankConfigured = settings != null && settings.configured();
        return new InvoiceReceiptData(
                invoice.getId(),
                invoice.getCode(),
                invoice.getStatus(),
                invoice.getAmount(),
                settings != null ? settings.vatRate() : new BigDecimal("0.10"),
                invoice.getCreatedAt(),
                invoice.getDueDate(),
                invoice.getPaidAt(),
                invoice.getNotes(),
                customer != null ? customer.getUsername() : null,
                customer != null ? customer.getFullName() : null,
                customer != null ? customer.getEmail() : null,
                customer != null ? customer.getPhoneNumber() : null,
                profile != null ? profile.getOrganizationName() : null,
                profile != null ? profile.getTaxCode() : null,
                profile != null ? profile.getBillingAddress() : null,
                profile != null ? profile.getBillingEmail() : null,
                itemTitle,
                itemReference,
                settledTxn != null ? settledTxn.getGatewayName() : null,
                settledTxn != null ? settledTxn.getTransactionCode() : null,
                settledTxn != null ? settledTxn.getCompletedAt() : null,
                bankConfigured ? settings.bankName() : null,
                bankConfigured ? settings.bankBin() : null,
                bankConfigured ? settings.accountNumber() : null,
                bankConfigured ? settings.accountName() : null,
                invoice.getCode() != null
                        ? BankTransferServiceImpl.transferContent(invoice.getCode())
                        : null);
    }

    public static String resolveDefaultRecipient(String billingEmail, String userEmail) {
        if (StringUtils.hasText(billingEmail)) {
            return billingEmail.trim();
        }
        if (StringUtils.hasText(userEmail)) {
            return userEmail.trim();
        }
        return null;
    }

    private PaymentTransaction resolveSettledTransaction(Long invoiceId) {
        if (paymentRepository == null || invoiceId == null) {
            return null;
        }
        var settled =
                paymentRepository.findFirstByInvoiceIdAndStatusOrderByCompletedAtDescIdDesc(
                        invoiceId, "SUCCESS");
        if (settled != null && settled.isPresent()) {
            return settled.get();
        }
        try {
            var single = paymentRepository.findByInvoiceId(invoiceId);
            return single != null
                    ? single.filter(t -> "SUCCESS".equals(t.getStatus())).orElse(null)
                    : null;
        } catch (RuntimeException ex) {
            return null;
        }
    }

    private LocalDateTime dispatchEmail(InvoiceReceiptData data, String recipientEmail)
            throws Exception {
        JavaMailSender sender = effectiveMailSender();
        if (sender == null) {
            throw new IllegalStateException("JavaMailSender is unavailable");
        }
        byte[] pdfBytes = InvoiceReceiptOperations.renderPdf(data);
        String code = StringUtils.hasText(data.invoiceCode()) ? data.invoiceCode() : "INV-UNKNOWN";
        String safeCode = code.replaceAll("[^A-Za-z0-9_-]", "_");
        String pdfFilename = "invoice-" + safeCode + ".pdf";

        MimeMessage message = sender.createMimeMessage();
        if (message == null) {
            message = new MimeMessage(Session.getInstance(new Properties()));
        }
        MimeMessageHelper helper =
                new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());

        String fromAddr = effectiveFromAddress();
        String displayName = effectiveSenderDisplayName();
        if (StringUtils.hasText(displayName)) {
            helper.setFrom(fromAddr, displayName);
        } else {
            helper.setFrom(fromAddr);
        }
        helper.setTo(recipientEmail);
        helper.setSubject(InvoiceEmailOperations.buildSubject(data.status(), code));
        helper.setText(InvoiceEmailOperations.buildInvoiceHtml(data, pdfFilename), true);
        helper.addAttachment(
                pdfFilename, new ByteArrayResource(pdfBytes), MediaType.APPLICATION_PDF_VALUE);

        sender.send(message);
        log.info(
                "Dispatched itemized invoice email with PDF attachment for {} to {}",
                code,
                AuthMailService.maskEmail(recipientEmail));
        return LocalDateTime.now();
    }

    private void recordEmailSent(
            Long invoiceId, Invoice targetInstance, String recipient, LocalDateTime sentAt) {
        if (targetInstance != null) {
            targetInstance.setLastEmailedAt(sentAt);
            targetInstance.setLastEmailedTo(recipient);
        }
        Runnable persist =
                () ->
                        invoiceRepository
                                .findById(invoiceId)
                                .ifPresent(
                                        inv -> {
                                            inv.setLastEmailedAt(sentAt);
                                            inv.setLastEmailedTo(recipient);
                                            invoiceRepository.save(inv);
                                        });
        if (transactionManager != null) {
            TransactionTemplate tx = new TransactionTemplate(transactionManager);
            tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            tx.executeWithoutResult(status -> persist.run());
        } else {
            persist.run();
        }
    }

    private boolean isMailEnabled() {
        MailOtpSettingsService settings =
                mailOtpSettingsProvider == null ? null : mailOtpSettingsProvider.getIfAvailable();
        if (settings != null) {
            return settings.isMailEnabled() && effectiveMailSender() != null;
        }
        AuthMailService authMail =
                authMailProvider == null ? null : authMailProvider.getIfAvailable();
        if (authMail != null) {
            return authMail.isMailEnabled();
        }
        return defaultMailEnabled && effectiveMailSender() != null;
    }

    private JavaMailSender effectiveMailSender() {
        MailOtpSettingsService settings =
                mailOtpSettingsProvider == null ? null : mailOtpSettingsProvider.getIfAvailable();
        if (settings != null) {
            JavaMailSender sender = settings.currentMailSender();
            if (sender != null) return sender;
        }
        AuthMailService authMail =
                authMailProvider == null ? null : authMailProvider.getIfAvailable();
        if (authMail != null && authMail.effectiveMailSender() != null) {
            return authMail.effectiveMailSender();
        }
        return fallbackMailSenderProvider == null
                ? null
                : fallbackMailSenderProvider.getIfAvailable();
    }

    private String effectiveFromAddress() {
        MailOtpSettingsService settings =
                mailOtpSettingsProvider == null ? null : mailOtpSettingsProvider.getIfAvailable();
        if (settings != null && StringUtils.hasText(settings.effectiveFromAddress())) {
            return settings.effectiveFromAddress();
        }
        AuthMailService authMail =
                authMailProvider == null ? null : authMailProvider.getIfAvailable();
        if (authMail != null && StringUtils.hasText(authMail.effectiveFromAddress())) {
            return authMail.effectiveFromAddress();
        }
        return defaultFromAddress;
    }

    private String effectiveSenderDisplayName() {
        MailOtpSettingsService settings =
                mailOtpSettingsProvider == null ? null : mailOtpSettingsProvider.getIfAvailable();
        return settings != null ? settings.effectiveSenderDisplayName() : null;
    }

    private boolean isAllowedForOutboundSmtp(String email) {
        if (EmailDomainPolicyService.isReservedOrDisposable(email)) {
            return false;
        }
        EmailDomainPolicyService policy =
                emailDomainPolicyProvider == null
                        ? null
                        : emailDomainPolicyProvider.getIfAvailable();
        return policy == null || policy.isAllowedForOutboundSmtp(email);
    }

    private String validateExplicitRecipient(String rawEmail) {
        try {
            String normalized = EmailDomainPolicyService.validateSyntaxAndReserved(rawEmail);
            EmailDomainPolicyService policy =
                    emailDomainPolicyProvider == null
                            ? null
                            : emailDomainPolicyProvider.getIfAvailable();
            if (policy != null) {
                policy.validateForExistingAccount(normalized);
            }
            return normalized;
        } catch (SystemException ex) {
            throw SystemException.badRequest(
                            "Địa chỉ email nhận hóa đơn không hợp lệ hoặc bị chặn.",
                            "INVOICE_RECIPIENT_EMAIL_INVALID")
                    .at("recipientEmail");
        }
    }
}
