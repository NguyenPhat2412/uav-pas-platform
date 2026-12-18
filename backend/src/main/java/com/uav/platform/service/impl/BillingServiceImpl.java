package com.uav.platform.service.impl;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dao.ICustomerBillingProfileDao;
import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IPaymentTransactionDao;
import com.uav.platform.dao.IServicePlanDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.IUserQuotaDao;
import com.uav.platform.dto.request.CreateInvoiceRequest;
import com.uav.platform.dto.request.CreateNotificationRequest;
import com.uav.platform.dto.request.PayInvoiceRequest;
import com.uav.platform.dto.request.PaymentIpnRequest;
import com.uav.platform.dto.request.SepayWebhookRequest;
import com.uav.platform.dto.response.InvoiceEmailDispatchResponse;
import com.uav.platform.dto.response.InvoiceResponse;
import com.uav.platform.dto.response.PaymentIpnResponse;
import com.uav.platform.dto.response.PaymentResponse;
import com.uav.platform.dto.response.SepayWebhookResponse;
import com.uav.platform.dto.response.ServicePlanResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Invoice;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.BillingMapper;
import com.uav.platform.service.BillingService;
import com.uav.platform.service.NotificationService;
import com.uav.platform.service.PaymentSettingsService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.WebhookService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

@Slf4j
@Service
@Transactional
public class BillingServiceImpl implements BillingService {

    private final IServicePlanDao planDao;
    private final IInvoiceDao invoiceDao;
    private final IPaymentTransactionDao paymentDao;
    private final IUserDao userDao;
    private final IMissionDao missionDao;
    private final PermissionService permissions;
    private final IUserQuotaDao quotaDao;
    private final WebhookService webhookService;
    private final String ipnSecret;
    private final BillingMapper billingMapper;

    @org.springframework.beans.factory.annotation.Value("${app.billing.provider-enabled:false}")
    private boolean providerEnabled;

    @Autowired private com.uav.platform.service.FinancialOutboxService financialEvents;

    @Autowired private org.springframework.jdbc.core.JdbcTemplate billingJdbc;
    @Autowired private com.uav.platform.service.QuotaService quotaService;

    /** Writes rejected-payment evidence in its own transaction so it survives the rejection. */
    @Autowired(required = false)
    private org.springframework.transaction.PlatformTransactionManager transactionManager;

    @Autowired(required = false)
    private PaymentSettingsService paymentSettingsService;

    @Autowired(required = false)
    private ICustomerBillingProfileDao billingProfileDao;

    @Autowired(required = false)
    private ObjectProvider<NotificationService> notifications;

    @Autowired(required = false)
    private NotificationEventOperations notificationEvents;

    @Autowired(required = false)
    private com.uav.platform.transport.RealtimeEventBroadcaster realtimeBroadcaster;

    @Autowired(required = false)
    private com.uav.platform.service.MarketplaceEscrowService marketplaceEscrow;

    @Autowired(required = false)
    private com.uav.platform.service.SystemConfigService systemConfig;

    @Autowired(required = false)
    private com.uav.platform.service.InvoiceMailService invoiceMailService;

    public void setInvoiceMailService(
            com.uav.platform.service.InvoiceMailService invoiceMailService) {
        this.invoiceMailService = invoiceMailService;
    }

    private int configuredDueDays() {
        return Math.max(
                1,
                com.uav.platform.service.impl.SystemConfigurationOperations.intOrDefault(
                        systemConfig, "billing.invoice_due_days", 7));
    }

    public void setNotifications(ObjectProvider<NotificationService> notifications) {
        this.notifications = notifications;
    }

    public void setPaymentSettingsService(PaymentSettingsService paymentSettingsService) {
        this.paymentSettingsService = paymentSettingsService;
    }

    public void setRealtimeBroadcaster(
            com.uav.platform.transport.RealtimeEventBroadcaster realtimeBroadcaster) {
        this.realtimeBroadcaster = realtimeBroadcaster;
    }

    public BillingServiceImpl(
            IServicePlanDao planDao,
            IInvoiceDao invoiceDao,
            IPaymentTransactionDao paymentDao,
            IUserDao userDao,
            IMissionDao missionDao,
            PermissionService permissions) {
        this(planDao, invoiceDao, paymentDao, userDao, missionDao, permissions, null, null, "");
    }

    public BillingServiceImpl(
            IServicePlanDao planDao,
            IInvoiceDao invoiceDao,
            IPaymentTransactionDao paymentDao,
            IUserDao userDao,
            IMissionDao missionDao,
            PermissionService permissions,
            IUserQuotaDao quotaDao,
            WebhookService webhookService) {
        this(
                planDao,
                invoiceDao,
                paymentDao,
                userDao,
                missionDao,
                permissions,
                quotaDao,
                webhookService,
                "");
    }

    public BillingServiceImpl(
            IServicePlanDao planDao,
            IInvoiceDao invoiceDao,
            IPaymentTransactionDao paymentDao,
            IUserDao userDao,
            IMissionDao missionDao,
            PermissionService permissions,
            IUserQuotaDao quotaDao,
            WebhookService webhookService,
            String ipnSecret) {
        this(
                planDao,
                invoiceDao,
                paymentDao,
                userDao,
                missionDao,
                permissions,
                quotaDao,
                webhookService,
                ipnSecret,
                org.mapstruct.factory.Mappers.getMapper(BillingMapper.class));
    }

    @Autowired
    public BillingServiceImpl(
            IServicePlanDao planDao,
            IInvoiceDao invoiceDao,
            IPaymentTransactionDao paymentDao,
            IUserDao userDao,
            IMissionDao missionDao,
            PermissionService permissions,
            @Autowired(required = false) IUserQuotaDao quotaDao,
            @Autowired(required = false) WebhookService webhookService,
            @org.springframework.beans.factory.annotation.Value("${app.billing.ipn-secret:}")
                    String ipnSecret,
            BillingMapper billingMapper) {
        this.planDao = planDao;
        this.invoiceDao = invoiceDao;
        this.paymentDao = paymentDao;
        this.userDao = userDao;
        this.missionDao = missionDao;
        this.permissions = permissions;
        this.quotaDao = quotaDao;
        this.webhookService = webhookService;
        this.ipnSecret = (ipnSecret != null && !ipnSecret.isBlank()) ? ipnSecret : "";
        this.billingMapper = billingMapper;
    }

    private AppUser getCurrentUser(Authentication auth) {
        if (auth == null
                || !auth.isAuthenticated()
                || auth
                        instanceof
                        org.springframework.security.authentication.AnonymousAuthenticationToken) {
            throw SystemException.unauthorized("Authentication required");
        }
        return userDao.findByUsername(auth.getName())
                .filter(
                        user ->
                                UserAccountServiceImpl.isEnabled(user)
                                        && UserAccountServiceImpl.isAccountNonLocked(user))
                .orElseThrow(() -> SystemException.unauthorized("Authentication required"));
    }

    private Invoice accessibleInvoice(Long id, Authentication auth) {
        AppUser user = getCurrentUser(auth);
        Invoice invoice =
                invoiceDao
                        .findById(id)
                        .orElseThrow(() -> SystemException.notFound("Invoice not found"));
        if (!Objects.equals(invoice.getUser().getId(), user.getId())
                && !permissions.has(auth, "USER_MANAGE")) {
            throw SystemException.notFound("Invoice not found");
        }
        return invoice;
    }

    private BillingInvoiceLifecycleOperations invoiceWorkflow() {
        return new BillingInvoiceLifecycleOperations(
                planDao,
                invoiceDao,
                userDao,
                missionDao,
                permissions,
                quotaService,
                financialEvents,
                billingJdbc,
                billingMapper,
                paymentSettingsService,
                billingProfileDao,
                invoiceMailService);
    }

    private BillingPaymentProcessingOperations paymentWorkflow() {
        return new BillingPaymentProcessingOperations(
                invoiceDao,
                paymentDao,
                missionDao,
                quotaService,
                financialEvents,
                billingJdbc,
                paymentSettingsService,
                marketplaceEscrow,
                effectiveIpnSecret(),
                effectiveProviderEnabled());
    }

    private boolean effectiveProviderEnabled() {
        return paymentSettingsService != null
                ? paymentSettingsService.providerEnabledOverride().orElse(providerEnabled)
                : providerEnabled;
    }

    private String effectiveIpnSecret() {
        String dbValue =
                paymentSettingsService != null ? paymentSettingsService.ipnSecretOverride() : null;
        return (dbValue != null && !dbValue.isBlank()) ? dbValue : ipnSecret;
    }

    private SepayWebhookOperations sepayWorkflow() {
        return new SepayWebhookOperations(invoiceDao, paymentDao, permissions, billingMapper);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ServicePlanResponse> listActivePlans() {
        return invoiceWorkflow().listActivePlans();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<InvoiceResponse> listInvoices(Authentication auth, Pageable pageable) {
        return invoiceWorkflow().listInvoices(getCurrentUser(auth), auth, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<InvoiceResponse> listInvoices(
            Authentication auth, Pageable pageable, InvoiceStatus status, boolean overdue) {
        if (status == null && !overdue) return listInvoices(auth, pageable);
        return invoiceWorkflow()
                .listInvoices(getCurrentUser(auth), auth, pageable, status, overdue);
    }

    /** Customers are always pinned to their own invoices; managers see every invoice. */
    static com.uav.platform.dao.base.HibernateSpecification<Invoice> invoiceFilter(
            Long ownerId, InvoiceStatus status, boolean overdue, LocalDateTime now) {
        return BillingPaymentOperations.invoiceFilter(ownerId, status, overdue, now);
    }

    @Override
    @Transactional(readOnly = true)
    public InvoiceResponse getInvoice(Long id, Authentication auth) {
        return billingMapper.toInvoiceResponse(accessibleInvoice(id, auth));
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] renderInvoiceReceiptPdf(Long id, Authentication auth) {
        return invoiceWorkflow()
                .renderInvoiceReceiptPdf(
                        accessibleInvoice(id, auth), paymentWorkflow()::resolveSettledTransaction);
    }

    @Override
    public InvoiceEmailDispatchResponse sendInvoiceEmail(
            Long id, String recipientEmail, Authentication auth) {
        return invoiceWorkflow().sendInvoiceEmail(accessibleInvoice(id, auth), recipientEmail);
    }

    @Override
    public InvoiceResponse createInvoice(CreateInvoiceRequest request, Authentication auth) {
        getCurrentUser(auth);
        return invoiceWorkflow()
                .createInvoice(request, auth, configuredDueDays(), this::publishInvoiceRealtime);
    }

    @Override
    @Transactional(readOnly = true)
    public PaymentResponse payInvoice(Long id, PayInvoiceRequest request, Authentication auth) {
        return paymentWorkflow().payInvoice(accessibleInvoice(id, auth), request);
    }

    @Override
    public PaymentIpnResponse processPaymentIpn(PaymentIpnRequest request) {
        return processPaymentIpn(request, null, null);
    }

    @Override
    public PaymentIpnResponse processPaymentIpn(
            PaymentIpnRequest request, String signatureHeader, Authentication auth) {
        return paymentWorkflow()
                .processPaymentIpn(
                        request,
                        signatureHeader,
                        this::recordRejectedPayment,
                        this::notifyInvoiceSettled,
                        this::publishInvoiceRealtime);
    }

    @Override
    public SepayWebhookResponse processSepayWebhook(
            SepayWebhookRequest request, String authorizationHeader, String webhookSecretHeader) {
        return sepayWorkflow()
                .processSepayWebhook(
                        request,
                        authorizationHeader,
                        webhookSecretHeader,
                        effectiveProviderEnabled(),
                        effectiveIpnSecret(),
                        () ->
                                paymentSettingsService != null
                                        ? paymentSettingsService.current()
                                        : null,
                        billingJdbc,
                        transactionManager,
                        this::completePayment);
    }

    /** Invoice amounts are whole Vietnamese đồng; fractions are rounded half-up once, at creation. */
    static BigDecimal wholeDong(BigDecimal amount) {
        return amount == null ? null : amount.setScale(0, java.math.RoundingMode.HALF_UP);
    }

    private void recordRejectedPayment(Invoice invoice, PaymentIpnRequest request, String status) {
        sepayWorkflow()
                .recordRejectedTransfer(
                        transactionManager,
                        invoice,
                        request.transactionCode(),
                        request.amount() != null ? request.amount() : BigDecimal.ZERO,
                        "VIETQR_NAPAS_247",
                        null,
                        request.toString(),
                        status);
    }

    private void completePayment(
            Invoice invoice,
            String transactionCode,
            BigDecimal amount,
            String gateway,
            String bankAccountNumber,
            String raw) {
        paymentWorkflow()
                .completePayment(
                        invoice,
                        transactionCode,
                        amount,
                        gateway,
                        bankAccountNumber,
                        raw,
                        this::notifyInvoiceSettled,
                        this::publishInvoiceRealtime);
    }

    private void publishInvoiceRealtime(Invoice invoice) {
        if (realtimeBroadcaster == null || invoice == null || invoice.getStatus() == null) {
            return;
        }
        Long customerId = invoice.getUser() != null ? invoice.getUser().getId() : null;
        realtimeBroadcaster.publishInvoiceUpdated(
                customerId, invoice.getId(), invoice.getCode(), invoice.getStatus().name());
    }

    private void notifyInvoiceSettled(Invoice invoice) {
        notifyCustomer(invoice, "Đã ghi nhận thanh toán", "Hóa đơn: " + invoice.getCode());
    }

    private void notifyCustomer(Invoice invoice, String title, String content) {
        if (invoice == null || invoice.getUser() == null || invoice.getUser().getId() == null) {
            return;
        }
        if (notificationEvents != null) {
            notificationEvents.notifyUser(
                    invoice.getUser().getId(),
                    title,
                    content,
                    NotificationType.PAYMENT,
                    "INVOICE",
                    invoice.getId());
            return;
        }
        if (notifications == null) {
            return;
        }
        NotificationService notificationService = notifications.getIfAvailable();
        if (notificationService == null) {
            return;
        }
        try {
            notificationService.sendNotification(
                    new CreateNotificationRequest(
                            invoice.getUser().getId(),
                            title,
                            content,
                            NotificationType.PAYMENT,
                            "INVOICE",
                            invoice.getId()));
        } catch (RuntimeException ex) {
            log.warn(
                    "Unable to dispatch invoice notification for invoice {}: {}",
                    invoice.getCode(),
                    ex.getMessage());
        }
    }

    @Override
    @Transactional
    public InvoiceResponse confirmBankTransfer(Long id, String bankReference, Authentication auth) {
        return sepayWorkflow()
                .confirmBankTransfer(
                        id,
                        bankReference,
                        auth,
                        getCurrentUser(auth),
                        billingJdbc,
                        this::completePayment);
    }

    @Override
    @Transactional
    public InvoiceResponse subscribe(String planCode, Authentication auth) {
        return invoiceWorkflow()
                .subscribe(
                        getCurrentUser(auth),
                        planCode,
                        configuredDueDays(),
                        this::publishInvoiceRealtime);
    }

    @Override
    @Transactional
    public InvoiceResponse cancelInvoice(Long id, String reason, Authentication auth) {
        return invoiceWorkflow()
                .cancelInvoice(
                        accessibleInvoice(id, auth), reason, auth, this::publishInvoiceRealtime);
    }

    @Override
    @Transactional
    public int cancelOpenMissionInvoices(com.uav.platform.entity.Mission mission, String reason) {
        return invoiceWorkflow()
                .cancelOpenMissionInvoices(mission, reason, this::publishInvoiceRealtime);
    }

    @Override
    @Transactional
    @org.springframework.scheduling.annotation.Scheduled(
            cron = "${app.billing.invoice-expiry-cron:0 5 * * * *}")
    public int expireOverduePlanInvoices() {
        return invoiceWorkflow()
                .expireOverduePlanInvoices(this::notifyCustomer, this::publishInvoiceRealtime);
    }

    public String computeIpnSignature(PaymentIpnRequest request) {
        return BillingPaymentOperations.computeIpnSignature(effectiveIpnSecret(), request);
    }
}
